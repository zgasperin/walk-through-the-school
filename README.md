# Walk through the school

Explore a 3D school in your browser. Try a machine in the fab lab, borrow a book, play the drums or ride the lift. There is no score or required route.

## Play with friends

Press **Play with friends**, make a room and send the link or the 6-letter code. Up to 8 people can walk around together, throw things, ride the lift and open doors. Everybody is an animal in a coloured hoodie. There is no chat and nobody can type a name.

Only play with people you know: the computers connect directly, so the others can see your internet address. Some school or company networks block such connections.

## Run it

It is a plain website with no build step. Put this folder on any web server and open `index.html` in a browser with WebGL. On your own computer, this works if you have Python:

```
python -m http.server 8000
```

Then open http://localhost:8000/.

The game loads [three.js](https://threejs.org/) r147 and [cannon.js](https://github.com/schteppe/cannon.js) 0.6.2 (both MIT licence) from jsDelivr, so it needs an internet connection. Playing with friends uses [PeerJS](https://peerjs.com/) 1.5.5 (MIT licence, in `lib/`) and its free meeting server. Nothing is loaded or contacted for it while you play alone.

## Controls

| Action | Input |
| --- | --- |
| Walk and look | WASD or arrow keys to walk. Move the mouse or drag to look. |
| Run, crouch, jump | Hold Shift to run or C to crouch. Press Space to jump. |
| Use an object | Aim at it and press E. Follow the hint for actions such as holding E to draw. |
| Pick up and throw | Click or press F to pick up. Hold the left mouse button or F, then release to throw. |
| Put down | Q or right-click while the pointer is captured |
| Stand up or leave a ride or game | Space |

On touchscreens, drag on the left to walk and on the right to look. Tap to pick up or throw.

## Modules

Each name below corresponds to a file in `js/mod/` with the extension `.js`.

- **Rooms** — barrier (closes the basement), dining, fablab, library, machines (drinks and snacks), offices, stage, toilets
- **Getting around** — doors, entrance, halls0, halls1, lift, lockers
- **Shared objects and controls** — blasters (cartoon paint blasters), glass (breaking glass), secret (hidden workshop), fight (health and punches), fire (lighter), friends (figures of the other players), fun, furniture, hands, keyfob (locked rooms), net (connection), safety, smallthings, sound, ui

## Not built yet

The basement, the outside, the kitchen, the sports rooms and the insides of the classrooms are not part of this version.
