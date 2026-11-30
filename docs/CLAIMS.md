# Claims ledger

| Wording suitable for a README, deck or video | Where to check | Status and scope |
| --- | --- | --- |
| A person can describe a suspicious call after it happens. | Home, `src/voice/recognition.ts`, Android check in EVAL.md | Real browser speech input. Compatible browser, permission and network required. |
| Hindi and English are switchable. Common Roman Hinglish phrases can be recognised by the rules. | Language control, `src/i18n/`, normaliser and acceptance 8 | Real UI/local rules. One physical Hindi spoken test. No general accent or language-coverage benchmark. |
| Ruko speaks first and then listens. | `src/voice/useVoice.ts`, browser-test overlap assertion | Real implementation. Turn-order automation uses mocked voice events. |
| The engine exposes matched cues, weights and overrides and asks at most three triage questions. | Why panel, `score.ts`, `machine.ts`, acceptance 1–5 | Real deterministic scoring. A score is an internal rule total, not a likelihood percentage. |
| A prepayment amount of at least ₹50,000 can raise concern one level. | `config.ts`, `amounts.ts`, `score.ts`, engine and browser tests | Real rule for recognised amounts. No bank balance, account verification or payment execution. |
| Ruko prepares a WhatsApp draft after two confirmations. | `src/family/storage.ts`, FAMILY_OFFER and FAMILY_CONFIRM, browser test | Real wa.me link. Test intercepts the handoff. User taps Send. No delivery receipt, API push, family monitoring or automatic notification. |
| A confirmed family draft can be reviewed on the same browser. | Family messages tab and local storage code | Real local record of consent. The recipient may never have received it. |
| Ruko prepares a five-field statement and opens the dialler for 1930. | Golden-hour card, `href="tel:1930"`, acceptance 6 | Real preparation and link. No call made in testing, complaint filed, fund freeze or guaranteed recovery. |
| India’s financial cyber-fraud reporting channels include 1930 and the national portal. | [I4C reporting guidance](https://i4c.mha.gov.in/ncrp.aspx) | Official source. Ruko is an independent app with no official integration or endorsement. |
| Ruko stores no audio or raw session transcript. The guardian and approved draft stay in browser storage. | `src/voice/`, `src/family/`, App/Home reset and browser test | App-level data handling. The browser speech service may process audio remotely, WhatsApp receives an opened draft, and hosting can create access logs. |
| Offline call checks work after a successful first online load. | Generated service worker and acceptance 9 | Real cached app tested with a browser network cutoff. No claim of offline recognition, first-ever offline access, carrier service or a physical airplane-mode test. |
| Six scripted sample inputs are available without a mic. | Sample-call section, bilingual fixtures, browser suite | **Mocked input.** The same real rules and state transitions process each sample. |
| A spoken Hindi OTP scenario worked in Android Chrome. | User-reported device check in EVAL.md | Real single-device check. Further Android models, TalkBack and outcomes for other users are unverified. |
| Seven of nine delivery scams were flagged, and all nine ordinary deliveries received low concern in a frozen set of 18 descriptions. | `npm run eval`, `eval/parcel-check.json` and both misses in EVAL.md | Measured on synthetic written descriptions. The earlier 12-script holdout is now a regression set. |
| Family members can be viewed, edited, removed and chosen by voice. | Family directory, recipient resolver and browser suite | Device-local contacts. Conflicting edits and changed numbers are checked before use. Browser voice events and the external WhatsApp handoff are simulated in automation. |
| Ruko speaks a reason for a warning and asks about extra fees on neutral delivery calls. | `src/ui/lines.ts`, parcel signal rules and browser suite | Deterministic explanations. Unknown wording can still produce a low-concern result. |
| The deployed app and local engine require no model API key. | Production URL, package scripts and `src/engine/` | Real. No live call interception, recording, blocking, LLM risk verdict, bank integration or human review service. |
| A 90-second demonstration can be recorded using the script. | DEMO_SCRIPT.md | Script delivered. No video or user study has been produced. |

The proposed national loss figures, city totals and senior-citizen trends were omitted. The synthetic evaluations do not establish those figures, the number of people protected, losses avoided or time-to-freeze outcomes.
