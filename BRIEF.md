# Dungeonbinder redesign: build brief

The owner approved these drawings on 29 December 2026: build the redesign **as drawn**. `png/` has the ten pictures, `html/` the same screens as plain HTML (open them in a browser; sizes, colors and shadows are all in there), `art/` the pictures and textures, `fonts/` the three typefaces (all OFL).

This branch holds drawings only. Never merge it. Work on `preview`, push there, stop there. No pull request, no push to `main`.

## Why
New DMs find the app cold and hard to read: about 15 icons without names, "layers" and an "inspector", grey panels. It should feel like its sister app Herobinder (leather, brass, paper, wood, lit from the top left) and tell a beginner what to do next. Nothing a DM can do today may disappear.

## Look
- Green leather strap on top, green leather tool rail, paper page on the right, brass rings and studs. Red buttons only for damage and other harm, green for the main step, blue for rolls and turns.
- Type: Grenze Gotisch only for the name Dungeonbinder, Spectral for headings and names, Barlow Semi Condensed for the rest. Nothing under 15 px. 4.5:1 contrast. Touch targets 44 px.
- Set the colors as CSS variables. AGENTS.md section 8 point 5 (about 800 hard-coded colors in inline styles and built HTML): do that sweep as part of this, so no old slate, amber or blue panel is left anywhere, including windows and dialogs that aren't drawn (Online Room, notes, shortcuts, bestiary, monster sets, name prompt, Co-DM, tavern bars, TV).
- Replace emoji in buttons with line icons like those in the drawings.

## Words
- Buttons and headings capitalise each main word; questions and descriptions are sentences. "Player" and "DM" and class names have capitals. US spelling. No "layer", "inspector", "PC/NPC", "LoS", "spawn".
- Keep the drawings' words where they show some.

## Layout
- **Tools (left on a computer):** Move, Add, Walls and Doors, Light and Fog, Measure, Draw and Mark, More Tools, Help. A tool sets the layer behind it by itself: the DM never picks a layer. The page on the right shows that tool's settings; tapping something on the map shows that thing.
- **More Tools:** as drawn, plus "Back to Guildbinder" (https://guildbinder.github.io/) in The Table. On phones: Move, Add, Dice, Fight, More; More holds the rest, Walls and Light too.
- **Right page:** "Getting Ready" (map, heroes, invite: ticks itself off from the real state, can be hidden and brought back from Help) and "On the Map". Dice and chat share one page.
- **Turn order** lies along the top of the map during a fight. Next Turn is there. Everything today's tracker can do stays within reach (a tap opens the full list).
- **Bottom bar:** Roll Dice, Chat, Undo, Start a Fight / End the Fight, zoom, Fit Map. Grid and Snap move to Line Up the Grid.
- **Phone:** bottom dock, sheets that slide up from it. Sheet heights as today.
- **First visit** replaces the blank start and the Quick Start strip when there's nothing saved. With an autosave, the restore question comes in the same look. An untouched first visit still never autosaves over anything.
- **Player view** (room and TV): Players see hero HP as today, never a monster's bar or numbers; blood at 30%. Show the hero's own HP slip only if that data already reaches that Player: send Players nothing new. No "End Turn" for Players (it doesn't exist). Nothing may say a door or window is locked.
- Before you start, list every button, field, switch and shortcut in today's app (222 controls at first load, more in the panels) in `qa/controls.md` with its new place, and keep it true. All keyboard shortcuts stay.

## The Sunken Keep
The sample gets the painted map `art/dun_map.webp` (14 by 8 squares; the picture has no margin). In squares from the top left: left hall x 0.8 to 4.5, y 1 to 7; double door at x 4.9, y 3 to 5; river x 5.3 to 8.3 with a bridge y 3 to 5; right hall x 8.2 to 13.5, y 0.7 to 7.3. Fires at (1.15,1.32) (1.15,6.68) (8.75,1.05) (8.75,6.95) (13.05,1.05) (13.05,6.95). The map has a door ring painted on it at the door: cover or retouch it so the app's own ring is the only one. Set walls, the door, lights, two heroes (Isaura the Cleric, Wren the Rogue) and two monsters (Goblin Boss, Ogre) with the pictures in `art/`. The river should block walking but not sight. Fill the walls carefully: no light leaks, no slipping through.
- **Old saves of the old sample** (`isSample`) must load exactly as they did: keep the old drawing code for them.

## Not in this job
Terrain effects and placeable objects (carts, trees, tables…) will get realistic pictures too. Drawings for those come later: leave their pictures as they are, only restyle their buttons.

## Rules
- Still one `index.html`: embed fonts and pictures. Stay under 1.3 MB of growth. No new network calls.
- Keep element ids and handlers wherever you can and move the elements: about 44 harness scripts depend on them. Where a test must change because the layout did, change how it reaches the control, never what it checks.
- Sessions, scenes, autosaves, campaigns and settings from the current build must open unchanged. No change to what is saved, synced or sent to Players, except the new sample.
- AGENTS.md section 5 applies in full. Update AGENTS.md (layout, history) and README (picture credits: Joan of Arc by Millais, 1865; The Cardsharps by Caravaggio, about 1594; trolls by John Bauer; all public domain. The map and textures were made for Guildbinder).
- There are no users yet: no transition help, no old-look switch.

## Order, with a push after each
1. `qa/controls.md`, colors, type, top strap, rail, right page, bottom bar on a computer; the new sample.
2. Phone, first visit, fight strip, dice and chat, Player and TV views.
3. Every remaining window, the color sweep, tests, AGENTS.md.
After 1 and 2 run the affected tests; after 3 the full suite, plus screenshots at 1440, 1024 and 390 compared by eye with `png/`. The coordinator looks at each push; go on without waiting unless a message says otherwise. If the drawings and the app conflict, choose what keeps the feature and say so in the commit message.
