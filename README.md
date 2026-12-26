# درس القصور الذاتي — Newton chat prototype

Interactive Egyptian-Arabic physics lesson (inertia / Newton's first law) told as a chat, with Three.js simulations. Single file: `index.html`.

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
