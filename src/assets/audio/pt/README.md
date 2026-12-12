# Brazilian Portuguese prayer recordings

These are locally generated synthetic readings of Selaora's Portuguese scripts in `content/application/pt.json`. Only the MP3s and timing data ship with the app. The model and Python tools are build inputs.

The recordings use the [Kokoro 82M v1.0 model](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), voice `pf_dora`, with [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) 0.6.1 and the Brazilian Portuguese phonemizer (`pt-br`).

## Updating a reading

1. Check that the bundled PT overlay matches the content pack. Synthesize each paragraph separately at 24 kHz mono. Use speed 0.77 for sleep or 0.83 for other prayers, a 0.38 s sentence pause and a 0.17 s clause pause.
2. Start each cue with 0.21 s of silence. Leave 1.6 s between sleep paragraphs or 1.1 s for other categories, and 0.55 s at the end. Record the cumulative start of each cue and the total duration in milliseconds.
3. Normalize and encode with FFmpeg using `-af loudnorm=I=-18:LRA=8:TP=-2 -ar 24000 -ac 1 -b:a 80k -map_metadata -1`.
4. Update the matching entry in `manifest.json`. Use SHA-256 of the UTF-8 paragraphs joined with LF (no final newline) and SHA-256 of the MP3 bytes. New IDs also need a literal Metro require in `../../prayerAudio.ts`.
5. Run the prayer audio tests, listen through the result and check each cue on a native build. Use `.maestro/audio-pt.yaml` on a dedicated pt-BR test device. The flow clears test app data.

## Extended night readings

The three `-night.mp3` variants follow `night.json`. Each retains the existing prayer ID for access and completion and uses a separate playback position. Each three-minute recording includes 17 paragraphs with a gentle synthesized background, a two-second lead-in, and a fade during the last seven seconds. The underlying readings use the same Brazilian voice. The MP3s are mono at 24 kHz, normalized to -19 LUFS with a -2 dB true peak target.

On a native build, confirm the lock screen shows the title, allows pausing, seeking and resuming, and disappears on close. With the 5-minute timer selected, the 3-minute prayer should play again and stop about two minutes into the repeat. Verify once with the screen locked and once while switching apps. Playback must never count as pressing Amen. Disable the timer midway to confirm the current reading finishes just once.
