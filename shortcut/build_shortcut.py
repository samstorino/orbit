#!/usr/bin/env python3
"""Build and sign the "Cycle Sync" Apple Shortcut.

Usage: python3 shortcut/build_shortcut.py

Reads SHORTCUT_VERSION from src/version.js, writes an unsigned binary plist,
lints it with plutil, checks the action sequence, signs it with
`shortcuts sign --mode anyone`, and deletes the unsigned file.
Output: shortcut/Cycle Sync.shortcut (the file name sets the Shortcut's name).

Payload (text Shortcut Input, JSON):
  {v: 1, sv: int, backup?: str,
   calendar: {name: str, alert: str, events: [{start: 'YYYY-MM-DD', end: 'YYYY-MM-DD'}]}}
"""
import os
import plistlib
import re
import subprocess
import sys
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUTPUT = os.path.join(HERE, "Cycle Sync.shortcut")
UNSIGNED = os.path.join(HERE, "Cycle Sync.unsigned.shortcut")

# Paths are relative to iCloud Drive/Shortcuts/. The app alternates payload.slot between
# "a" and "b", so the two files hold the latest and the previous backup. (Copying the old
# file inside the Shortcut never produced a second file on device, rounds 3 and 4.)
BACKUP_A_PATH = "/Cycle/backup-a.enc"
BACKUP_B_PATH = "/Cycle/backup-b.enc"

# Values the app may send in calendar.alert -> days before the event's first day. The alert
# fires at ALERT_TIME on that day (a preset "1 day before" on an all-day event fires at
# midnight). "None" (and anything unknown) adds no alert.
ALERT_DAYS = {"At time of event": 0, "1 day before": 1, "2 days before": 2, "1 week before": 7}
ALERTS = list(ALERT_DAYS)
ALERT_TIME = "09:00"

# How far ahead Find Calendar Events looks for old predictions to remove.
LOOKAHEAD_DAYS = 730
UNIT_DAYS = 16  # NSCalendarUnitDay, as in Apple-built Find Calendar Events exports.

OBJ = "\ufffc"  # Object replacement character marking a variable inside text.


def read_shortcut_version():
    with open(os.path.join(ROOT, "src", "version.js"), encoding="utf-8") as f:
        match = re.search(r"SHORTCUT_VERSION\s*=\s*(\d+)", f.read())
    if not match:
        sys.exit("SHORTCUT_VERSION not found in src/version.js")
    return int(match.group(1))


def new_uuid():
    return str(uuid.uuid4()).upper()


# ---- Variable references -------------------------------------------------

def output_ref(action, name=None):
    """Reference to a previous action's output (the action dict must carry a UUID).

    Actions with a CustomOutputName are referenced by that name."""
    params = action["WFWorkflowActionParameters"]
    return {"Type": "ActionOutput", "OutputUUID": params["UUID"],
            "OutputName": params.get("CustomOutputName", name)}


def coerced(ref, item_class):
    """The same reference read as a given content type (e.g. Text, Number).

    If can only offer "is"/"is greater than" with a value field once it knows the
    input's type; a bare Dictionary Value has none, which shows as a red condition."""
    return dict(ref, Aggrandizements=[{"Type": "WFCoercionVariableAggrandizement",
                                       "CoercionItemClass": item_class}])


TEXT, NUMBER = "WFStringContentItem", "WFNumberContentItem"


SHORTCUT_INPUT = {"Type": "ExtensionInput"}
REPEAT_ITEM = {"Type": "Variable", "VariableName": "Repeat Item"}


def attachment(ref):
    return {"Value": ref, "WFSerializationType": "WFTextTokenAttachment"}


def text(*parts):
    """Text with embedded variables. Parts are plain strings or variable refs."""
    string, ranges = "", {}
    for part in parts:
        if isinstance(part, str):
            string += part
        else:
            # Ranges count UTF-16 code units.
            offset = len(string.encode("utf-16-le")) // 2
            ranges[f"{{{offset}, 1}}"] = part
            string += OBJ
    if not ranges:
        return string
    return {"Value": {"string": string, "attachmentsByRange": ranges},
            "WFSerializationType": "WFTextTokenString"}


def condition_input(ref):
    return {"Type": "Variable", "Variable": attachment(ref)}


# "flat": WFCondition/WFInput/value directly on the If (Apple-built exports up to client 1306).
# "table": the same fields wrapped in WFConditions (iOS 18+ multi-condition format), used
# only for the diagnostic B build.
IF_ENCODING = "flat"


