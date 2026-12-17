# Cycle prediction research

Date: 2026-12-17. Scope: how to predict next period, period length, ovulation, fertile window, phase,
and "late" state from calendar data alone, on-device, in a few hundred lines of JavaScript.

How to read the citations: every claim links to the source it came from. Where a number was read from a
secondary summary instead of the primary text, it is marked **(secondary)**. Design choices that are my
judgment and not a published result are marked **(judgment)**.

---

## 1. Key findings

### 1.1 Cycle variability: the "28 days / day 14" model is wrong for most cycles

- **Only ~13% of cycles are 28 days.** 612,613 ovulatory cycles from Natural Cycles users: mean cycle 29.3
  days (SD 5.2), follicular 16.9 (SD 5.3), luteal 12.4 (SD 2.4), bleed 4.0 (SD 1.5); 13% of cycles were 28
  days. [Bull 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244). A second dataset (75,981 cycles,
  LH-test users) found 12.4% of cycles were 28 days, although users *believed* 23–25% were.
  [Soumpasis 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7164578). In Flo's own data, 16% of 1.58M women
  had a 28-day median. [Grieger 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7381001).
- **Ovulation on day 14 is the exception.** In 28-day cycles ovulation fell on day 15 (27%), 16 (21%), 14
  (20%), spread over 10 days. [Soumpasis 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7164578). Only 24%
  of ovulations fall on days 14–15 in fertility-awareness app data.
  [Symul 2019, EPFL summary](https://news.epfl.ch/news/are-fertility-apps-useful). Only ~30% of women have
  their whole fertile window inside days 10–17. [Wilcox 2000](https://pmc.ncbi.nlm.nih.gov/articles/PMC27529).
- **The follicular phase drives cycle-length variation, but the luteal phase is not fixed either.**
  Follicular length by cycle length runs 10.4 → 26.8 days while luteal runs 8.0 → 12.9 (table below).
  [Bull 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244). Within the same woman, luteal length
  differed by more than 3 days in 59% of women.
  [Najmabadi 2020](https://pubmed.ncbi.nlm.nih.gov/32104920/). A 1-year prospective study of 53 prescreened
  healthy women found median within-woman variances of 3.1 (cycle), 5.2 (follicular) and 3.0 (luteal)
  days², 26% of cycles with a luteal phase under 10 days, and 17% of women with at least one anovulatory
  cycle of normal length. [Henry 2024](https://academic.oup.com/humrep/article/39/11/2565/7775370).

| Cycle length | Share of cycles | Follicular (mean ± SD) | Luteal (mean ± SD) |
|---|---|---|---|
| 15–20 | <1% | 10.4 ± 2.4 | 8.0 ± 2.4 |
| 21–24 | 8% | 12.4 ± 2.2 | 11.0 ± 2.2 |
| 25–30 | 65% | 15.2 ± 2.5 | 12.4 ± 2.2 |
| 31–35 | 19% | 19.5 ± 2.7 | 12.9 ± 2.3 |
| 36–50 | 7% | 26.8 ± 4.5 | 12.9 ± 2.8 |

Source: [Bull 2019, Table 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244).

- **Within-person variation is large even in "regular" women.** 42.5% of regularly cycling women had
  cycles differing by more than 7 days within a year.
  [Fehring 2006](https://pubmed.ncbi.nlm.nih.gov/16700687/). 52% of women varied by 5+ days across
  cycles, and under 1% had four identical consecutive cycles.
  [Soumpasis 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7164578). 46% had a range of 7+ days and 20% a
  range of 14+ days ([Creinin 2004](https://pubmed.ncbi.nlm.nih.gov/15451332/), figures **(secondary)** via
  [Fehring 2006](https://pubmed.ncbi.nlm.nih.gov/16700687/)).
- **Per-person SD: sources disagree by a factor of ~1.5–2.** Natural Cycles users (clean, ovulatory cycles
  only): per-user SD 2.3–2.9 days by age. [Bull 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244).
  Apple Women's Health Study (general app users): within-person SD 3.8–5.4 days by age, 11.2 over age 50.
  [AWHS 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/). The gap is selection (Bull requires
  detected ovulation and 6+ cycles). A prior should sit between them.
- **Age matters.** Cycles shorten ~0.18 days per year from 25 to 45.
  [Bull 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244). Variability is lowest at 35–39 and rises
  on both sides:

| Age | Mean length vs 35–39 | Within-person SD | % cycles >38 d | % cycles <24 d |
|---|---|---|---|---|
| <20 | +1.6 | 5.3 | 9.0 | 8.4 |
| 20–24 | +1.4 | 5.1 | 7.4 | 7.7 |
| 25–29 | +1.1 | 4.7 | 6.6 | 6.5 |
| 30–34 | +0.6 | 4.3 | 4.8 | 7.0 |
| 35–39 | ref | 3.8 | 3.2 | 8.4 |
| 40–44 | −0.5 | 4.0 | 2.8 | 12.2 |
| 45–49 | −0.3 | 5.4 | 5.0 | 16.7 |
| 50+ | +2.0 | 11.2 | 18.2 | 21.9 |

Source: [AWHS 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/) (overall mean 28.7, median 28,
5th–95th percentile 22–38 days).

- **About 8% of app users are consistently highly variable** (median difference between consecutive cycles
  over 9 days; mean cycle 37 ± 14 days). [Li 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7250828).

### 1.2 Prediction methods: the center estimator barely matters; outliers, ranges and in-cycle updates do

- **Mean ≈ median ≈ neural nets ≈ hierarchical Bayes at the start of a cycle.** On 186,000 Clue users
  (10 cycles of history, predict the 11th), RMSE in days on day 0 was: mean 7.50, median 7.49, LSTM 7.40,
  RNN 7.76, CNN 8.03, hierarchical Bayesian model 7.38.
  [Li 2021 (JAMIA)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275),
  [preprint](https://arxiv.org/abs/2102.12439). Swapping median for mean or adding ML buys ~0.1 day.
- **The win comes from updating as the cycle runs and from modeling missed logs.** On day 40 of the
  current cycle, RMSE was 21.9 (mean) and 23.4 (median) against 11.8 for the Bayesian model, because static
  predictors keep insisting on a date that has passed.
  [Li 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275).
- **Errors are heavy-tailed.** For users with very consistent cycles, median absolute error was 1.5 days
  while RMSE was 6.15: most predictions are close and a few are far off (skipped logs, one-off long
  cycles). [Li 2021 preprint](https://arxiv.org/abs/2102.12439). A point date with no range hides this.
- **Published model worth copying in spirit.** Li et al. use cycle length ~ Poisson(λ·(1+skips)), λ ~
  Gamma(κ, γ), skips ~ truncated Geometric(π), π ~ Beta(α, β), initialized at κ=180, γ=6 (mean 30,
  SD 2.2), α=2, β=20 (skip probability ~9%). Once population hyperparameters are set, predictions for a new
  user need no other users' data. [Li 2021 preprint](https://arxiv.org/abs/2102.12439). Limitation for
  our use **(judgment)**: a Poisson forces variance = mean (SD ≈ 5.4 for a 29-day cycle), so it cannot
  express a very regular person; a normal model with a personal variance can.
- **Missed logging is common and detectable by rule.** 42% of Clue users had at least one artificially
  long cycle; in 89% of those, nothing bleeding-related was tracked in the expected window. Rule used:
  drop the longer cycle when the difference between consecutive cycles exceeds the user's median
  difference by 10+ days. [Li 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7250828). AWHS rule: flag a
  cycle longer than (personal median + median absolute difference between adjacent cycles + 15 days), and
  drop cycles under 10 or over 90 days. [AWHS 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/).
  Bull also used a 10–90 day validity range. [Bull 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244).
- **Cycle length drifts, so recent cycles deserve more weight; how much is unsettled.** State-space
  (random-walk) models fit better than a fixed personal mean, with a slow state drift (SD ~1.0 day/cycle)
  under larger cycle noise (SD ~1.5) and a separate "overdispersed" regime (SD ~4.8) for nonstandard
  cycles. Lag-one autocorrelation differs in sign between women.
  [Oliveira 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8379295). That study reports RMSE 1.6 days on a
  last-cycle holdout but 5.2–6.3 on a larger test set, in female athletes, so its tight number does not
  generalize. Evidence supports "some recency weighting inside a bounded window" and nothing more precise.
- **How many cycles are needed.** Li's model is stable with at least 4 training cycles.
  [Li 2021 preprint](https://arxiv.org/abs/2102.12439). Clue says 3 cycles for core predictions and uses
  the last 12 for predictions.
  [Clue support](https://support.helloclue.com/hc/en-us/articles/214434406-How-are-my-predictions-and-averages-calculated)
  **(secondary: page blocks automated fetch; read via search summary)**. Apple needs 2 logged periods.
  [Apple IFU](https://www.apple.com/legal/ifu/cycle-tracking/4-0/0308/Cycle-IFU-en_US.pdf). Flo starts at 1.
  [Flo help](https://help.flo.health/hc/en-us/articles/4406826523284-Checking-your-cycle-predictions).
- **Real apps are off by days for anyone not perfectly regular.** Ten apps fed five realistic histories:
  all were right for a constant 28-day woman; for the others next-period predictions were typically 1–2
  days early, and 2–8 days off for the irregular one; 67% of ovulation predictions were 2–9 days early;
  fertile windows ranged 6–16 days between apps.
  [Worsfold 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8504278).

### 1.3 Ovulation and fertile window from dates alone

- **Biological window is 6 days: the 5 days before ovulation plus ovulation day.** Conception occurred
  only with intercourse in that window (probability 0.10 five days before, 0.33 on ovulation day).
  [Wilcox 1995, abstract](https://scholars.duke.edu/publication/769684). The placeholder's "+1 day after"
  is not supported by this study; it is a buffer some apps add.
- **Calendar-only ovulation day is right about one time in five.** No better than 21% for apps and
  calendar methods tested against LH-dated ovulation in 949 women.
  [Johnson 2018](https://www.tandfonline.com/doi/10.1080/03007995.2018.1475348) (authors work for an
  ovulation-test maker; treat the framing with care, but the variance it rests on is confirmed by
  independent data above).
- **"Start − 14" versus the data.** Luteal phase averages 12.4 days and depends on cycle length (table in
  1.1). If the luteal phase is counted from the day after ovulation, ovulation falls on (next start −
  luteal − 1): about 12 days before the next period for 21–24 day cycles, 13 for 25–30, 14 for 31+.
  **(derivation is mine; it assumes Bull's follicular phase includes ovulation day, which is consistent
  with their phases summing to cycle length.)** Cross-checks: realistic 23/28/33-day profiles ovulate on
  day 13/16/20, i.e. 11/13/14 days before the next start.
  [Worsfold 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8504278). Apple and Clue both use next start − 13.
  [Apple support](https://support.apple.com/en-us/120356),
  [Clue support](https://support.helloclue.com/hc/en-us/articles/214434406-How-are-my-predictions-and-averages-calculated)
  **(secondary)**. So −14 is about a day early for typical cycles and two days early for short ones; the
  bigger error is presenting any single day as known.
- **Honest width.** Even for regular cycles, at least 10% of women are in their fertile window on every
  day from day 6 to day 21, and 1–6% on the day the next period is due.
  [Wilcox 2000](https://pmc.ncbi.nlm.nih.gov/articles/PMC27529). The Standard Days Method, a calendar
  method with trial data, needs 12 days (days 8–19) and only applies to 26–32 day cycles; about 5 in 100
  pregnancies per year with perfect use.
  [CDC](https://www.cdc.gov/contraception/hcp/usspr/standard-days-method.html). Flo widens its window to
  about 14 days when it cannot predict cycle length reliably. [Flo](https://flo.health/flo-accuracy).
  A 6-day window alone is therefore a "most likely" band; the honest "possible" band is 12–14 days for a
  regular user and wider otherwise.
- **Normal-length cycles are not always ovulatory** (2.6% of cycles in prescreened healthy women).
  [Henry 2024](https://academic.oup.com/humrep/article/39/11/2565/7775370). Phase labels are inferences.

### 1.4 What the big apps say publicly

| App | Stated approach | Published accuracy |
|---|---|---|
| Apple Cycle Tracking | Logged periods and typical lengths; fertile window = next start − 13 days, shifted by a positive LH test; refined by heart rate and wrist temperature on Watch. Spotting has no effect on predictions. Cycle factors (pregnancy, lactation, contraceptive) switch off fertile-window predictions and deviation alerts. [Support](https://support.apple.com/en-us/120356), [IFU](https://www.apple.com/legal/ifu/cycle-tracking/4-0/0308/Cycle-IFU-en_US.pdf) | Pre-specified analysis: period start within ±3-day equivalence bounds (1,238 cycles, 260 users); ovulation within ±2 days of LH test (with wrist temperature). [IFU](https://www.apple.com/legal/ifu/cycle-tracking/4-0/0308/Cycle-IFU-en_US.pdf) |
| Clue | Last 12 cycles for predictions, last 6 for displayed averages; ovulation = predicted start − 13; users can exclude atypical cycles; 3 cycles for core predictions. [Support](https://support.helloclue.com/hc/en-us/articles/214434406-How-are-my-predictions-and-averages-calculated) **(secondary)** | None for the consumer predictor. Research with Columbia: [Li 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7250828), [Li 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275) |
| Flo | "Specialized AI algorithm" over logged dates and symptoms; predictions from 1 logged period, better with 3–12; shows a "delay" when late; widens fertile window to ~14 days when unsure. [Accuracy page](https://flo.health/flo-accuracy), [help](https://help.flo.health/hc/en-us/articles/4406826523284-Checking-your-cycle-predictions) | "90% of users said Flo accurately predicts" (survey, no method given). [Flo](https://flo.health/flo-accuracy). A contractor's marketing case study claims error fell from 5.6 to 2.6 days for irregular cycles with a neural net; not peer reviewed, metric undefined. [InData Labs](https://indatalabs.com/resources/neural-network-implementation-in-healthcare-app) |
| Natural Cycles | Daily temperature (plus optional LH) to detect ovulation; adds extra "red" days as a safety margin; defaults to red when unsure; more red days in the first 1–3 cycles. [NC help](https://help.naturalcycles.com/hc/en-us/articles/360003363813-Why-do-I-get-so-many-Red-Days) | Company-authored studies; cycle statistics in [Bull 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244). Not comparable: it measures ovulation, we cannot |

Takeaway: the two apps that publish a formula (Apple, Clue) use a simple calendar rule with a 13-day
offset. Nobody publishes independent accuracy for calendar-only prediction better than "±3 days for most".

### 1.5 Symptoms as predictors

- Symptom patterns differ between consistent and highly variable users (statistical association), which is
  not the same as improving a date prediction. [Li 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7250828).
- A Columbia dissertation reports that symptom time series can help predict menstruation; I could not
  retrieve its numbers. [Li dissertation](https://core.ac.uk/download/516519351.pdf) **(unverified)**.
- Flo's "400 inputs" neural net claim comes from vendor marketing (above). Apple states that spotting and
  similar logged inputs have no impact on predictions.
  [Apple IFU, per search summary](https://www.apple.com/legal/ifu/cycle-tracking/ct-ifu-3-0-en_US.pdf) **(secondary)**.
- I found no published, validated rule of the form "symptom X logged ⇒ period in N days" that works
  without training data. **Recommendation: do not let symptom or mood tags move predictions in v1.** A
  cheap, honest alternative is descriptive: "you usually log cramps 1–2 days before your period".

### 1.6 Clinical thresholds used below

- **Normal (adults):** cycle 24–38 days, bleeding up to 8 days, shortest-to-longest variation ≤9 days
  (ages 18–25 and 42–45) or ≤7 days (26–41). The variation limit is a 75th-percentile figure, so a quarter
  of healthy women exceed it. [FIGO 2018](https://www.pure.ed.ac.uk/ws/files/75445783/Munro_et_al_2018_International_Journal_of_Gynecology_26_Obstetrics.pdf),
  [StatPearls summary](https://www.ncbi.nlm.nih.gov/books/NBK500020/).
- **Irregular cycles (PCOS guideline 2023):** from 3 years after menarche to perimenopause, cycles under 21
  or over 35 days, or fewer than 8 cycles a year; more than 90 days for any one cycle from 1 year after
  menarche; 21–45 days is acceptable 1–3 years after menarche; irregularity is normal in the first year.
  [Teede 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10505534/).
- **Adolescents (ACOG CO 651):** typical cycle 21–45 days, flow 7 days or less; evaluation if cycles are
  more than 90 days apart. [PubMed record](https://pubmed.ncbi.nlm.nih.gov/26595586/); thresholds
  **(secondary)** via [AAFP](https://www.aafp.org/pubs/afp/issues/2020/0515/p633.html) and
  [Contemporary Pediatrics](https://www.contemporarypediatrics.com/view/menstruation-sixth-vital-sign);
  ACOG's page is paywalled.
- **Secondary amenorrhea:** no period for 3 months if previously regular, 6 months if previously
  irregular; warrants evaluation; exclude pregnancy first.
  [AAFP 2019](https://www.aafp.org/pubs/afp/issues/2019/0701/p39.html).
- **Perimenopause (STRAW+10):** early transition = a persistent difference of 7+ days between consecutive
  cycles (recurring within 10 cycles); late transition = a gap of 60+ days; menopause confirmed after 12
  months. [Harlow 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3340903).
- **Apple's alert definitions** (FIGO-derived): irregular = 17+ day spread between shortest and longest
  cycle over 6 months; infrequent = 1–2 periods in 6 months; prolonged = 10+ days of bleeding at least
  twice in 6 months; persistent spotting = spotting in 2+ cycles in 6 months.
  [AWHS deviations paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC9877138/); HealthKit wording
  **(secondary)** via [Apple developer docs](https://developer.apple.com/documentation/healthkit/hkcategorytypeidentifier/irregularmenstrualcycles).
- **Pregnancy test timing:** from the first day of a missed period, or 21 days after unprotected sex.
  [NHS](https://www.nhs.uk/pregnancy/trying-for-a-baby/doing-a-pregnancy-test/).

---

## 2. Recommended algorithm

Summary: a normal model of the person's cycle length with (a) a population prior that the person's own
history progressively overrides, (b) mild recency weighting inside a 12-cycle window, (c) rule-based
handling of missed logs and one-off outliers, (d) a predictive distribution that is re-conditioned every
day on "no period yet", and (e) uncertainty that widens for periods 2 and 3. All numeric constants are in
one table so they can be tuned.

### 2.1 Definitions

- **Flow day:** a day tagged light, medium or heavy. **Spotting is not flow** and never starts a period
  ([AWHS 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/) excluded spotting; Clue's research
  definition requires bleeding "greater than spotting",
  [Li 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7250828)).
- **Period:** a run of flow days. A new period starts on a flow day preceded by at least 2 non-flow days
  ([AWHS 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/)). A single non-flow or spotting day
  inside a run does not split it. Period length = first flow day to last flow day, inclusive.
- **Cycle length L:** days from one period start to the next. The current open cycle has no length yet;
  `d` = days since the last period start (0 on the start day).
- **Valid cycle:** 10 ≤ L ≤ 90, not user-excluded, and not overlapping a cycle factor (hormonal
  contraception, pregnancy, postpartum). Range from
  [Bull 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244) and
  [AWHS 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/).

### 2.2 Constants

| Name | Value | Source / reasoning |
|---|---|---|
| `MU0` prior mean cycle | 29 days; optional by age: <25 → 30, 25–34 → 29, 35–39 → 28, 40+ → 27; or the user's stated typical length clamped to 21–45 | Bull mean 29.3 and age table (30.3, 29.9, 29.2, 28.2, 27.4), Clue median 29, AWHS mean 28.7. [Bull](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244), [Li 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7250828), [AWHS](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/) |
| `TAU0` between-person SD of mean | 3.5 days | Population SD 5.2 minus within-person SD ~3.8 gives ~3.5; Henry between-women variance 10.3 (SD 3.2); Li's prior SD 2.2. [Bull](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244), [Henry](https://academic.oup.com/humrep/article/39/11/2565/7775370), [Li 2021](https://arxiv.org/abs/2102.12439) **(judgment between sources)** |
| `SIGMA0` prior within-person SD | 4.0 days (age unknown or 20–44); 5.3 (<20 or 45–49); 8.0 (50+) | Between Bull's 2.3–2.9 (clean data) and AWHS's 3.8–5.4 (general users); AWHS 11.2 for 50+ includes artifacts, so 8. **(judgment)** |
| `NU0` prior weight on variance | 2 pseudo-observations | Lets ~6 real cycles dominate. **(judgment)** |
| `WINDOW` | last 12 valid cycles | Clue uses 12; drift evidence in 1.2 |
| `RHO` recency decay | 0.85 per cycle (newest weight 1) | Random-walk evidence supports discounting; exact rate unsettled. **(judgment)** |
| `MIN_L`, `MAX_L` | 10, 90 | Bull, AWHS |
| `Z80` | 1.2816 | 80% central range |
| `LUT_SD` | 2.3 days | Luteal SD within a cycle-length band. [Bull](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244) |
| Default period length | prior 4.5 days with weight 2 (rounds to 5 with no data) | Bull 4.0 ± 1.5, Clue median 4; rounding up is the safer error. **(judgment)** |

### 2.3 Cleaning the history

1. Build periods from flow days (2.1). If two starts are fewer than 10 days apart, treat the second as part
   of the same episode for prediction and ask the user (see edge cases).
2. Take the last `WINDOW` valid cycles.
3. Personal baseline: if there are 3+ cycles in the window, `med` = median length and `medCLD` = median
   absolute difference between adjacent cycles; otherwise `med = MU0`, `medCLD = 3`.
4. **Suspected missed log:** `T = med + medCLD + 15` (AWHS rule). A cycle with `L > T` is flagged. Flagged
   cycles are left out of the estimate until the user answers the prompt "Did you have a period you didn't
   log?": "yes / not sure" keeps it excluded; "no, it really was that long" sets `confirmedReal` and it is
   included from then on.
5. **One-off outliers that are kept** (confirmed long cycles, short cycles): winsorize instead of
   deleting. `madn = 1.4826 × median(|L − med|)`, `c = max(7, 3 × madn)`, `Lc = clamp(L, med − c, med + c)`.
   A real 50-day cycle in a 28-day history counts as 35: it nudges the estimate and widens the range but
   cannot hijack it. For genuinely irregular users `madn` is large and nothing is clipped. **(judgment;
   rationale: cycles behave as a mix of "standard" and occasional "nonstandard" cycles,
   [Oliveira 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8379295))**

### 2.4 Estimating the person's mean and spread

With `n` cleaned cycles, newest first index `k = 0..n−1`, weights `w_k = RHO^k`, `W = Σ w_k`:

```
mw     = Σ w_k · Lc_k / W                         (recency-weighted mean)
S      = Σ (Lc_k − mean(Lc))²                     (unweighted sum of squares)
sigma² = (NU0 · SIGMA0² + S) / (NU0 + n − 1)      (n ≥ 1;  n = 0 → SIGMA0²)
p0     = 1 / TAU0² ;  pd = W / sigma²
m      = (MU0 · p0 + mw · pd) / (p0 + pd)         (n = 0 → MU0)
v_m    = 1 / (p0 + pd)                            (n = 0 → TAU0²)
s      = sqrt(sigma² + v_m)                       (predictive SD of the next cycle length)
```

Behavior: with 0 cycles the prediction is the prior (29 ± 7). One cycle moves it ~40% of the way toward
that cycle. By 6 cycles the person's data carries ~90% of the weight. A perfectly regular 12-cycle history
ends up with s ≈ 1.9 (range about −2/+3 days).

### 2.5 Predictive distribution, conditioned on today

Discretize instead of using special functions:

```
P(L = x) ∝ exp(−(x − m)² / (2 s²))      for x = 10..90
unconditional: due = round(m); [lo0, hi0] = 10th and 90th percentile
conditional on today: drop x < d, renormalize → mean1, sd1, [lo1, hi1]
```

Percentile = smallest x whose cumulative probability reaches 0.10 / 0.90. Conditioning on `d` is what makes
the prediction roll forward once the due date passes (the effect measured in
[Li 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275)).

### 2.6 Next three periods (calendar)

```
start_1 = lastStart + round(mean1),  range [lo1, hi1]
for k = 2, 3:
  mean_k = mean1 + (k − 1) · m
  sd_k   = sqrt(sd1² + (k − 1) · sigma² + (k − 1)² · v_m)
  start_k = lastStart + round(mean_k),  range = round(mean_k ∓ Z80 · sd_k)
```

Cycle-to-cycle noise adds as √k; uncertainty about the person's true mean adds linearly in k. For the
regular user the ranges are about ±2.5, ±4, ±5 days; for a new user ±7, ±10, ±13.

Calendar guidance **(judgment)**: write period 1 as the predicted span, periods 2–3 with "(estimate)" in
the title and the range in the notes; rewrite events only when a date moves by a day or more; when the
state is `late` or worse, do not move the overdue event daily (leave it, and update the later two only
when the next period is logged).

### 2.7 Period length

`periodLen = round((2 × 4.5 + Σ lengths of last ≤6 completed periods) / (2 + count))`, ignoring periods
longer than 10 days (treated as outliers in [Li 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275))
and the period in progress. If the current period has already run longer than `periodLen`, extend the
display one day at a time.

### 2.8 Ovulation and fertile window (estimates only)

```
offset   = 12 if m < 25;  13 if 25 ≤ m ≤ 30;  14 if m > 30
ovDate   = lastStart + due − offset
fertile  = [ovDate − 5, ovDate]                       ("most likely" 6 days)
s_ov     = sqrt(s² + LUT_SD²)
u        = round(Z80 · s_ov)
possible = [ovDate − 5 − u, ovDate + u]               ("possible" band)
if s_ov > 6 → no ovulation, fertile window or phase estimate
```

- Use the unconditional `due` so the estimate does not slide around daily. Once the cycle is `late`, label
  ovulation timing for this cycle as unknown ("probably later than estimated, or did not occur").
- `s_ov` treats cycle-length error and luteal variation as independent, which slightly overstates the
  spread (conservative). For a regular user u = 4, so the possible band is 14 days; with no history u = 7.
- Do not add "+1 day after ovulation" to the 6-day window; the `possible` band covers it.
- If the user logs a positive LH test (optional input), set ovulation to the day after the first positive
  test in that cycle (Apple aligns day 5 of the window to the first positive test,
  [Apple support](https://support.apple.com/en-us/120356); the LH surge onset precedes ovulation by 35–44
  hours, [Su 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5689497/)) and shrink `u` to 1 for that cycle.
  After 3+ cycles with a positive test, replace `offset` with the person's median (next start − ovulation
  day).

### 2.9 Phase for a given day in the current cycle

In priority order:

1. `menstrual`: a logged flow day, or (period end not logged and `d < periodLen`).
2. `late`: status is `late` or worse (2.10). Show no phase name.
3. If no ovulation estimate (irregular, on hormonal contraception, postpartum): `non-bleeding`, no phase.
4. `ovulation` ("around ovulation, estimated"): `ovDate − 1 .. ovDate + 1`.
5. `luteal`: after `ovDate + 1` until the next period starts (stays luteal through status `due`).
6. `follicular`: everything else before `ovDate − 1`.

### 2.10 Late-period logic

Evaluated daily while no new period is logged, first match wins:

| Status | Condition | Behavior |
|---|---|---|
| `no_prediction` | d ≥ 90 | No dates. "It's been 90+ days since your last logged period." Suggest talking to a clinician if this is not explained by pregnancy, contraception, breastfeeding or menopause. Prompt for a missed log. |
| `long_gap` | d ≥ 60 | No dates for upcoming periods. Same prompts; if age ≥ 40 mention perimenopause as a common cause. |
| `very_late` | d > T (the missed-log threshold) | No dates. Ask "Did you have a period you didn't log?" |
| `late` | d > hi0 | "Period is N days late", N = d − due. Next start shown as the conditional estimate (in practice "any day now"). Once, if not on contraception: "If pregnancy is possible, a home test is reliable from the first day of a missed period." |
| `due` | due ≤ d ≤ hi0 | "Period expected any day; still within your usual range." Not called late. |
| `on_track` | d < due | Normal display. |

Why "late" starts at the edge of the range and not the day after the due date: for half of all cycles the
period arrives after the point estimate by construction, so calling day +1 "late" is wrong half the time.
Thresholds: 60 days ([STRAW+10](https://pmc.ncbi.nlm.nih.gov/articles/PMC3340903)), 90 days
([AAFP](https://www.aafp.org/pubs/afp/issues/2019/0701/p39.html),
[PCOS guideline](https://pmc.ncbi.nlm.nih.gov/articles/PMC10505534/), FIGO amenorrhea), test timing
([NHS](https://www.nhs.uk/pregnancy/trying-for-a-baby/doing-a-pregnancy-test/)). When the next period is
finally logged, the long cycle goes through 2.3 like any other.

### 2.11 "Variable" label and "consider seeing a doctor" flags

Computed from raw (unclipped) data. Suppressed while a cycle factor is active, for the first 3 cycles after
stopping hormonal contraception or after childbirth, and (flags 2–3) for users who say they are within
3 years of their first period.

Informational label, no medical nudge:

- `variable`: over the last 6+ completed cycles within 12 months, longest − shortest > 7 days (ages 26–41)
  or > 9 days (other ages) (FIGO). Text: "Your cycles vary more than average, so predictions are less
  precise." About a quarter of healthy users will see this; that is expected.

Doctor nudges (show once per trigger, dismissible, never diagnostic):

| # | Trigger | Source |
|---|---|---|
| 1 | Any gap ≥ 90 days (current or completed, not user-excluded) | AAFP, PCOS guideline |
| 2 | Median of last 6 cycles < 21 or > 35 days, or fewer than 8 periods in the last 12 months of continuous tracking | [PCOS guideline](https://pmc.ncbi.nlm.nih.gov/articles/PMC10505534/) |
| 3 | Longest − shortest ≥ 17 days among cycles in the last 6 months | [Apple/AWHS](https://pmc.ncbi.nlm.nih.gov/articles/PMC9877138/) |
| 4 | Bleeding of 10+ days at least twice in 6 months | Apple/AWHS; FIGO normal is ≤ 8 days |
| 5 | Spotting between periods in 2+ cycles in 6 months | Apple/AWHS **(secondary)** |
| 6 | Age ≥ 40 and either a 7+ day difference between consecutive cycles twice within 10 cycles, or a gap ≥ 60 days: "these changes are common in perimenopause; worth mentioning to your clinician" | [STRAW+10](https://pmc.ncbi.nlm.nih.gov/articles/PMC3340903) |

---

## 3. Edge cases

| Case | Detection | App behavior | Source |
|---|---|---|---|
| No history (0 cycles) | n = 0 | Predict lastStart + MU0 with range ≈ ±7 days; label "based on typical cycles; improves as you log". Ask typical length once at onboarding and use it as MU0 | Priors in 2.2; self-reported length is biased toward 28 ([Soumpasis](https://pmc.ncbi.nlm.nih.gov/articles/PMC7164578)), so it only sets the prior |
| 1–2 cycles | n ≤ 2 | Shrinkage formula handles it; ranges stay wide; no variability flags until 3 cycles (label) or 6 (median rule) | [Li 2021](https://arxiv.org/abs/2102.12439) (stable from ~4 cycles) |
| Single very long cycle | L > med + medCLD + 15 | Exclude pending prompt; if confirmed real, include winsorized | [AWHS](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/), [Li 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7250828) |
| Missed logging vs truly long | Same rule; cannot be told apart from dates alone (89% of such cycles had no tracking in the expected window) | Ask the user; default assumption is "missed log" | [Li 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7250828) |
| Very short cycle | L ≤ 20 and L < med − 7 | Ask "Was this a period or spotting between periods?" If period: keep, winsorized. If spotting: retag days, cycle merges | 15–20 day cycles are <1% of ovulatory cycles ([Bull](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244)) |
| Two starts < 10 days apart | L < 10 | Not a cycle. Ask whether it is the same period (merge) or spotting | [Bull](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244), [AWHS](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/) |
| Gap > 90 days in history | L > 90 | Invalid cycle; skipped. Earlier cycles still count but are discounted by recency. Offer "exclude everything before this gap" | Same |
| Irregular cycles / PCOS | s_ov > 6 (roughly s > 5.5), or `variable` label | Keep predicting the next period with a wide range ("between Mar 3 and Mar 30"); hide ovulation, fertile window and phases; doctor nudges per 2.11 | [PCOS guideline](https://pmc.ncbi.nlm.nih.gov/articles/PMC10505534/), [Li 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7250828) |
| Adolescent | Birth year, or "periods started less than 3 years ago" | SIGMA0 = 5.3; treat 21–45 days as normal; suppress nudges 2–3; keep the 90-day nudge | [ACOG CO 651](https://pubmed.ncbi.nlm.nih.gov/26595586/) **(secondary)**, [PCOS guideline](https://pmc.ncbi.nlm.nih.gov/articles/PMC10505534/) |
| Perimenopause | Age ≥ 45, or nudge 6 triggered | SIGMA0 = 5.3 (8.0 at 50+); wide ranges; after 12 months with no period stop predicting and offer to turn predictions off | [AWHS](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/), [STRAW+10](https://pmc.ncbi.nlm.nih.gov/articles/PMC3340903) |
| On hormonal contraception | User toggle with start/end dates | No ovulation, fertile window or phases. Bleeds can be logged and shown as history ("withdrawal bleed"); cycles during use are invalid for prediction. For a pill with a monthly break, optionally show the simple average interval of past bleeds, unlabeled as a "period prediction" | Apple disables fertile-window predictions with a contraception factor ([IFU](https://www.apple.com/legal/ifu/cycle-tracking/4-0/0308/Cycle-IFU-en_US.pdf)); pill bleeds are hormone-withdrawal bleeds, not ovulatory periods ([Sheffield health service](https://sheffield.ac.uk/health-service/more-services/information-resources/sexual-health/how-take-combined-contraceptive-pill), [patient.info](https://patient.info/features/sexual-health/is-it-safe-to-skip-your-period-on-the-pill)) **(weaker sources)** |
| Recently stopped hormonal contraception | Toggle end date within the last 3 completed cycles | Start a fresh history at the first bleed after stopping; use pre-contraception mean (if any) as MU0; multiply SIGMA0 by 1.5; suppress flags for 3 cycles; note "cycles can take several months to settle" | Cycles ran longer through the 9th cycle; only 58% of first cycles were ovulatory with an adequate luteal phase ([Gnoth 2002](https://pubmed.ncbi.nlm.nih.gov/12396560/)); ~3.5 days longer over six cycles ([Nassaralla 2011](https://pubmed.ncbi.nlm.nih.gov/21219248/)). The 1.5× and 3-cycle values are **(judgment)** |
| Pregnancy | User toggle | Stop all predictions; cycles overlapping are invalid | [Apple](https://support.apple.com/en-us/120356) |
| Postpartum / breastfeeding | User toggle | No predictions until the first period is logged; then treat as fresh history with pre-pregnancy mean as MU0 and SIGMA0 × 1.5; hide ovulation estimates for the first 3 cycles | Return of periods varies widely with breastfeeding; early bleeds are a poor fertility marker and often have deficient luteal phases ([Manila study](https://pubmed.ncbi.nlm.nih.gov/2237993/), [US study](https://pubmed.ncbi.nlm.nih.gov/8333476/)). Evidence for exact handling is thin **(judgment)** |
| Spotting before a period | Spotting tag adjacent to flow days | Not day 1. Day 1 is the first flow day. Spotting never affects predictions | [AWHS](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/), [Apple IFU](https://www.apple.com/legal/ifu/cycle-tracking/ct-ifu-3-0-en_US.pdf) **(secondary)**. Note: no standard forces this; one review says there is no scientific rationale for excluding spotting days, so let the user override by tagging the day as light flow |
| Period logged without end | Flow days stop being logged | End = last flow day; if only a start was logged, assume `periodLen` | — |
| User edits or back-fills history | Any change to flow days | `predict()` is a pure function of (history, today, settings): recompute everything, including outlier flags and prompts; keep per-cycle user answers keyed by cycle start date and drop answers whose cycle no longer exists | — |
| Period arrives early | New flow day while `on_track` | Close the cycle, recompute | — |
| Currently late | 2.10 | Status ladder; predictions roll forward, then stop | [Li 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275) |
| Forecast drift for periods 2–3 | k > 1 | Variance formula in 2.6 | — |
| History truncated by storage cap | Fewer old cycles | No effect: only the last 12 cycles and 12 months of flags are used | — |

---

## 4. Pseudocode

Dates are handled as integer day numbers (days since an epoch, computed from local calendar dates, never
from millisecond arithmetic, to avoid DST errors).

```js
const C = { MU0: 29, TAU0: 3.5, SIGMA0: 4.0, NU0: 2, WINDOW: 12, RHO: 0.85,
            MIN_L: 10, MAX_L: 90, Z80: 1.2816, LUT_SD: 2.3 };

// periods: [{ start, end }] sorted, built from flow days (2.1), spotting excluded
// answers: { [cycleStartDay]: 'excluded' | 'confirmedReal' }
// settings: { mu0?, sigma0?, factors: [{type, from, to}], age? }
function predict(periods, today, answers = {}, settings = {}) {
  const mu0 = settings.mu0 ?? C.MU0, sigma0 = settings.sigma0 ?? C.SIGMA0;
  if (activeFactor(settings.factors, today)) return { status: 'paused' };
  if (periods.length === 0) return { status: 'no_data' };

  // 1. cycles
  let cycles = [];
  for (let i = 0; i + 1 < periods.length; i++) {
    const len = periods[i + 1].start - periods[i].start, key = periods[i].start;
    cycles.push({ key, len, excluded: answers[key] === 'excluded',
                  confirmedReal: answers[key] === 'confirmedReal',
                  inFactor: overlapsFactor(settings.factors, key, key + len) });
  }
  cycles = cycles.filter(c => c.len >= C.MIN_L && c.len <= C.MAX_L && !c.excluded && !c.inFactor)
                 .slice(-C.WINDOW);

  // 2. baseline and missed-log threshold
  const raw = cycles.map(c => c.len);
  const base = raw.length >= 3
    ? { med: median(raw), medCLD: median(adjacentAbsDiffs(raw)) }
    : { med: mu0, medCLD: 3 };
  const T = base.med + base.medCLD + 15;
  const flagged = cycles.filter(c => c.len > T && !c.confirmedReal);   // prompt for these
  cycles = cycles.filter(c => !(c.len > T && !c.confirmedReal));

  // 3. winsorize, estimate
  const L = cycles.map(c => c.len), n = L.length;
  let m, vm, sig2;
  if (n === 0) { m = mu0; sig2 = sigma0 ** 2; vm = C.TAU0 ** 2; }
  else {
    const med = median(L), madn = 1.4826 * median(L.map(x => Math.abs(x - med)));
    const c = Math.max(7, 3 * madn);
    const Lc = L.map(x => Math.min(med + c, Math.max(med - c, x)));
    let W = 0, sw = 0;
    for (let k = 0; k < n; k++) { const w = C.RHO ** k; W += w; sw += w * Lc[n - 1 - k]; }
    const mw = sw / W, mean = sum(Lc) / n, S = sum(Lc.map(x => (x - mean) ** 2));
    sig2 = (C.NU0 * sigma0 ** 2 + S) / (C.NU0 + n - 1);
    const p0 = 1 / C.TAU0 ** 2, pd = W / sig2;
    m = (mu0 * p0 + mw * pd) / (p0 + pd);
    vm = 1 / (p0 + pd);
  }
  const s = Math.sqrt(sig2 + vm);

  // 4. discrete predictive distribution, optionally conditioned on x >= dmin
  function dist(dmin) {
    const xs = [], ps = []; let Z = 0;
    for (let x = C.MIN_L; x <= C.MAX_L; x++) {
      if (x < dmin) continue;
      const p = Math.exp(-((x - m) ** 2) / (2 * s * s));
      xs.push(x); ps.push(p); Z += p;
    }
    if (Z < 1e-12) return null;
    let mean = 0, cum = 0, v = 0, lo = null, hi = null;
    xs.forEach((x, i) => { ps[i] /= Z; mean += x * ps[i]; });
    xs.forEach((x, i) => {
      v += ps[i] * (x - mean) ** 2; cum += ps[i];
      if (lo === null && cum >= 0.1) lo = x;
      if (hi === null && cum >= 0.9) hi = x;
    });
    return { mean, sd: Math.sqrt(v), lo, hi };
  }

  // 5. status
  const last = periods[periods.length - 1], d = today - last.start;
  const u0 = dist(0), due = Math.round(m);
  const status = d >= 90 ? 'no_prediction' : d >= 60 ? 'long_gap' : d > T ? 'very_late'
               : d > u0.hi ? 'late' : d >= due ? 'due' : 'on_track';

  // 6. upcoming periods
  const periodLen = estimatePeriodLength(periods);      // 2.7
  const upcoming = [];
  if (['on_track', 'due', 'late'].includes(status)) {
    const cd = dist(d);
    for (let k = 1; k <= 3; k++) {
      const mk = cd.mean + (k - 1) * m;
      const sdk = Math.sqrt(cd.sd ** 2 + (k - 1) * sig2 + (k - 1) ** 2 * vm);
      upcoming.push({
        start: last.start + Math.round(mk),
        earliest: last.start + (k === 1 ? cd.lo : Math.round(mk - C.Z80 * sdk)),
        latest:   last.start + (k === 1 ? cd.hi : Math.round(mk + C.Z80 * sdk)),
        length: periodLen,
      });
    }
  }

  // 7. ovulation, fertile window
  const offset = m < 25 ? 12 : m <= 30 ? 13 : 14;
  const sOv = Math.sqrt(s * s + C.LUT_SD ** 2), u = Math.round(C.Z80 * sOv);
  const fertility = (sOv > 6 || status !== 'on_track' && status !== 'due') ? null : {
    ovulation: last.start + due - offset,
    likely:   [last.start + due - offset - 5,     last.start + due - offset],
    possible: [last.start + due - offset - 5 - u, last.start + due - offset + u],
  };

  return {
    status, lateBy: Math.max(0, d - due), cycleDay: d + 1,
    typicalCycle: Math.round(m), rangeDays: [u0.lo, u0.hi], sd: s, cyclesUsed: n,
    upcoming, periodLen, fertility,
    phase: phaseFor(today, last, periodLen, fertility, status),   // 2.9
    prompts: flagged.map(c => ({ type: 'missed_log?', cycleStart: c.key })),
    flags: healthFlags(periods, today, settings),                 // 2.11, raw data
  };
}
```

---

## 5. Test scenarios

Notation: histories are completed cycle lengths, oldest first; `d` is days since the last period start;
outputs are day offsets from the last period start (so "start 28" means last start + 28 days). Defaults
MU0 = 29, SIGMA0 = 4.0 unless stated. Expected values were produced by running a scratch implementation of
the section 4 pseudocode; assert `m` and `s` to ±0.05 and day values exactly.

| # | History | d | Expected |
|---|---|---|---|
| 1 | none (one logged period) | 0 | m 29.00, s 5.32; next starts 29 [22–36], 58 [48–68], 87 [74–100]; ovulation offset 16 (cycle day 17); likely fertile 11–16; possible 4–23 |
| 2 | [35] | 0 | m 31.60 (shrunk toward 29), s 4.79; next 32 [25–38], 63 [55–72], 95 [83–106] |
| 3 | [26, 27] | 0 | m 27.34, s 3.85; next 27 [22–32], 55 [48–62], 82 [73–91] |
| 4 | [28,29,28,27,29,28,28,30,28,27,29,28] | 10 | m 28.28, s 1.90; status on_track; next 28 [26–31], 57 [53–60], 85 [80–89]; ovulation offset 15 (cycle day 16); likely 10–15; possible 6–19 |
| 5 | [28,29,28,50,29,28,27], 50 unanswered | 0 | T = 44; 50 flagged and excluded; prompt missed_log; n 6; m 28.14, s 2.46; next 28 [25–31] |
| 6 | same, 50 confirmedReal | 0 | n 7; 50 winsorized to 35; m 28.99, s 3.34; next 29 [25–33], 58 [52–64], 87 [79–95] |
| 7 | [29,28,30,57,29,28] | 0 | T = 46; 57 flagged (likely skipped log); m 28.79, s 2.68; next 29 [25–32] |
| 8 | [29,28,30,14,29,28] | 0 | 14 kept, winsorized to 21.5; short-cycle prompt (14 ≤ 20 and < med − 7); m 27.75, s 3.68; next 28 [23–32] |
| 9 | [35,48,29,62,40,33,55,38] | 0 | T = 73, nothing flagged; m 33.97, s 10.67; next 34 [21–48], 68 [49–87], 102 [78–126]; fertility null (s_ov 10.9 > 6); nudges 2 and 3 fire; label variable |
| 10 | history of #4 | 33 | status late, lateBy 5; next start 33 [33–34] ("any day"); later 62 [59–64], 90 [86–94]; fertility null |
| 11 | history of #4 | 30 | status due (28 ≤ 30 ≤ 31), not late |
| 12 | history of #4 | 47 | status very_late (47 > T = 44); no upcoming dates; missed-log prompt |
| 13 | history of #4 | 65 | status long_gap; no upcoming dates |
| 14 | history of #4 | 92 | status no_prediction; nudge 1 |
| 15 | [32,32,31,32,31,30,28,28,27,28,27,27] (drifting shorter) | 0 | m 28.48 (plain mean would be 29.4), s 2.69; next 28 [25–32] |
| 16 | [23,24,22,23,24,23] | 0 | m 23.70, s 2.46; next 24 [21–27]; offset rule 12 → ovulation offset 12 (cycle day 13); likely 7–12 |
| 17 | [34,35,33,36,34,35] | 0 | m 34.04, s 2.55; next 34 [31–37]; offset rule 14 → ovulation offset 20 (cycle day 21); likely 15–20 |
| 18 | none, user states typical 32 (mu0 = 32) | 0 | next 32 [25–39] |
| 19 | [28] | 28 | m 28.57 → due 29, status on_track; conditional next start 32 [28–36] |
| 20 | [26,31,24,38,27,22], age 47 (sigma0 = 5.4) | 0 | m 28.18, s 6.06; next 28 [20–36]; fertility null; label variable; range 16 → no nudge 3 (needs ≥ 17) |

Additional non-numeric tests: (a) a spotting-only day 2 days before flow does not move the period start;
(b) flow, one empty day, flow is one period; flow, two empty days, flow is two starts < 10 days apart →
merge + prompt; (c) deleting a period merges two cycles and recomputes flags; (d) contraception toggle
active → status `paused`, and cycles inside the interval are ignored after it ends; (e) period lengths
[4, 5, 4] → periodLen = round((9 + 13) / 5) = 4; no periods completed → 5; (f) predictions are identical
when the same history is entered in a different order (pure function).

---

## 6. Honest limits and recommended wording

What calendar-only prediction cannot do:

- **It cannot detect ovulation.** It can only say when ovulation is typical for a cycle of the predicted
  length. Single-day accuracy is around 20% ([Johnson 2018](https://www.tandfonline.com/doi/10.1080/03007995.2018.1475348));
  some normal-length cycles have no ovulation ([Henry 2024](https://academic.oup.com/humrep/article/39/11/2565/7775370)).
- **It cannot be used for contraception.** Even a trialed calendar method needs a 12-day abstinence
  window and regular 26–32 day cycles ([CDC](https://www.cdc.gov/contraception/hcp/usspr/standard-days-method.html)).
  Apple and Flo both carry explicit warnings ([Apple IFU](https://www.apple.com/legal/ifu/cycle-tracking/4-0/0308/Cycle-IFU-en_US.pdf),
  [Flo](https://flo.health/flo-accuracy)).
- **It cannot beat natural variation.** Expect the next period within about ±3 days for a regular user
  and ±1–2 weeks for an irregular one; occasional large misses happen to everyone
  ([Li 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275)).
- **It cannot tell a missed log from a long cycle, or a late period from pregnancy.** It has to ask.
- **Its ranges are approximately 80% ranges, uncalibrated on real data.** We have no dataset to validate
  against. After 6+ months of the user's own data, the app can self-check: count how often the actual
  start fell inside the predicted range and widen SIGMA0 if coverage is well under 80%.

Recommended wording:

- Next period: "Next period likely **Tue, Mar 10** (between Mar 8 and Mar 13)." New users: add "Based on
  typical cycles. This gets more personal as you log."
- Further out: "Estimate. Later dates are less certain."
- Fertile window: "**Estimated** fertile days Mar 20–25. From dates alone this can be off by several days
  (possible range Mar 16–29)."
- Standing disclaimer where fertility is shown: "Estimates only. Do not use this app to prevent
  pregnancy. Ovulation can't be confirmed from period dates."
- Phase: "Probably luteal phase (estimated)."
- Due: "Your period could start any day now."
- Late: "Your period is 5 days later than predicted. Cycles vary; stress, illness and travel can all
  delay a period. If pregnancy is possible, a home test is reliable from the first day of a missed period."
- Irregular: "Your cycles vary more than average, so we show a wider range and don't estimate ovulation."
- Nudge: "You've gone 90 days without a logged period. If that isn't expected (for example pregnancy,
  birth control or menopause), it's worth mentioning to a doctor. This app can't diagnose anything."

---

## 7. Optional extra inputs, ranked

| Rank | Input | User effort | Benefit | v1? |
|---|---|---|---|---|
| 1 | "Exclude this cycle" and answer to "missed a log?" prompt | One tap, only when prompted | High. Missed logs are the largest error source (42% of users have one, [Li 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7250828)); Clue offers the same control | **Yes** |
| 2 | Cycle factors: hormonal contraception, pregnant, postpartum/breastfeeding (with dates) | One-time toggle | High. Prevents invalid predictions and false alarms; Apple does this ([support](https://support.apple.com/en-us/120356)) | **Yes** |
| 3 | Birth year | One-time | Medium. Sets SIGMA0, MU0 and which thresholds apply ([AWHS](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/)) | **Yes** (optional field) |
| 4 | Typical cycle length at onboarding | One-time | Low–medium, only until ~3 cycles exist; self-reports skew to 28 ([Soumpasis](https://pmc.ncbi.nlm.nih.gov/articles/PMC7164578)) | **Yes** (optional, prior only) |
| 5 | Positive LH (ovulation) test | Test strips daily for ~5–10 days per cycle, plus cost | High for ovulation and fertile window, none for period date beyond a few days' notice; used by Apple and Clue ([Su 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5689497/)) | Later (v1.1): one extra tag, rule in 2.8 |
| 6 | Basal body temperature | Every morning before getting up; needs a 0.01° thermometer | Confirms ovulation only after the fact; lets the app learn a personal luteal length; needs a detection algorithm | No |
| 7 | Cervical mucus | Daily observation, needs training | Similar to BBT with more subjectivity | No |
| 8 | Symptoms and moods as predictors | Already logged | No validated benefit without training data (1.5) | No for prediction; yes for descriptive "you usually log X before your period" |

---

## 8. Where sources disagree or evidence is weak

- **Within-person SD:** 2.3–2.9 ([Bull](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244)) versus 3.8–5.4
  ([AWHS](https://pmc.ncbi.nlm.nih.gov/articles/PMC10226714/)). SIGMA0 = 4.0 is a compromise; it only
  matters for the first ~6 cycles.
- **Luteal phase length:** 12.4 (BBT, Bull), 12.8 (LH, Soumpasis), 11.7 (mucus,
  [Najmabadi](https://pubmed.ncbi.nlm.nih.gov/32104920/)), ~11 (quantitative BBT, Henry). The method of
  dating ovulation shifts the answer by 1–2 days, which is another reason not to present one day as fact.
- **What "irregular" means:** FIGO's 7–9 day spread (75th percentile) flags a quarter of women; Apple
  uses 17 days; the PCOS guideline uses cycle length limits. This report uses FIGO for a neutral label and
  the stricter rules for doctor nudges.
- **Recency weighting:** supported in direction (random-walk models fit better) but the rate is not
  established, and at day 0 mean, median and neural nets are within 0.1 day RMSE of each other.
- **Lag-one autocorrelation** (long cycle followed by short): reported as negative on average in one
  study and mixed in sign in another ([Oliveira 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8379295)).
  Not used.
- **Post-pill and postpartum handling:** direction is sourced; the specific multipliers and cycle counts
  are judgment.
- **Vendor and conflict-of-interest sources:** Bull (Natural Cycles funded), Soumpasis and Johnson
  (ovulation-test maker), Flo/InData Labs (marketing). Their descriptive statistics agree with independent
  cohorts (AWHS, Fehring, Henry, Wilcox); their product claims were not relied on.
- **Not verified from primary text:** ACOG CO 651 thresholds, Creinin 2004 percentages, Apple's HealthKit
  deviation wording, Clue's support article, the Li dissertation's symptom results.
