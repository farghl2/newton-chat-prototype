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
