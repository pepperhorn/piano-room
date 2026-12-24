# piano-room

Explore the workings of an acoustic piano.

An 80-year-old upright has just come into a small repair shop. Play it, take it apart, watch one note work in slow motion, repair it, tune it string by string, and hear every change. It runs in a browser, on a computer or a phone.

![The workshop, with the worn upright against the wall](docs/workshop.jpg)

## What you can do

- **Play it** by clicking the keys, with the computer keyboard, or from a MIDI keyboard.
- **Look inside.** Take off the doors, pull the piano apart, or cut away one note and press its key slowly.
- **Repair it.** There are 13 jobs, from missing hammers and sticky keys to a cracked soundboard. Most change the sound or the feel.
- **Compare.** Switch between the piano as it arrived, as it is now, and fully restored. Your own work is kept.
- **Tune it.** Mute two strings of a note, turn the lever on the third, and listen for the beats to slow down and stop.
- **Fit a player action.** Pump the treadles and play rolls of ragtime and old popular songs, or make a roll from your own MusicXML file.
- **Take the tour** on a first visit: eight short stops that show where things are. It can be skipped, and taken again from Guides.
- **Follow a guide** to how a note works, where the sound comes from, repairs, tuning, voicing and the player piano.

| | |
|---|---|
| ![One note cut away, with its parts labelled](docs/one-note.jpg) One note, cut away | ![The piano pulled apart](docs/apart.jpg) Pulled apart |
| ![Hammers and the voicing job](docs/repair.jpg) Repairing the hammer felt | ![The tuning lever on a pin](docs/tuning.jpg) Tuning one string |
| ![A roll playing on the restored piano](docs/player.jpg) A roll playing itself | <img src="docs/phone.jpg" alt="The workshop on a phone" width="240"> On a phone |

## Run it

You need [Node.js](https://nodejs.org) 20.11 or later, and an internet connection for three.js and the fonts.

```sh
npm start
```

Then open <http://localhost:8080>. The page in `site/` needs no build step, so any static web host can serve that folder as it is.

To make one file that you can open without a server (about 13 MB, with the recordings inside):

```sh
npm install
npm run build     # writes dist/piano-workshop.html
```

MIDI needs a browser that supports Web MIDI, such as Chrome or Edge.

## How the sound works

Each of the 226 strings plays its own copy of a recorded piano note, at its own pitch. That is why strings that are slightly out of tune with each other beat, and why muting or breaking one changes the note. Hammer hardness, worn felt, dampers and the soundboard then shape the recording. If the recordings can't load, the page falls back to a calculated tone.

Roll notes are scheduled on the audio clock, so a slow picture does not make the music uneven.

## Where things are

| Path | What it holds |
|---|---|
| `site/js/dsp.js` | The sound engine, which runs on the audio thread |
| `site/js/audio.js` | Loads the recordings and connects the engine to the browser |
| `site/js/piano.js`, `layout.js` | The piano: its parts, measurements and movement |
| `site/js/player.js`, `rolls.js` | The player action, the built-in rolls and MusicXML import |
| `site/js/shop.js`, `tune.js` | Repairs and tuning |
| `site/js/room.js`, `materials.js`, `scene.js` | The room, surfaces and lighting |
| `site/js/data.js` | Part descriptions and guides |
| `site/js/main.js` | The interface |
| `site/guide.html` | The lessons as a plain page, for reading and for search engines. `npm run pages` makes it, with `sitemap.xml`, `llms.txt` and `robots.txt`, from the lessons and repairs in the app |
| `tools/` | Local server, single-file build, screenshots and preparation of the recordings |
| `test/` | Checks that run in Chrome or offline |

## Tests

```sh
npm install
npm test
```

They need Chrome and ffmpeg. Set `CHROME` if Chrome is not at `/usr/bin/google-chrome`. `node test/single-file.mjs` checks the built file with a simulated MIDI keyboard, after `npm run build`.

## Credits and licences

The code is under the [MIT licence](LICENSE). The recordings in `site/audio/` keep their own licences:

- **Grand:** [Salamander Grand Piano](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html), a Yamaha C5 recorded by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Changes: a selection of notes and two of its touch levels, trimmed, levelled, looped and converted to MP3. **If you reuse or host these files, keep this credit.**
- **Upright:** [Upright Piano KW](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html), a Kawai recorded by Gonzalo and Roberto for FreePats, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Changed in the same way.
- **Squeaky pedals:** [Squeaky Piano Pedal Released](https://freesound.org/s/338285/) and [Slow Creaky Piano Pedal Press](https://freesound.org/s/338286/), recorded inside an upright more than 100 years old by Werra on Freesound, CC0 1.0. Trimmed, mixed, filtered and converted to MP3.

[three.js](https://threejs.org) is under the MIT licence. The tunes on the built-in rolls are in the public domain.

To prepare the recordings again, put the originals in `tools/recordings/work/` (`upright-piano-kw/`, and Salamander levels 6 and 12 in `salamander/v6/` and `salamander/v12/`), then run `prep.py` and `pack.py` from `tools/recordings/`. `pedals.py` makes the pedal squeaks; its first lines say where the originals come from.
