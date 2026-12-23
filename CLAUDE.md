# Don’t Feed the Goat

- First called Goat Included; `GI` in the code and the `ml.gi.save` key come from that name and stay.

- `js/rules.js` decides everything and draws nothing. `act(state, action)` returns the next state and a list of events; `js/game.js` plays the events back. Keep it that way, because the solver uses the same rules.
- After any change to `js/rules.js` or `js/levels.js`, run `node tools/solve.js`. It must exit 0.
- `js/levels.js`: maps are 10 by 7. `#` solid, `.` open, `d` dirt, `r` rock, `l` lava, `D`/`R` the same with gold inside, `*` loose gold, `i` ice, `o` loose boulder, `m` metal crate, `M` you, `G` goat, `X` flag.
- Jokes in the rock (`eggs` in a level) must read as background, like buried fossils: tinted to the rock, no glow, no motion, never tappable. `buried()` in `js/mine.js` does the tinting.
- The goat and miner are felt puppets rendered in Blender as separate parts. Scripts are in `tools/art/`; `rparts.py` renders the parts and `pack.py` writes `art/*.webp` and `js/parts.js`. Do not edit `js/parts.js` by hand.
- Phones use the `lo` sheets, which have bigger heads. The whole cave always fits on screen. On a sideways phone (`sd`) the rock runs to the edges of the screen, the view closes in on the cave, and the buttons float over the rock.
- Tablets, computers and TVs (`pc`) work the same way: a strip of text on top and one row of buttons along the bottom, two rows (`two`) when the screen is under 900 wide. Buttons may cover rock and buried jokes, never the cave. Only upright phones (`up`) keep the mine and the buttons apart. `pace()` draws fewer pixels on devices that can’t keep up.
- `run` changes whenever a move is cut short (undo, restart). The waits in `play()` never end after that, so a cut move can’t draw again.
- `js/input.js` and `js/save.js` are copies of the studio helpers. Change the originals first.
- Icons are SVG in `js/icons.js` and are also drawn on the canvas, so they must be valid XML.
- Save key: `ml.gi.save`. A save stores the moves of the current level and replays them, so changing a level's map can cut a half-played level short. That is handled.
- The menus follow the studio frame (square corners, black outlines, Rubik). The play area has its own look.
- Four mines of 10 levels. `L.mine` comes from the level's position; `LOOK` in `js/mine.js` holds each mine's colors. Things that move by themselves (falling boulders, sliding crates) are drawn from `V.fly` in `js/game.js` while they move.
- `window.GI_ALL = true` before the scripts unlocks every level. It is for test copies only and must not be in `index.html` here.
- The opening is a wordless cartoon (`tale` in `js/game.js`): the goat eats the dynamite, burps, and the way in caves in. Kids are the audience, so keep jokes short and about the goat, and keep story text to a minimum.
- Characters, food and rocks use real recordings (all CC0, from BigSoundBank). `tools/sounds.py` cuts them into `js/clips.js`; do not edit that file by hand. `js/sound.js` plays them with random versions and pitch, and falls back to coded sounds while they load.
- A supply stays in your hand while you walk, call or turn the goat, or swap snacks; using it, undoing or tapping it again puts it away. Arrow keys step through the glowing spots first and walk when there is none that way.
- Mine 4 (soda and the portable hole): a solid wall that has been opened stays open, and `holes()` in `js/mine.js` draws it by comparing the board with the level's map. The goat only swallows what touches its mouth, and it comes out at the first open block behind it (beans make it fly until something stops it).
- The levels screen has a "Definitely do not press" button (`NOPE` in `js/game.js`): the third press opens every level for good. It hides once they are all open, and "Start over from level 1" brings it back.
