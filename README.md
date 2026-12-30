# Everyone I was

A puzzle game that plays on a computer or phone and has sound.

You're trying to get home, and the way is blocked by gates that someone else has to hold open. There is no one else. So you stand on the plate and hold the gate until your steps run out. Then you start again as a new you, while the old one repeats exactly what it did.

Every step is a note, and every version of you plays an instrument. Solving a level composes a passage for music box, and all the passages join into one continuous piece that begins at dusk and ends in the morning. A different way through makes a different tune.

![Taking turns](screenshots/taking-turns.png)

[Listen to one complete playthrough](preview/everyone-i-was.mp3) (2:11). Yours will sound different.

## Play

The game is a static page with no build step. Open `index.html` with a double-click, or put the folder on any web server. On GitHub: Settings, Pages, "Deploy from a branch", then the `main` branch and `/ (root)`. It needs a browser with WebGL 2 (any from the last few years).

| Action | Keyboard | Touch or mouse |
| --- | --- | --- |
| Walk | Arrow keys or WASD. → goes down to the right, ↓ down to the left | Tap any tile to walk there, or swipe |
| Wait (keeps your note sounding) | Space | Wait, or tap yourself |
| Undo a step | Z | Undo |
| End this self and start the next | Enter | Rest here |
| Remove the last self | X | Take one back |
| Hint: a thought, then a plan, then the steps | H | Hint |
| Look back and ahead in time | Arrow keys on the timeline | Drag the timeline |
| Change an instrument, or walk an old self again | | Tap its name beside the timeline |

## What's inside

- **Twelve levels** with gates, streams, promises, bells and ledges. From level 5 on, every version of you has to come home.
- **Five instruments**, all real recordings: harp, glockenspiel, marimba, plucked violins and plucked cellos.
- **Golden notes**, one per level and optional, that bring the harp into that passage.
- **An open stage** for composing freely with up to five of yourself.
- **The whole piece**, playable from the Levels menu at any point, and saved as a WAV file if you like.

![Two roads](screenshots/two-roads.png)
![The whole orchestra](screenshots/whole-orchestra.png)
![Open stage](screenshots/open-stage.png)

## Files

- `index.html`, `style.css`: the page
- `js/levels.js`: the levels, with their chords, words and hints. **Contains the solutions.**
- `js/rules.js`: what is allowed and when a level is solved
- `js/music.js`: how a path becomes notes (`parts`), how passages are arranged (`compose`), and how recordings are played (`rig`)
- `js/shapes.js`, `js/scene.js`: the architecture, the lanterns and the camera, drawn with WebGL and no libraries
- `js/game.js`: walking, resting, time and the controls
- `snd/`: the recordings, one script per instrument, so that they also load without a web server
- `tools/build_samples.py`: rebuilds `snd/` from the original recordings
- `tests/rules.mjs`, `tests/music.mjs`: check the levels and the written notes, `node tests/rules.mjs`
- `tests/play_all_levels.py`: plays everything in a browser
- `tests/solver.cpp`: finds how many selves and steps a level needs

Progress is kept in your browser's local storage. Saves from the first version still work.

## Credits

Made by Kevin-panecilin with Claude.

Instrument recordings come from [VSCO 2: Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios, released into the public domain ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). They were trimmed, tuned, level-matched and converted to mono. The typeface is [Josefin Sans](https://github.com/ThomasJockin/JosefinSansFont-master), under the [SIL Open Font License](font/OFL.txt).