# ---- Actions --------------------------------------------------------------

def action(identifier, params=None, with_uuid=False):
    params = dict(params or {})
    if with_uuid:
        params["UUID"] = new_uuid()
    return {"WFWorkflowActionIdentifier": "is.workflow.actions." + identifier,
            "WFWorkflowActionParameters": params}


def get_value(dictionary_ref, key, label):
    """Get Dictionary Value, renamed so the editor shows e.g. "Event Start", not "Dictionary Value"."""
    return action("getvalueforkey", {"WFInput": attachment(dictionary_ref),
                                     "WFGetDictionaryValueType": "Value",
                                     "WFDictionaryKey": key,
                                     "CustomOutputName": label}, with_uuid=True)


class If:
    """If / Otherwise / End If sharing one GroupingIdentifier."""

    def __init__(self, ref, condition, **values):
        self.group = new_uuid()
        cond = {"WFCondition": condition, "WFInput": condition_input(ref), **values}
        params = {"GroupingIdentifier": self.group, "WFControlFlowMode": 0}
        if IF_ENCODING == "table":
            params["WFConditions"] = {
                "Value": {"WFActionParameterFilterPrefix": 1,
                          "WFActionParameterFilterTemplates": [cond]},
                "WFSerializationType": "WFContentPredicateTableTemplate"}
        else:
            params.update(cond)
        self.start = action("conditional", params)

    def otherwise(self):
        return action("conditional", {"GroupingIdentifier": self.group, "WFControlFlowMode": 1})

    def end(self):
        return action("conditional", {"GroupingIdentifier": self.group, "WFControlFlowMode": 2,
                                      "UUID": new_uuid()})


HAS_ANY_VALUE, IS, GREATER_THAN = 100, 4, 2


def find_events(title_ref, date_row):
    """Find Calendar Events (all calendars) where Title is <title> and a Start Date row."""
    title_row = {"Operator": IS, "Property": "Title", "Removable": True,
                 "Values": {"String": text(title_ref), "Unit": 4}}
    return action("filter.calendarevents", {
        "WFContentItemFilter": {
            "Value": {"WFActionParameterFilterPrefix": 1,  # all conditions must match
                      "WFContentPredicateBoundedDate": False,
                      "WFActionParameterFilterTemplates": [date_row, title_row]},
            "WFSerializationType": "WFContentPredicateTableTemplate"},
    }, with_uuid=True)


def remove_if_found(found):
    """Remove Events, skipped when the Find returned nothing."""
    ref = output_ref(found, "Calendar Events")
    check = If(ref, HAS_ANY_VALUE)
    return [check.start,
            action("removeevents", {"WFInputEvents": attachment(ref),
                                    "WFCalendarIncludeFutureEvents": False}),
            check.end()]


def add_event(name_ref, start_ref, end_ref, alert_date_ref):
    params = {"WFCalendarItemTitle": text(name_ref),
              "WFCalendarItemDates": True,
              "WFCalendarItemAllDay": True,
              "WFCalendarItemStartDate": text(start_ref),
              "WFCalendarItemEndDate": text(end_ref),
              "ShowWhenRun": False}
    if alert_date_ref is not None:
        # "Custom" + a date string becomes an absolute-date alarm (WFAddNewEventAction,
        # iOS 18.2: datesInString -> EKAlarm alarmWithAbsoluteDate).
        params["WFAlertTime"] = "Custom"
        params["WFAlertCustomTime"] = text(alert_date_ref)
    return action("addnewevent", params)


def alert_day(alert_time_ref, days):
    """Adjust Date: the alert time `days` days earlier (calendar days, so DST keeps 9 AM)."""
    return action("adjustdate", {"WFDate": text(alert_time_ref), "WFAdjustOperation": "Subtract",
                                 "WFDuration": {"Value": {"Magnitude": days, "Unit": "days"},
                                                "WFSerializationType": "WFQuantityFieldValue"},
                                 "CustomOutputName": f"Alert {days} Days Before"}, with_uuid=True)


