# Interactive lessons — Grade 11 (Egyptian Baccalaureate)

Duolingo-style interactive lessons in Egyptian Arabic, built on the Ministry textbooks.

- **`index.html`** — the subjects home page: streak, points, lessons finished, "continue where you stopped", and one card per subject. It only reads each lesson's saved progress (localStorage); lessons write `last-lesson` and `activity-days` when opened.
- **Physics** — `lesson-1-1/` … `lesson-1-12/`, `lesson-2-1/` … `lesson-2-3/` (one shared map grouped by chapter). How to build a lesson: [LESSON-BUILD-WORKFLOW.md](LESSON-BUILD-WORKFLOW.md), UX rules: [LESSON-UX-PLAYBOOK.md](LESSON-UX-PLAYBOOK.md).
- **English** — `eng-1-1/`, `eng-1-2/` (word → phrase → sentence → passage, recorded audio in each lesson's `audio/`, regenerate with `tools/gen-english-audio.mjs`).
- **`inertia/`** — the first prototype (inertia / Newton's first law as a chat); its voice-over is in `audio/`.

## First prototype: درس القصور الذاتي

Interactive Egyptian-Arabic physics lesson (inertia / Newton's first law) told as a chat, with Three.js simulations. Single file: `inertia/index.html`.

## Voice-over

Every message from يوسف and نوري is read aloud in Egyptian Arabic. The recordings are
pre-generated mp3 files in `audio/` (Microsoft's `ar-EG-SalmaNeural` voice, via the
unofficial free Edge "Read aloud" service). Any message without a recording falls
back to the device's own Arabic voice.

After changing any lesson text, regenerate the recordings:

```bash
npm install msedge-tts
node tools/gen-voice.mjs
```

The script only generates new or changed messages and deletes recordings that are no longer used.

## Lesson 1-1 — متجهات السرعة والسرعة النسبية

`lesson-1-1/` is the first lesson of the grade-11 physics book as a one-screen-at-a-time
chat (Duolingo-style): left/right chat, game sounds on interactions (no voice), 3D scenes
for the Nile crossing, rain on a bus window and a crosswind landing (2D fallback), and
2D for vector dragging, components and the pen-and-paper activity.

### Credits
- 3D object icons in `lesson-1-1/assets/3d/` are from [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT License, © Microsoft Corporation).
- Line UI icons are drawn inline in the Lucide style (MIT).

## Lesson 1-2 — حركة المقذوفات الأفقية

`lesson-1-2/` is the second book lesson, built on the same engine and playbook: coins off a table
(predict + strobe replay), a relief-plane drop challenge, and a ball off a cliff with a time slider
for the velocity components, plus worked examples, problem breakdown, drawing, paper problems,
a ministry-style exam level and a printable before/after test (`lesson-1-2/paper-test.html`).
