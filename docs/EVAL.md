# Evaluation and acceptance

## Reproduce

Run `npm test`, `npm run eval` and `npm run build`. Install Chromium with `npx playwright install chromium` or set `RUKO_CHROME` to an existing Chrome executable. Then run `npm run test:browser`. For a deployed site, set `RUKO_TEST_URL` to its HTTPS URL.

## Script evaluation

The original corpus contains 40 authored descriptions in Hindi, Roman Hinglish and English. Labels cover 25 scams and 15 benign calls. The original development split contains 17 scam and 11 benign cases. Eight scams and four benign cases formed the original holdout. IDs and labels are in `eval/scripts.json`.

The evaluation scores the **first transcript** before clarification. Medium and high concern count as positive predictions. No examples are removed. The two original holdout errors informed the parcel change, so those 12 examples now serve as regression checks. Eighteen additional delivery descriptions and their labels were frozen in commit `e490aee` before the updated rules were implemented. These scripts were written for the project.

| Split | True positive | False positive | False negative | True negative | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Development, 28 | 17 | 0 | 0 | 11 | 1.000 | 1.000 | 1.000 |
| Original holdout, now regression, 12 | 8 | 0 | 0 | 4 | 1.000 | 1.000 | 1.000 |
| Frozen delivery check, 18 | 7 | 0 | 2 | 9 | 1.000 | 0.778 | 0.875 |

Precision = TP/(TP+FP). Recall = TP/(TP+FN). F1 is their harmonic mean. These are the results printed by `npm run eval`.

**Two misses on the frozen delivery set.** P07 described a stuck shipment and a small handling payment through a QR code. The first transcript received LOW. P15 used the Hindi idiom “जेब गरम करूँ” for an informal payment to obtain a box. This also received LOW. There were zero false positives on the nine ordinary deliveries.

**Historical comparison.** On the original 12-script holdout, the previous release recorded 7 TP, 1 FP, 1 FN and 3 TN. The revised engine recognises the previously missed release-fee request in R35 and gives the ordinary courier in R37 low concern. Scores on these reviewed cases are regression evidence. None of these datasets measures real-world call accuracy, speech-recognition accuracy, financial loss prevented or usability across older adults.

## Browser acceptance

| # | Input or condition | Observed outcome | Status |
| --- | --- | --- | --- |
| 1 | Hindi CBI, warrant, isolation and money request | HIGH, DIGITAL_ARREST, zero questions | Pass |
| 2 | Bank caller requesting OTP | HIGH by credential override, zero questions | Pass |
| 3 | New number, son in accident, payment and secrecy | HIGH, FAMILY_EMERGENCY, zero questions | Pass |
| 4 | Overdue electricity bill | MEDIUM after three unknown answers | Pass |
| 5 | An OTP arrived for the user’s own transaction | LOW after three unknown answers, with cautious wording | Pass |
| 6 | “पैसे चले गए” | Five-field read-out, ₹50,000 converted, optional ID left unknown, helpline and portal available | Pass |
| 7 | Two no-speech events and blocked microphone | Keyboard fallback after two silences, permission-specific message after manual denial | Pass with simulated browser events |
| 8 | Six equivalent Roman inputs via the keyboard | Same five risk verdicts and the same loss-reporting branch | Pass |
| 9 | Previously loaded app, browser network disabled, hard navigation reload | Offline banner and local HIGH verdict | Pass with browser offline emulation |
| 10 | Six sample buttons | Each enters real triage or preparation, with sample origin labelled | Pass |

The browser suite also covers English UI and speech locale, the prepayment amount boost, read-back confirmation, a distinct family send confirmation, a number-specific encoded WhatsApp link, keeping an OTP value out of storage, and no overlapping mock speech and recognition. The suite intercepts the final external WhatsApp navigation. No message is sent by these tests.

## Family directory and spoken-reason checks

Chrome automation migrates an existing contact, edits it, adds another member, rejects a duplicate number and reloads the directory offline. It chooses the second person by voice, changes their number in another tab before approval and verifies that no WhatsApp link opens until the new destination is reviewed. It also covers stale edits, removal cancellation, confirmed removal and historical recipient names. Spoken OTP reasons are unit tested; the browser suite verifies the spoken parcel-fee explanation and the single-question ordinary delivery path.

The choice-input regression suite delivers simulated spoken answers to the recognition adapter for read-back, triage, family consent and decline. It also covers the next choice after a typed story, samples with microphone permission, and recovery from a microphone fault while the options stay visible. These are browser automation checks. The physical-device observation below covers the initial spoken verdict.

## Dictation and report checks

The external-dictation checks use Chrome at a phone-sized viewport. They insert text in the focused field, verify that the built-in mic and speaker stay idle, continue through family consent, and switch back to browser voice. Reporting checks cover a Hindi template, a bilingual note, leading zeroes, an uncertain amount, explicit correction and cancellation, the exact text passed to the clipboard and speaker, clipboard denial, offline editing, and clearing the note on reload. Speech events and clipboard responses are simulated. An installed Wispr Flow client has not been tested on a physical phone.

## Physical Android check

On 30 November 2026, the user opened the deployed app in Android Chrome, spoke the requested Hindi bank-OTP description and confirmed hearing the reply aloud. They reported:

> रुकिए, यह OTP या केवाईसी की ठगी जैसा लग रहा है। पैसे या OTP बिल्कुल मत दीजिए। फ़ोन काट दीजिए।
>
> क्या मैं आपके परिवार को बता दूँ?

This is one user-reported physical-device check. Phone model, Chrome version and installed Hindi voice were not collected. WhatsApp delivery, a 1930 call, a physical airplane-mode test, TalkBack and a multi-device elder usability study remain unverified.
