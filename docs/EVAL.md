# Evaluation and acceptance

## Reproduce

Run `npm test`, `npm run eval` and `npm run build`. Install Chromium with `npx playwright install chromium` or set `RUKO_CHROME` to an existing Chrome executable. Then run `npm run test:browser`. For a deployed site, set `RUKO_TEST_URL` to its HTTPS URL.

## Script evaluation

The corpus contains 40 authored descriptions in Hindi, Roman Hinglish and English. Labels cover 25 scams and 15 benign calls. The fixed development split contains 17 scam and 11 benign cases. The held-out split contains eight scam and four benign cases. IDs and labels are in `eval/scripts.json`.

The evaluation scores the **first transcript** before clarification. A medium or high concern level is a positive prediction. No samples are removed and no random split is generated at runtime. The initial weights followed the build brief, with its utility/OTP contradictions resolved against the specified acceptance cases. The held-out results were not used to tune the cues or thresholds. The inputs and labels were authored for this project. A held-out script is not an independently collected phone call.

| Split | True positive | False positive | False negative | True negative | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Development, 28 | 17 | 0 | 0 | 11 | 1.000 | 1.000 | 1.000 |
| Held out, 12 | 7 | 1 | 1 | 3 | 0.875 | 0.875 | 0.875 |

Precision = TP/(TP+FP). Recall = TP/(TP+FN). F1 is their harmonic mean. These are the results printed by `npm run eval`.

**Every held-out false negative:** R35, “पैकेट छुड़ाने के लिए शुल्क चुकाने को कहा।” The caller asked for a fee to release a package. The phrasing did not match a listed parcel or payment cue and received LOW.

**Every held-out false positive:** R37, “The courier rang the bell about my parcel and asked where to leave it.” The word “parcel” triggered the parcel signal and MEDIUM even though the delivery was ordinary.

These figures measure written-script classification on twelve examples. They do not establish field accuracy, speech-recognition accuracy, financial loss prevented or usability across older adults.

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

## Physical Android check

The choice-input regression suite delivers simulated spoken answers to the recognition adapter for read-back, triage, family consent and decline. It also covers the next choice after a typed story, samples with microphone permission, and recovery from a microphone fault while the options stay visible. These are browser automation checks. The physical-device observation below covers the initial spoken verdict.

On 30 November 2026, the user opened the deployed app in Android Chrome, spoke the requested Hindi bank-OTP description and confirmed hearing the reply aloud. They reported:

> रुकिए, यह OTP या केवाईसी की ठगी जैसा लग रहा है। पैसे या OTP बिल्कुल मत दीजिए। फ़ोन काट दीजिए।
>
> क्या मैं आपके परिवार को बता दूँ?

This is one user-reported physical-device check. Phone model, Chrome version and installed Hindi voice were not collected. WhatsApp delivery, a 1930 call, a physical airplane-mode test, TalkBack and a multi-device elder usability study remain unverified.
