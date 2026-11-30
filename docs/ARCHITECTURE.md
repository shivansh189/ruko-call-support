# Architecture

Ruko is a React, Vite and TypeScript PWA. Its production server delivers static files. The engine takes text as input and performs dictionary matching and scoring on the device. There is no LLM or extraction API in this build.

```mermaid
flowchart TD
    H[Home] --> G[Speak greeting]
    G --> L[Listen after speech ends]
    L --> N[Normalise transcript]
    K[Keyboard or scripted sample] --> N
    N -->|Money already sent| M[Five reporting prompts]
    M --> C[Read-out card and tel 1930]
    N -->|Call or prepayment| E[Extract signals and compute score]
    E -->|Uncertain and questions available| Q[Ask one question]
    Q --> E
    E -->|High or questioning complete| V[Explain verdict]
    V --> O[Offer family message]
    O -->|One saved member| F[Read recipient and last four digits]
    O -->|Several members| P[Choose by name, relationship, number or tap]
    P --> F
    F -->|Explicit approval| W[Save paraphrased draft and open wa.me]
    W --> T[Person taps Send in WhatsApp]
    O -->|Declined| D[Finish]
```

## Where to read the implementation

| Component | Files | Responsibility |
| --- | --- | --- |
| Text and amounts | `src/engine/normalise.ts`, `amounts.ts` | Unicode cleanup, Devanagari digits, longest phrase first, Indian units, currency context, exact vs uncertain report amounts. |
| Evidence and decision | `src/engine/signals.ts`, `score.ts`, `config.ts` | Whole-token cue matching, one weight per signal, overrides, pattern ordering, prepayment adjustment, unanswered questions. |
| Conversation | `src/flow/machine.ts` | Pure state transitions, confidence checks, explicit consent, maximum question count and five loss fields. |
| Voice | `src/voice/recognition.ts`, `speech.ts`, `useVoice.ts` | Prefixed/unprefixed browser input, output matching by locale, sequential turns, callback cancellation and recovery. |
| Presentation | `src/ui/`, `src/i18n/` | Hindi and English strings, large controls, live speech text, focus handling, explainability panel and a five-field card. |
| Family and storage | `src/family/directory.ts`, `recipient.ts`, `storage.ts` | Transactional member edits, voice selection, migration, destination validation and local approved drafts. |
| Offline installation | `scripts/offline.mjs`, `public/manifest.webmanifest` | Content hashes version the app shell. The cache contains static files only. |
| Evaluation | `eval/`, `tests/`, `scripts/browser-test.mjs` | Synthetic labelled scripts, unit tests and interaction tests against a production build. |

## Decision details

Add the weights of the distinct matched signals and clamp to 0–100. A score below 30 gives low concern, 30–59 gives medium, and 60 or above gives high. Credential disclosure cues, authority plus a money request, isolation plus a threat, and a family emergency plus a money request override the level to high. A prepayment amount can raise the level independently. The panel shows the base score and why the level changed. Neither value estimates a probability.

The brief supplied a utility weight of 25 and also required a bill-only call to reach medium. The implementation uses 30 for the utility cue. Its OTP acceptance cases distinguish a received code for a self-initiated transaction from a request to share a code. The engine has a narrow exception for an explicit own-transaction receipt. A request to disclose credentials still triggers high concern.

Follow-ups ask about an authority claim, a money request or secrecy, up to three questions. A delivery mention without another risk signal contributes zero points and prompts one question about an extra fee. A reported release-fee demand adds payment and parcel evidence. Known threats and credential requests still apply. A confirmed signal records the actual answer and question. Spoken free-form details use the same extractor. A high result skips further questions. The verdict and family summary draw their explanations from the matched signals.

When patterns overlap, a multi-signal digital-arrest pattern and a supported family emergency take precedence over general labels. Other overlaps use the order in `score.ts`. The engine has a finite vocabulary and limited understanding of negation or context.

## Turn taking and permissions

Confidence below 0.60 triggers a retry. An exact displayed choice with a zero-confidence final transcript gets a read-back, because some mobile recognizers supply zero. From 0.60 through 0.85, the app also reads the detail back. Two misses reveal keyboard input. A keyboard answer applies to the current turn, and the microphone can reopen for the next question. The listening indicator follows the recognizer’s start event. On a choice screen, a microphone failure leaves the options visible alongside a manual mic control. In a sample, existing microphone permission enables spoken answers automatically. Otherwise the person can tap a choice or enable speech with a tap.

The browser speaker defaults to rate 0.9 and switches to 0.75 on request. A future provider can implement the `Speaker` interface and register its name with `selectSpeaker`; `VITE_SPEAKER_ADAPTER` selects among registered adapters. Only the browser adapter ships.

## External dictation and the 1930 statement

A person who starts **Type or dictate** selects a session-wide input mode. Ruko focuses a native text box and waits for submission. It advances the same triage and consent states without starting recognition or playing prompts. Switching to Ruko voice restores spoken turns. The regular voice flow also retains its one-answer keyboard fallback.

The single-statement editor holds drafts in component state. `src/flow/report.ts` recognises an explicit Hindi or English field heading at the start of a line. Other lines remain in the narrative. Conflicting values remain available in the note for correction. Review uses ordinary text fields so leading zeroes, mixed-script values, ranges and case survive. Saving commits all five reviewed fields and the note together. Cancelling returns to the previous guided question or completed card.

The clipboard and read-aloud actions share `reportText`. Clipboard denial exposes a selected text box for manual copying. Going home or reloading clears the in-app statement. A copy the person placed on their device clipboard is managed by that device. Ruko contains no Wispr or Whisper audio SDK.

## Storage and consent

The reducer has no network, clock or storage side effects. The UI creates a draft after the offer is accepted and opens a number-specific WhatsApp link only after separate confirmation. If browser popup handling prevents the new tab, the same approved draft is available from a visible link. The local record means “approved draft.” It contains a timestamp, concern level, pattern and a fixed-language paraphrase. A sample-origin draft is labelled. No audio or raw session history enters this log.

The member directory uses IndexedDB database `ruko.family`, store `members`, with stable IDs and a unique index on canonical mobile numbers. A valid legacy `ruko.contact.v1` is retired after its migration commits. Edit and delete transactions compare the original record against the current one to detect stale forms. A voice selection resolves against the list the elder heard. Confirmation checks the latest directory before opening the approved destination. A changed or removed record triggers a fresh selection or confirmation. Draft history under `ruko.alerts.v1` retains its recorded recipient name even if the contact is later edited or removed. Old history entries remain readable.

Home and reload end the in-memory conversation. The service worker caches same-origin application assets, including the bundled fonts. Speech providers, WhatsApp, the dialler and the government portal operate outside the app.
