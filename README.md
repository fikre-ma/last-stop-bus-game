# Last Stop: City Bus Driver

A bus driving game that runs in the browser. You drive the number 12: pull into
the yellow bays, pick up riders, and get them to their stops before time runs out.

## Play

Download the files and open `index.html` in any modern browser. Nothing to install.

| Key | Action |
| --- | --- |
| Up / W | Gas |
| Down / S / Space | Brake |
| Left, Right / A, D | Steer |
| P | Pause |
| M | Mute |

On a phone or tablet, on-screen buttons appear.

## How it works

- Stop in the yellow bay to open the doors. The clock pauses while people board.
- Riders pay $3 to get on, and tip when you drop them off.
- Stop in the bright middle of the bay for $5 extra and a small repair.
- Each stop you make adds time. Missing one costs $5 and adds none.
- Crashes damage the bus. At 0% your shift is over.
- Traffic gets heavier and the day turns to night as you go.

## Files

- `index.html`: page and menus
- `style.css`: look of the menus and dashboard
- `game.js`: the game itself, in plain JavaScript with no libraries
