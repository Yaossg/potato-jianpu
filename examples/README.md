# Examples

Open **Examples** in the browser to search by title, subtitle, credit, filename,
key, meter or version. Search for `S3-OP` to find both versions of *Burning Field*
or `S3-OP main melody` to see just the melody.

[Basics](#basics) · [Classic melodies](#classic-melodies) ·
[Song collection](#song-collection) · [Transcriptions](#transcriptions) ·
[Works by Codex](#works-by-codex)

You can also try the scores from the repository root.

```sh
pnpm run cli -- validate examples/scale.jpu
pnpm run cli -- export-svg examples/twinkle.jpu -o twinkle.svg
pnpm run cli -- export-midi examples/twinkle.jpu -o twinkle.mid
pnpm run cli -- export-wav examples/twinkle.jpu -o twinkle.wav
pnpm run cli -- export-mp3 examples/twinkle.jpu -o twinkle.mp3
```

## Files

### Basics

| File | Purpose |
| --- | --- |
| [`scale.jpu`](scale.jpu) | Small scale reference with explicit metadata and octave marks |
| [`6-8-example.jpu`](6-8-example.jpu) | 6/8 example with 16th notes side by side |
| [`triplets.jpu`](triplets.jpu) | Eighth-note and quarter-note triplets over a steady bass pulse |
| [`drums.jpu`](drums.jpu) | Drum-note syntax and short durations |

### Classic melodies

| File | Purpose |
| --- | --- |
| [`twinkle.jpu`](twinkle.jpu) | Compact notation, dashes, and a traditional melody header |
| [`happy-birthday.jpu`](happy-birthday.jpu) | 3/4 example with compact rests |
| [`jingle-bells.jpu`](jingle-bells.jpu) | Song example with dotted/slashed rhythms |
| [`ode-to-joy.jpu`](ode-to-joy.jpu) | Two-voice score in F major with Chinese lyrics, slurs, ties, and a repeat |
| [`edelweiss.jpu`](edelweiss.jpu) | Two-track 3/4 song with aligned Chinese and English lyrics |
| [`canon.jpu`](canon.jpu) | Multi-track arrangement with chords, repeats, and dense rhythm |

### Song collection

| File | Purpose |
| --- | --- |
| [`the-same-song.jpu`](the-same-song.jpu) | Image transcription with two lyric verses, repeats, alternate endings, and slurs |
| [`singing-and-smiling.jpu`](singing-and-smiling.jpu) | Chinese lyrics with a second voice joining partway through |
| [`lake-baikal.jpu`](lake-baikal.jpu) | Multiple verses, alternate endings and a D.C. jump with a coda |
| [`vivalavida.jpu`](vivalavida.jpu) | Complete 129-bar two-track transcription with chords, repeats, and cross-measure ties |
| [`dear-little-wish.jpu`](dear-little-wish.jpu) | Long example with dense compact notation |
| [`dreams-in-the-starlight.jpu`](dreams-in-the-starlight.jpu) | Complete 49-bar piano transcription in E-flat with Chinese lyrics, alternate endings, and cross-measure ties |
| [`burning-dreams.jpu`](burning-dreams.jpu) | Image transcription in F major with Chinese lyrics, slurs, ties, and alternate endings |
| [`endless-flow.jpu`](endless-flow.jpu) | Song in A major with Chinese lyrics, grace notes, ties, and alternate endings |

### Transcriptions

Each series of music by 鸡排ZOPN lists opening themes (OP), numbered pieces,
then ending themes (ED). Follow the links in either column to open the `.jpu`
files. A dash under **Main melody** means only the full score is available.

[S1](#s1) · [S2](#s2) · [S3](#s3) · [S4](#s4) · [BSMC](#bsmc) · [BSMCF](#bsmcf)

#### S1

| Code | Title | Main melody | Full score |
| --- | --- | --- | --- |
| S1-00 | The Block World | — | [Piano melody and chord voicings](the-block-world-full-score.jpu) with a sustained layer entering on the reprise |
| S1-01 | Lonely Afternoon | [Top notes of the intro chords](lonely-afternoon-main-melody.jpu) leading into the melody and guitar solo | [48-bar repeat](lonely-afternoon-full-score.jpu) with electric piano, guitar, bass and six percussion parts |
| S1-05 | Memories | [Low piano figure in bars 5–6](memories-main-melody.jpu) linking the opening and the theme | [Six-bar piano introduction](memories-full-score.jpu) followed by a repeated 16-bar section with strings and percussion |
| S1-08 | Heroes | [Three repeated phrases](heroes-main-melody.jpu) with alternate endings in the middle section | [Piano theme](heroes-full-score.jpu) joined by drums, bass, strings and a higher piano line |
| S1-09 | Redstone tune | [Four-bar bass solo](redstone-tune-main-melody.jpu) between the opening phrase and the offbeat melody | [Two square-wave lines](redstone-tune-full-score.jpu) over synth bass, claps and short drum hits |
| S1-20 | After Stories | [Eight-bar piano theme](after-stories-main-melody.jpu) played twice with an implicit repeat start | [Piano chords, strings and bass](after-stories-full-score.jpu) with a rising bass line in the last measure |

#### S2

| Code | Title | Main melody | Full score |
| --- | --- | --- | --- |
| S2-03 | Killer's Game | [Dotted rhythms and sixteenth-note runs](killers-game-main-melody.jpu) at 120 BPM | [Alternate endings](killers-game-full-score.jpu) preserving the piano and percussion changes between passes |
| S2-12 | Final Way | [Low opening riff](final-way-main-melody.jpu) followed by the high synth melody from the arrangement | [Distorted guitar and sustained synth lines](final-way-full-score.jpu) over bass and a changing drum pattern |

#### S3

| Code | Title | Main melody | Full score |
| --- | --- | --- | --- |
| S3-OP | Burning Field | [Pickup notes, ties and octave marks](burning-field-main-melody.jpu) | [Bass and drum introduction](burning-field-full-score.jpu) with a sustained lead note at the end |
| S3-01 | Ancient Tale | [Two-note pickup](ancient-tale-main-melody.jpu) and a repeated piano theme with alternate endings | [Piano voices, sustained strings and percussion](ancient-tale-full-score.jpu) across two passes |
| S3-06 | Warm Hut | — | [Piano in F](warm-hut-full-score.jpu) with B naturals in the accompaniment and strings entering in bar 11 |
| S3-09 | Magic Dance | [Melody from bar 5](magic-dance-main-melody.jpu) with chromatic turns and syncopated rests | [Octave doubling and offbeat chords](magic-dance-full-score.jpu) over bass, drums and alternating cymbals |
| S3-16 | Fire Flake Flame | [Guitar and piano melody](fire-flake-flame-main-melody.jpu) with a two-pass opening and a three-pass second section | [Two overlapping themes](fire-flake-flame-full-score.jpu) with plucked notes, strings, bass and percussion |
| S3-20 | Bright Future | [D.C. jump to the opening](bright-future-main-melody.jpu) bringing back a dotted theme and a fast guitar passage | [Piano and guitar leads](bright-future-full-score.jpu) with high bell responses, layered bass and percussion |
| S3-ED | New Beginning | [Piano theme](new-beginning-main-melody.jpu) with handoffs to the synth and electric guitar | [128-bar arrangement](new-beginning-full-score.jpu) with a returning piano theme and layered synth and guitar parts |

#### S4

| Code | Title | Main melody | Full score |
| --- | --- | --- | --- |
| S4-OP | Aqua Velvet | [Dotted rhythms and cross-measure ties](aqua-velvet-main-melody.jpu) | [Piano, strings, synth bass and percussion](aqua-velvet-full-score.jpu) |
| S4-ED | Ancient Wilds | [D.S. al Coda jump](ancient-wilds-main-melody.jpu) shared by three melodic parts | [96-bar full score](ancient-wilds-full-score.jpu) adding piano chords, strings and drums |

#### BSMC

| Code | Title | Main melody | Full score |
| --- | --- | --- | --- |
| BSMC-OP1 | Blocky Heroes | [Naturals, repeated notes and dense sixteenth notes](blocky-heroes-main-melody.jpu) | [Bass introduction](blocky-heroes-full-score.jpu), lead synth and high guitar responses |
| BSMC-OP2 | Hot Dance | [Low pickup notes and accidentals](hot-dance-main-melody.jpu) in a returning theme at 132 BPM | [Square and sawtooth leads](hot-dance-full-score.jpu) trading phrases over bass and six percussion parts |
| BSMC-OP3 | Face to the Truth | [Four-bar introduction](face-to-the-truth-main-melody.jpu) and short contrasting phrases at 170 BPM | [Piano taking over the guitar melody](face-to-the-truth-full-score.jpu) in bars 13–20 before the final riff |
| BSMC-OP4 | ICE WILL | [Sixteenth-note arpeggios](ice-will-main-melody.jpu), syncopation and a high-register second theme | [Plucked strings, piano and synth](ice-will-full-score.jpu) over a syncopated bass and drums |
| BSMC-14 | Kaidou | [Guitar and synth phrases](kaidou-main-melody.jpu) ending on a single A | [Alternate endings](kaidou-full-score.jpu) preserving all 89 bars of guitar and synth playback |
| BSMC-28 | Mask | [Sixteenth-note patterns and changes of register](mask-main-melody.jpu) | [Piano taking over the melody](mask-full-score.jpu) while the electric guitar sustains a note |
| BSMC-ED2 | Flowers | [Short offbeat replies](flowers-main-melody.jpu) and sustained notes at the end of each phrase | [Two synth voices](flowers-full-score.jpu), piano, bass, strings and bells with five percussion parts |
| BSMC-ED3 | Morning Star | [Two-beat pickup](morning-star-main-melody.jpu) and a sustained note tied into two different endings | [Electric piano and synth](morning-star-full-score.jpu) exchanging the lead |

#### BSMCF

| Code | Title | Main melody | Full score |
| --- | --- | --- | --- |
| BSMCF-OP | Shining from the Underground | [Measure octave prefixes and dotted durations](shining-from-the-underground-main-melody.jpu) | [Melody moving from bells](shining-from-the-underground-full-score.jpu) to a bass riff and synth lead |
| BSMCF-13 | Together | [D.S. al Coda jump](together-main-melody.jpu) in the first track coordinating the theme, countermelody and solo | [Synth counterpoint](together-full-score.jpu), sixteenth-note bass and four percussion tracks |
| BSMCF-ED | Heavy Rain | [Guitar line in D minor](heavy-rain-main-melody.jpu) with a blues inflection and four variations on the closing phrase | [One-bar count-in](heavy-rain-full-score.jpu) followed by two guitar parts, bass and six percussion tracks |

### Works by Codex

| File | Purpose |
| --- | --- |
| [`sunny-skips.jpu`](sunny-skips.jpu) | Original cheerful flute and nylon guitar miniature in 2/4 with slurs and dotted rhythms |
| [`epic-begin.jpu`](epic-begin.jpu) | Original epic instrumental with horn, strings, repeating four-bar harmony, and a steady backbeat in A minor |
| [`epic-end.jpu`](epic-end.jpu) | Reflective variation with oboe, harp arpeggios, and a half-time drum groove |

#### Epic Instrumentals

`Epic Begin` and `Epic End` share a 48-bar arrangement with an intro (4), theme (8),
build (4), chorus (8), breakdown (4), theme (8), final chorus (8), and outro (4).
The theme repeats Am–G–F–E. The chorus repeats Am–F–C–G, with Am–F–E–Am
closing the final chorus. Each chord lasts a full bar. The melody varies to fit
these cycles, while the accompaniment keeps a consistent pattern within each
section. Fills mark the section boundaries.

`Epic Begin` locks bass attacks to the kick drum, places the snare on beats 2
and 4, and uses an eighth-note hi-hat. `Epic End` keeps the harp arpeggio
pattern throughout and places the snare on beat 3 for a half-time feel.
Both arrangements reduce percussion in the intro, breakdown, and outro.
Choir layers and denser accompaniment distinguish the choruses.

## Adding examples

- Put the `.jpu` file in this directory and update the tables above. Run
  `pnpm run test` to check that each example parses without warnings, renders
  to SVG and exports to MIDI.
- The browser detects transcriptions by the suffixes `-main-melody.jpu` and
  `-full-score.jpu`. Give both versions the same filename stem before the suffix,
  the same `title` and the same series code in `subtitle`, such as `S3-OP`.
- Keep dynamic markings and hairpins in the full score and omit them from
  the main melody. For instrumental pieces without percussion where each part
  carries essential musical material, include only the full score.
- For other examples, list the filename stem in one category in
  [`src/web/examples.ts`](../src/web/examples.ts).
