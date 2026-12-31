# Everyone I was

A puzzle game that plays on a computer or phone and has sound. In English and Chinese.

You're trying to get home, and the way is blocked by gates that someone else has to hold open. There is no one else. So you stand on the plate and hold the gate until your steps run out. Then you start again as a new you, while the old one repeats exactly what it did.

The road itself is an instrument. Its stones are lacquer keys inlaid with gold, glass organ pipes hang under them, and its gates are harps. Every step is a note, and the glass you walk on fills with its light. Every version of you plays a part. Solving a level composes a passage for music box, and all the passages join into one continuous piece that begins at night and ends in golden morning. A different way through makes a different tune.

![The road home](screenshots/title.jpg)

[Listen to one complete playthrough](preview/everyone-i-was.mp3) (3:04). Yours will sound different.

## Play

The game is a static page with no build step. Open `index.html` with a double-click, or put the folder on any web server. On GitHub: Settings, Pages, "Deploy from a branch", then the `main` branch and `/ (root)`. It needs a browser with WebGL 2 (any from the last few years) and a graphics chip, even a small one: without any, it opens but crawls. Everything together is about 5 MB to download.

| Action | Keyboard | Touch or mouse |
| --- | --- | --- |
| Walk | Arrow keys or WASD. → goes right, ↓ comes toward you | Tap any tile to walk there, or swipe |
| Wait (keeps your note sounding) | Space | Wait, or tap yourself |
| Undo a step | Z | Undo |
| End this self and start the next | Enter | Rest here |
| Remove the last self | X | Take one back |
| Hint: a thought, then a plan, then the steps | H | Hint |
| Look back and ahead in time | Arrow keys on the timeline | Drag the timeline |
| Change an instrument, or walk an old self again | | Tap its name beside the timeline |

The game starts in the language of your browser. You can change it on the title screen and in the levels menu.

## What's inside

- **Twelve levels** with gates, streams, promises, bells and ledges. From level 5 on, every version of you has to come home.
- **Light you can hear.** Every step fills the pipes under your feet and sends a ring of light through the picture. The five strings behind the road tremble with the notes and carry them along like a stave. The keys you walked keep your colour, and so does the silk you trail behind you.
- **One night in twelve colours**, from indigo through violet, crimson and copper to gold, with a cymbal for a moon.
- **Six instruments to choose from**, all real recordings: harp, glockenspiel, marimba, hand chimes, plucked violins and plucked cellos. A double bass and a few quiet bowed strings play underneath.
- **One theme.** Five notes, "Every-one I was", open the game and return in the levels, and only find their way home at the very end. Every level has a tune of its own that goes with your steps.
- **Golden notes**, one per level and optional, that bring the harp into that passage.
- **An open stage** for composing freely with up to five of yourself.
- **The whole piece**, playable from the levels menu at any point, and saved as a WAV file if you like. At its end, everyone you ever were walks home on one road.

![Taking turns](screenshots/taking-turns.png)
![Two roads](screenshots/two-roads.png)
![The whole orchestra](screenshots/whole-orchestra.png)
![Open stage](screenshots/open-stage.png)
![The end](screenshots/finale.jpg)

<img src="screenshots/phone.jpg" width="300" alt="On a phone">

## Files

- `index.html`, `style.css`: the page
- `js/levels.js`: the levels, with their chords, tunes, words and hints. **Contains the solutions.**
- `js/words.js`: everything the game says, in English and Chinese
- `js/rules.js`: what is allowed and when a level is solved
- `js/music.js`: how a path becomes notes (`parts`), what plays with it (`backing`, `tune`), how passages are arranged (`compose`), and how recordings are played (`rig`)
- `js/shapes.js`, `js/world.js`: how solid things are made, and how a level becomes an instrument
- `js/light.js`: the shaders, for lacquer, glass, gold, cloth, water, air and glow
- `js/scene.js`: people, silk, sparks, shadows and the view, drawn with WebGL and no libraries. There are no image files in the game
- `js/game.js`: walking, resting, time and the controls
- `snd/`: the recordings, one script per instrument, so that they also load without a web server
- `tools/build_samples.py`: rebuilds `snd/` from the original recordings
- `tests/rules.mjs`, `tests/music.mjs`: check the levels and the written notes, `node tests/rules.mjs`
- `tests/play_all_levels.py`: plays everything in a browser and checks six screen sizes
- `tests/solver.cpp`: finds how many selves and steps a level needs

Progress is kept in your browser's local storage. Saves from the first version still work.

## Credits

Made by Kevin-panecilin with Claude.

Instrument recordings come from [VSCO 2: Community Edition](https://github.com/sgossner/VSCO-2-CE) and the [Versilian Community Sample Library](https://github.com/sgossner/VCSL) by Versilian Studios, released into the public domain ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). They were trimmed, tuned, level-matched and converted to mono. The typefaces are [Bodoni Moda](https://github.com/indestructible-type/Bodoni) by Owen Earl and [Newsreader](https://github.com/productiontype/Newsreader) by Production Type, under the [SIL Open Font License](font/OFL.txt).
