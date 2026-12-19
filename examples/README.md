# Examples

These example scores are intended to exercise the current parser, renderer,
player, and exporters. Every example should parse without warnings; the test
suite enforces that so examples remain clean fixtures rather than collections of
known-bad input.

Try them with:

```sh
pnpm run cli -- validate examples/scale.jpu
pnpm run cli -- export-svg examples/twinkle.jpu -o twinkle.svg
pnpm run cli -- export-midi examples/twinkle.jpu -o twinkle.mid
pnpm run cli -- export-wav examples/twinkle.jpu -o twinkle.wav
pnpm run cli -- export-mp3 examples/twinkle.jpu -o twinkle.mp3
```

## Files

The browser groups scores into Basics, Classic melodies, Song collection,
Transcriptions and Works by Codex. Search by title, subtitle, credit, filename,
key, meter or version. When adding a score, list its filename stem in one category in
`src/web/examples.ts`. The suffixes `-main-melody` and `-full-score` add localized
version labels to the example buttons.

| File | Purpose |
| --- | --- |
| `scale.jpu` | Small scale reference with explicit metadata and octave marks |
| `sunny-skips.jpu` | Original cheerful flute and nylon guitar miniature in 2/4 with slurs and dotted rhythms |
| `epic-begin.jpu` | Original epic instrumental with horn, strings, repeating four-bar harmony, and a steady backbeat in A minor |
| `epic-end.jpu` | Reflective variation with oboe, harp arpeggios, and a half-time drum groove |
| `twinkle.jpu` | Compact notation, dashes, and a traditional melody header |
| `ode-to-joy.jpu` | Two-voice score in F major with Chinese lyrics, slurs, ties, and a repeat |
| `6-8-example.jpu` | 6/8 example with 16th notes side by side |
| `triplets.jpu` | Eighth-note and quarter-note triplets over a steady bass pulse |
| `drums.jpu` | Drum-note syntax and short durations |
| `jingle-bells.jpu` | Song example with dotted/slashed rhythms |
| `happy-birthday.jpu` | 3/4 example with compact rests |
| `edelweiss.jpu` | Two-track 3/4 song with aligned Chinese and English lyrics |
| `canon.jpu` | Multi-track arrangement with chords, repeats, and dense rhythm |
| `dear-little-wish.jpu` | Long example with dense compact notation |
| `the-block-world-main-melody.jpu` | Dotted sixteenths in a nine-bar theme and a tied final note |
| `the-block-world-full-score.jpu` | Piano melody and chord voicings with a sustained layer entering on the reprise |
| `burning-field-main-melody.jpu` | Pickup notes, ties and octave marks |
| `burning-field-full-score.jpu` | Bass and drum introduction with a sustained lead note at the end |
| `aqua-velvet-main-melody.jpu` | Dotted rhythms and cross-measure ties |
| `aqua-velvet-full-score.jpu` | Piano, strings, synth bass and percussion |
| `ancient-wilds-full-score.jpu` | Three parts with overlapping phrases and a closing diminuendo |
| `blocky-heroes-main-melody.jpu` | Naturals, repeated notes and dense sixteenth notes |
| `blocky-heroes-full-score.jpu` | Bass introduction, lead synth and high guitar responses |
| `hot-dance-main-melody.jpu` | Low pickup notes, accidentals and a returning theme at 132 BPM |
| `hot-dance-full-score.jpu` | Square and sawtooth leads trading phrases over bass and five percussion parts |
| `face-to-the-truth-main-melody.jpu` | Four-bar introduction and short contrasting phrases at 170 BPM |
| `face-to-the-truth-full-score.jpu` | The piano takes over the guitar melody in bars 13–20 before the final riff |
| `mask-main-melody.jpu` | Sixteenth-note patterns and changes of register |
| `mask-full-score.jpu` | Piano taking over the melody while the electric guitar sustains a note |
| `shining-from-the-underground-main-melody.jpu` | Measure octave prefixes and dotted durations |
| `shining-from-the-underground-full-score.jpu` | Melody moving from bells to a bass riff and synth lead |
| `together-main-melody.jpu` | Three melodic tracks with a theme, countermelody and solo |
| `together-full-score.jpu` | Synth counterpoint, sixteenth-note bass and four percussion tracks |
| `the-same-song.jpu` | Image transcription with two lyric verses, repeats, alternate endings, and slurs |
| `singing-and-smiling.jpu` | Chinese lyrics with a second voice joining partway through |
| `lake-baikal.jpu` | Multiple verses, alternate endings and a D.C. jump with a coda |
| `burning-dreams.jpu` | Image transcription in F major with Chinese lyrics, slurs, ties, and alternate endings |
| `endless-flow.jpu` | Song in A major with Chinese lyrics, grace notes, ties, and alternate endings |
| `vivalavida.jpu` | Complete 129-bar two-track transcription with chords, repeats, and cross-measure ties |
| `dreams-in-the-starlight.jpu` | Complete 49-bar piano transcription in E-flat with Chinese lyrics, alternate endings, and cross-measure ties |

## Epic Instrumentals

`Epic Begin` and `Epic End` share a 48-bar arrangement: intro (4), theme (8),
build (4), chorus (8), breakdown (4), theme (8), final chorus (8), and outro (4).
The theme repeats Am–G–F–E; the chorus repeats Am–F–C–G, with Am–F–E–Am
closing the final chorus. Each chord lasts a full bar. The melody varies to fit
these cycles, while the accompaniment keeps a consistent pattern within each
section. Fills occur at section boundaries rather than after every four bars.

`Epic Begin` locks bass attacks to the kick drum, places the snare on beats 2
and 4, and uses an eighth-note hi-hat. `Epic End` keeps the harp arpeggio
pattern throughout and places the snare on beat 3 for a half-time feel.
Both arrangements reduce percussion in the intro, breakdown, and outro;
choir layers and denser accompaniment distinguish the choruses.