def alert_branches(alert_ref, name_ref, start_ref, end_ref, alert_time_ref, remaining=None):
    """Nested If/Otherwise picking the Add New Event whose alert matches calendar.alert."""
    remaining = ALERTS if remaining is None else remaining
    if not remaining:
        return [add_event(name_ref, start_ref, end_ref, None)]  # "None" or unknown
    value, days = remaining[0], ALERT_DAYS[remaining[0]]
    branch = If(alert_ref, IS, WFConditionalActionString=value)
    body = [add_event(name_ref, start_ref, end_ref, alert_time_ref)]
    if days:
        adjusted = alert_day(alert_time_ref, days)
        body = [adjusted, add_event(name_ref, start_ref, end_ref, output_ref(adjusted))]
    return ([branch.start, *body, branch.otherwise()]
            + alert_branches(alert_ref, name_ref, start_ref, end_ref, alert_time_ref, remaining[1:])
            + [branch.end()])


def notification(body):
    return action("notification", {"WFNotificationActionTitle": "Cycle Sync",
                                   "WFNotificationActionBody": body})


def build_actions(version):
    actions = []

    # 1. Get Dictionary from Input.
    payload = action("detect.dictionary", {"WFInput": attachment(SHORTCUT_INPUT)}, with_uuid=True)
    actions.append(payload)
    payload_ref = output_ref(payload, "Dictionary")

    backup = get_value(payload_ref, "backup", "Backup")
    slot = get_value(payload_ref, "slot", "Backup Slot")
    sv = get_value(payload_ref, "sv", "App Shortcut Version")
    calendar = get_value(payload_ref, "calendar", "Calendar Payload")
    actions += [backup, slot, sv, calendar]
    calendar_ref = output_ref(calendar)
    name = get_value(calendar_ref, "name", "Event Name")
    alert = get_value(calendar_ref, "alert", "Alert")
    events = get_value(calendar_ref, "events", "Events")
    actions += [name, alert, events]
    backup_ref = output_ref(backup)
    name_ref = output_ref(name)
    alert_ref = coerced(output_ref(alert), TEXT)
    events_ref = output_ref(events)

    # 2. Backup: slot "a" -> backup-a.enc, anything else -> backup-b.enc. Skipped when the
    #    payload has no backup (calendar-only).
    has_backup = If(coerced(backup_ref, TEXT), HAS_ANY_VALUE)
    slot_a = If(coerced(output_ref(slot), TEXT), IS, WFConditionalActionString="a")

    def save_backup(path):
        return action("documentpicker.save", {"WFInput": attachment(backup_ref),
                                              "WFAskWhereToSave": False,
                                              "WFFileDestinationPath": path,
                                              "WFSaveFileOverwrite": True})
    actions += [has_backup.start,
                slot_a.start, save_backup(BACKUP_A_PATH),
                slot_a.otherwise(), save_backup(BACKUP_B_PATH),
                slot_a.end(),
                has_backup.end()]

    # 3. Remove old predictions starting today or later, in any calendar.
    #    Two finds: "is today" catches today's all-day event, which started at
    #    midnight and so is not "in the next" N days from now.
    today = find_events(name_ref, {"Bounded": True, "Operator": 1002, "Property": "Start Date",
                                   "Removable": False, "Values": {}})
    actions.append(today)
    actions += remove_if_found(today)
    ahead = find_events(name_ref, {"Bounded": True, "Operator": 1000, "Property": "Start Date",
                                   "Removable": False,
                                   "Values": {"Number": str(LOOKAHEAD_DAYS), "Unit": UNIT_DAYS}})
    actions.append(ahead)
    actions += remove_if_found(ahead)

    # 4. Add the new predictions.
    repeat_group = new_uuid()
    actions.append(action("repeat.each", {"GroupingIdentifier": repeat_group, "WFControlFlowMode": 0,
                                          "WFInput": attachment(events_ref)}))
    start = get_value(REPEAT_ITEM, "start", "Event Start")
    end = get_value(REPEAT_ITEM, "end", "Event End")
    # 9 AM on the event's first day, from text like "2027-01-14 09:00".
    alert_time = action("date", {"WFDateActionMode": "Specified Date",
                                 "WFDateActionDate": text(output_ref(start), " " + ALERT_TIME),
                                 "CustomOutputName": "Alert Time"}, with_uuid=True)
    actions += [start, end, alert_time]
    actions += alert_branches(alert_ref, name_ref, output_ref(start), output_ref(end),
                              output_ref(alert_time))
    actions.append(action("repeat.each", {"GroupingIdentifier": repeat_group, "WFControlFlowMode": 2,
                                          "UUID": new_uuid()}))

    # 5. Report. The app can't see the installed version, so the Shortcut says when it's stale.
    count = action("count", {"WFCountType": "Items", "Input": attachment(events_ref)}, with_uuid=True)
    actions.append(count)
    too_old = If(coerced(output_ref(sv), NUMBER), GREATER_THAN, WFNumberValue=str(version))
    actions += [
        too_old.start,
        notification("Update Cycle Sync: open the app's Settings"),
        too_old.otherwise(),
        notification(text(f"Synced ✓ v{version} · ", output_ref(count, "Count"), " events")),
        too_old.end(),
    ]
    return actions


