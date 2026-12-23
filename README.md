# Everyone I was

A puzzle game that plays on a computer or phone and has sound.

You're trying to get home, and the way is blocked by gates that someone else has to hold open. There is no one else. So you stand on the plate and hold the gate until your steps run out. Then you start again as a new you, while the old one repeats exactly what it did.

Every step is a note, and every version of you plays an instrument. Solving a level composes a passage, and all the passages join into one continuous symphony.

![Two roads](screenshots/two-roads.png)

## Play

The game is a static page with no build step. It needs a web server, because browsers won't load the recordings from a double-clicked file (it still plays, with plain synthesized sounds).

- **On the web:** in this repository, open Settings, then Pages, choose "Deploy from a branch", then the `main` branch and `/ (root)`.
- **On your computer:** run `python3 -m http.server 8000` in this folder and open http://localhost:8000

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys or WASD | Swipe, or tap beside yourself |
| Wait (holds your note) | Space | Wait, or tap yourself |
| Undo a step | Z | Undo step |
| End this self and start the next | Enter | Rest here |
| Remove the last self | X | Take one back |

## What's inside

- **Twelve levels** with gates, streams, promises, bells and ledges. From level 5 on, every version of you has to come home.
- **Eight instruments** to choose from: piano, violin, cello, flute, clarinet, horn, harp and drums.
- **Golden notes**, one per level and optional, that bring the harp into that passage.
- **An open stage** for composing freely with up to five of yourself.
- **The symphony**, playable from the Levels menu at any point, and saved as a WAV file if you like.

![The whole orchestra](screenshots/whole-orchestra.png)
![Open stage](screenshots/open-stage.png)

## Files

- `index.html`: the whole game (levels are the `LV` array, the arrangement is `compose`)
- `snd/`: one file per instrument, its recordings joined end to end. `CUT` in `index.html` holds the byte length of each one, so update it if you change a file.
- `tests/play_all_levels.py`: plays every level in a browser. **Contains the solutions.**
- `tests/solver.cpp`: finds how many selves and steps a level needs

Progress is kept in your browser's local storage.

## Credits

Made by Kevin-panecilin with Claude.

Instrument recordings come from [tonejs-instruments](https://github.com/Makefully-Studios/tonejs-instruments), licensed [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). They were trimmed, level-matched, converted to mono and joined into one file per instrument. The drums are synthesized in the browser.
