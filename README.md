# Ruko · रुको

Ruko helps an older adult describe a suspicious call in Hindi, Hinglish or English. It explains which scam cues it heard, helps prepare a family message and can make a short statement to read to India’s financial cyber-fraud helpline.

[Open Ruko](https://ruko-call-support.vercel.app) · [Family setup](https://ruko-call-support.vercel.app/family)

## Try it in 60 seconds

1. Open Ruko directly in Chrome. Tap **बोलिए**, allow the microphone, and wait for the greeting to finish. Say **“बैंक से फ़ोन आया, ओटीपी माँग रहे हैं।”** Ruko should give the high-concern OTP response immediately and offer to tell family.
2. To try it silently, expand **नमूना कॉल आज़माएँ** and choose **पुलिस की धमकी**. Open **ऐसा क्यों?** to see the matched cues, weights, override and question count. The six sample transcripts are **mocked**. They go through the same engine as speech.
3. From Home choose **पैसे चले गए** to prepare a 1930 statement. To explore without sharing personal details, choose the sample with the same name and tap through its five example answers. **पता नहीं** is valid for every field.

## Why a voice-first flow

When a caller claims to be an official and demands payment, an older adult may need a short answer before they have time to type or explain everything to family. Ruko asks about the caller after the interaction. A reported loss has its own entry point so someone can reach the helpline without completing a risk assessment. The Indian Cyber Crime Coordination Centre identifies 1930 and the national portal as reporting channels for financial cyber fraud. [I4C reporting guidance](https://i4c.mha.gov.in/ncrp.aspx)

## What works

- **Call assessment.** A local dictionary, 14 weighted signals and two mitigating signals generate a score, a concern level and a pattern. Four combinations of evidence can trigger an immediate high-concern response. An unclear description gets at most three follow-up questions.
- **Before paying.** Describe the recipient, reason and amount. A recognised amount of ₹50,000 or more raises the concern level by one step, up to high.
- **Family.** A guardian enters one contact on this browser. The elder accepts the offer and separately confirms the draft. WhatsApp opens with a prefilled message. The person taps Send there. A confirmed draft stays in the browser’s family log even if WhatsApp is closed before sending.
- **After a loss.** Ruko collects amount, time, payment method, recipient and optional transaction ID. The card and spoken read-out help the person call 1930 or visit the official portal. Filing and follow-up happen through those channels.
- **Voice and fallback.** Hindi is the default. English switches both the interface and speech locale. Browser synthesis finishes before recognition begins. Silence triggers a retry. Two unclear attempts reveal a keyboard/dictation field. An audio-controls menu supports repeat, slower speech, pause and restart. Spoken commands work during a listening turn.
- **Offline.** Once the production app has loaded online and installed its service worker, the app shell, fonts, rule engine, samples and keyboard flow work offline. Browser recognition needs connectivity. Opening WhatsApp and the reporting portal requires their respective services.

When a choice appears, wait for the listening indicator and say your answer, or tap a button. On the family question, “हाँ”, “yes”, “नहीं” and “no” all work in Hindi mode. Opening the family draft requires the separate “हाँ, भेजो” confirmation. If the browser needs a gesture to reopen the microphone, tap **बोलकर जवाब दें**.

## Privacy and real-world limits

Ruko uses no accounts, analytics, audio recorder or transcript API. Live answers and the reporting card are held in session memory and clear on Home or reload. A guardian contact and an explicitly approved message are the two kinds of information the app writes to local storage. A family message uses a short paraphrase of a detected cue. Free-form details, transaction IDs and OTP values are excluded from it. Shared-browser users can see the saved contact and messages.

The browser or operating system may process speech through its own service. WhatsApp receives the approved message and destination when opened. Vercel serves the app and may maintain ordinary hosting logs. Installed voices, microphone permissions and browser support vary. The samples simulate input. Automated tests also simulate speech-provider events and intercept the WhatsApp handoff.

A low-concern result still advises caution. Ruko cannot verify who called, listen to another call, block a number, recover funds or confirm WhatsApp delivery. The public statistics in the original brief have been omitted pending source verification.

## Run locally

Use Node.js 24 LTS or newer and npm. No keys are required.

```sh
npm ci
npm run dev
npm test
npm run eval
npm run build
npm run preview
```

For the production-browser checks, first build, then run `npx playwright install chromium` and `npm run test:browser`. The runner starts a local server on a temporary port. Set `RUKO_CHROME` to an installed Chrome executable to use that browser. Set `RUKO_TEST_URL` to run against a deployment. The harness uses synthetic contact data and intercepts the WhatsApp handoff inside its own temporary browser context.

## Deploy

On Vercel, import the repository as a Vite project. Build with `npm run build` and serve `dist/`. The build creates the versioned offline worker. The included Vercel configuration serves the guardian page at `/family`. With the authenticated Vercel CLI, run `vercel --prod` from the project directory. On Netlify, use the same build command and publish directory. The Netlify rewrite is included. Production microphone use requires HTTPS. Desktop localhost also works.

## Evidence

All ten specified acceptance cases passed in Chrome automation. The builder also received a user-confirmed physical Android Chrome test for the Hindi bank-OTP example. The user spoke the description and heard the correct Hindi response aloud. On the 12-script held-out evaluation, precision, recall and F1 were each 0.875. One release-fee scam was missed and one ordinary parcel delivery was flagged.

[Architecture](docs/ARCHITECTURE.md) · [Evaluation and acceptance](docs/EVAL.md) · [90-second demo](docs/DEMO_SCRIPT.md) · [Claims ledger](docs/CLAIMS.md)