def build_workflow(version):
    return {
        "WFWorkflowActions": build_actions(version),
        "WFWorkflowClientVersion": "2302.0.4",
        "WFWorkflowMinimumClientVersion": 900,
        "WFWorkflowMinimumClientVersionString": "900",
        "WFWorkflowIcon": {"WFWorkflowIconStartColor": 4282601983, "WFWorkflowIconGlyphNumber": 59511},
        "WFWorkflowImportQuestions": [],
        "WFWorkflowTypes": ["ActionExtension"],
        "WFWorkflowInputContentItemClasses": ["WFStringContentItem", "WFGenericFileContentItem"],
        "WFWorkflowHasOutputFallback": False,
        "WFWorkflowHasShortcutInputVariables": False,
        "WFWorkflowOutputContentItemClasses": [],
        "WFQuickActionSurfaces": [],
    }


# ---- Self-check -------------------------------------------------------------

def check(path, version):
    """Parse the written plist and assert the action sequence and key params."""
    with open(path, "rb") as f:
        wf = plistlib.load(f)
    acts = [(a["WFWorkflowActionIdentifier"].removeprefix("is.workflow.actions."),
             a["WFWorkflowActionParameters"]) for a in wf["WFWorkflowActions"]]
    ids = [i for i, _ in acts]
    uuids = {p["UUID"] for _, p in acts if "UUID" in p}

    def fail(msg):
        sys.exit(f"self-check failed: {msg}")

    def expect(cond, msg):
        if not cond:
            fail(msg)

    # Every ActionOutput reference points at an earlier action's UUID, by its shown name.
    names = {}
    for _, params in acts:
        for ref, name in re.findall(r"'OutputUUID': '([0-9A-F-]+)', 'OutputName': '([^']*)'",
                                    repr(params)):
            expect(ref in names, f"reference to unknown or later output {ref}")
            expect(names[ref] in (None, name), f"output {ref} referenced as {name!r}, named {names[ref]!r}")
        if "UUID" in params:
            names[params["UUID"]] = params.get("CustomOutputName")
    label = {p["WFDictionaryKey"]: p["CustomOutputName"] for i, p in acts if i == "getvalueforkey"}
    uuid_of = {p["CustomOutputName"]: p["UUID"] for i, p in acts if "CustomOutputName" in p}

    def bound_to(value, key):
        """The text parameter is exactly one variable: the Get Dictionary Value for `key`."""
        ranges = value["Value"]["attachmentsByRange"]
        return (value["Value"]["string"] == OBJ and len(ranges) == 1
                and ranges["{0, 1}"]["OutputUUID"] == uuid_of[label[key]])

    # Comparisons read their input as a typed value; a bare Dictionary Value imports red.
    def conditions(p):
        if "WFConditions" in p:
            table = p["WFConditions"]
            expect(table["WFSerializationType"] == "WFContentPredicateTableTemplate", "If table type")
            return table["Value"]["WFActionParameterFilterTemplates"]
        return [p] if "WFCondition" in p else []

    ifs = [c for i, p in acts if i == "conditional" for c in conditions(p)]
    for c in ifs:
        value = c["WFInput"]["Variable"]["Value"]
        if c["WFCondition"] == IS and value["OutputUUID"] != uuid_of["Backup Slot"]:
            expect(value.get("Aggrandizements") == [{"Type": "WFCoercionVariableAggrandizement",
                                                    "CoercionItemClass": TEXT}]
                   and value["OutputUUID"] == uuid_of["Alert"] and c["WFConditionalActionString"],
                   "alert If compares Alert as Text with a value")
        if c["WFCondition"] == GREATER_THAN:
            expect(value.get("Aggrandizements") == [{"Type": "WFCoercionVariableAggrandizement",
                                                    "CoercionItemClass": NUMBER}]
                   and value["OutputUUID"] == uuid_of["App Shortcut Version"],
                   "version If compares sv as Number")
    expect(sorted(c.get("WFConditionalActionString", "") for c in ifs if c["WFCondition"] == IS)
           == sorted(ALERTS + ["a"]), "one alert If per alert value, plus the slot If")
    expect(len(uuids) == len([p for _, p in acts if "UUID" in p]), "duplicate UUIDs")

    # Control flow is balanced and nests properly.
    stack = []
    for i, p in acts:
        if i in ("conditional", "repeat.each"):
            mode, group = p["WFControlFlowMode"], p["GroupingIdentifier"]
            if mode == 0:
                stack.append(group)
            elif mode == 1:
                expect(stack and stack[-1] == group, "Otherwise outside its If")
            else:
                expect(stack and stack.pop() == group, "unbalanced End")
    expect(not stack, "unclosed If/Repeat")

    expect(ids[0] == "detect.dictionary", "first action is Get Dictionary from Input")
    expect(acts[0][1]["WFInput"]["Value"] == SHORTCUT_INPUT, "dictionary comes from Shortcut Input")
    keys = [p["WFDictionaryKey"] for i, p in acts if i == "getvalueforkey"]
    expect(keys == ["backup", "slot", "sv", "calendar", "name", "alert", "events", "start", "end"],
           f"dictionary keys {keys}")

    # Backup: one save per slot, inside If (Backup Slot as Text) is "a" / Otherwise, inside
    # If Backup has any value. No Get File.
    expect("documentpicker.open" not in ids and "gettext" not in ids, "no Get File rotation")
    save_at = [k for k, i in enumerate(ids) if i == "documentpicker.save"]
    saves = [acts[k][1] for k in save_at]
    expect([s["WFFileDestinationPath"] for s in saves] == [BACKUP_A_PATH, BACKUP_B_PATH],
           "saves to backup-a.enc then backup-b.enc")
    expect(all(s["WFAskWhereToSave"] is False and s["WFSaveFileOverwrite"] is True
               and s["WFInput"]["Value"]["OutputUUID"] == uuid_of["Backup"] for s in saves),
           "both save the payload backup, overwriting without asking")
    k_a, k_b = save_at
    slot_if, has_if = acts[k_a - 1][1], acts[k_a - 2][1]
    expect(ids[k_a - 1] == "conditional" and slot_if["WFControlFlowMode"] == 0
           and slot_if["WFCondition"] == IS and slot_if["WFConditionalActionString"] == "a"
           and slot_if["WFInput"]["Variable"]["Value"]["OutputUUID"] == uuid_of["Backup Slot"]
           and slot_if["WFInput"]["Variable"]["Value"]["Aggrandizements"][0]["CoercionItemClass"] == TEXT,
           "backup-a.enc save is under If (Backup Slot as Text) is a")
    otherwise, end_if = acts[k_a + 1][1], acts[k_b + 1][1]
    expect(k_b == k_a + 2 and otherwise.get("GroupingIdentifier") == slot_if["GroupingIdentifier"]
           and otherwise["WFControlFlowMode"] == 1 and end_if.get("GroupingIdentifier")
           == slot_if["GroupingIdentifier"] and end_if["WFControlFlowMode"] == 2,
           "backup-b.enc save is the Otherwise branch")
    expect(ids[k_a - 2] == "conditional" and has_if["WFCondition"] == HAS_ANY_VALUE
           and has_if["WFInput"]["Variable"]["Value"]["OutputUUID"] == uuid_of["Backup"]
           and acts[k_b + 2][1].get("GroupingIdentifier") == has_if["GroupingIdentifier"],
           "slot If sits inside If Backup has any value")

    finds = [p for i, p in acts if i == "filter.calendarevents"]
    expect(len(finds) == 2, "two Find Calendar Events")
    for f in finds:
        rows = f["WFContentItemFilter"]["Value"]["WFActionParameterFilterTemplates"]
        expect(rows[0]["Property"] == "Start Date" and rows[0]["Bounded"], "bounded Start Date row")
        expect(rows[1]["Property"] == "Title" and rows[1]["Operator"] == IS, "Title is <name> row")
    expect(ids.count("removeevents") == 2, "two Remove Events")
    expect(ids.index("removeevents") < ids.index("repeat.each"), "remove before adding")

    adds = [p for i, p in acts if i == "addnewevent"]
    expect(sorted(a.get("WFAlertTime", "None") for a in adds) == ["Custom"] * len(ALERTS) + ["None"],
           "one Add New Event per alert value, custom alert times")
    alert_time = [p for i, p in acts if i == "date"]
    expect(len(alert_time) == 1 and alert_time[0]["WFDateActionMode"] == "Specified Date"
           and alert_time[0]["WFDateActionDate"]["Value"]["string"] == f"{OBJ} {ALERT_TIME}"
           and alert_time[0]["WFDateActionDate"]["Value"]["attachmentsByRange"]["{0, 1}"]["OutputUUID"]
           == uuid_of["Event Start"], "alert time is 9 AM on the event's start date")
    adjusts = {p["UUID"]: p for i, p in acts if i == "adjustdate"}
    alert_days = []
    for a in adds:
        if "WFAlertCustomTime" not in a:
            continue
        src = a["WFAlertCustomTime"]["Value"]["attachmentsByRange"]["{0, 1}"]["OutputUUID"]
        if src == uuid_of["Alert Time"]:
            alert_days.append(0)
        else:
            adj = adjusts[src]
            expect(adj["WFAdjustOperation"] == "Subtract" and adj["WFDuration"]["Value"]["Unit"] == "days"
                   and adj["WFDate"]["Value"]["attachmentsByRange"]["{0, 1}"]["OutputUUID"]
                   == uuid_of["Alert Time"], "alert date is Alert Time minus whole days")
            alert_days.append(adj["WFDuration"]["Value"]["Magnitude"])
    expect(sorted(alert_days) == sorted(ALERT_DAYS.values()), f"alert offsets {alert_days}")
    for a in adds:
        expect(a["ShowWhenRun"] is False and a["WFCalendarItemAllDay"] is True, "silent all-day event")
        expect("WFCalendarItemCalendar" not in a, "default calendar")
        expect(bound_to(a["WFCalendarItemTitle"], "name") and bound_to(a["WFCalendarItemStartDate"], "start")
               and bound_to(a["WFCalendarItemEndDate"], "end"), "event title/start/end bound to payload")
    first_repeat, last_repeat = ids.index("repeat.each"), len(ids) - 1 - ids[::-1].index("repeat.each")
    expect(all(first_repeat < k < last_repeat for k, i in enumerate(ids) if i == "addnewevent"),
           "events are added inside the repeat")

    notes = [p["WFNotificationActionBody"] for i, p in acts if i == "notification"]
    expect(notes[0] == "Update Cycle Sync: open the app's Settings", "update notification")
    synced = notes[1]["Value"]
    expect(synced["string"] == f"Synced ✓ v{version} · {OBJ} events", "synced notification text")
    offset = synced["string"].index(OBJ)
    expect(list(synced["attachmentsByRange"]) == [f"{{{offset}, 1}}"], "count attachment range")
    version_if = [c for c in ifs if c["WFCondition"] == GREATER_THAN]
    expect(len(version_if) == 1 and version_if[0]["WFNumberValue"] == str(version), "sv > version check")

    expect(wf["WFWorkflowTypes"] == ["ActionExtension"]
           and "WFStringContentItem" in wf["WFWorkflowInputContentItemClasses"], "accepts text input")
    print(f"self-check ok: {len(acts)} actions")


def main():
    """`--variant-b PATH` writes a diagnostic copy with the WFConditions If encoding instead."""
    global IF_ENCODING, OUTPUT, UNSIGNED
    if sys.argv[1:2] == ["--variant-b"]:
        IF_ENCODING, OUTPUT = "table", os.path.abspath(sys.argv[2])
        UNSIGNED = OUTPUT.removesuffix(".shortcut") + ".unsigned.shortcut"
    version = read_shortcut_version()
    with open(UNSIGNED, "wb") as f:
        plistlib.dump(build_workflow(version), f, fmt=plistlib.FMT_BINARY)
    try:
        subprocess.run(["plutil", "-lint", UNSIGNED], check=True)
        check(UNSIGNED, version)
        # Signing prints harmless "Unrecognized attribute string flag" errors.
        subprocess.run(["shortcuts", "sign", "--mode", "anyone", "--input", UNSIGNED,
                        "--output", OUTPUT], check=True)
    finally:
        os.remove(UNSIGNED)
    size = os.path.getsize(OUTPUT)
    if size <= 10 * 1024:
        sys.exit(f"signed file is only {size} bytes; expected over 10 KB")
    print(f"signed: {OUTPUT} ({size} bytes, Shortcut version {version})")


if __name__ == "__main__":
    main()
