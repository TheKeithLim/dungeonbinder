# Campaign phase 2: monsters, bosses, placing (approved by Keith)

Drawings: `phase-2/1` to `8`. Build them as drawn, in the look the campaign pages already have. `styles.py` drew them (sizes, spacing); names in them are examples only.

## What it does
1. **Monsters tab** (campaign only), between Next Session and Maps. Find, groups the DM names (add, rename, delete; a monster can be in none or several; Bosses is made by itself), Place, open a monster to change it, take it out of the campaign (asks first).
2. **Add a Monster**: every monster of the SRD 5.1 (322), found by name, kind and Challenge. Add as It Is, Change a Copy, Start from Nothing. Read all of it shows the full text.
3. **Builder**: name, picture (made small like other token pictures), size, kind, group, Armor Class, Hit Points, Speed, Challenge, six abilities, attacks, powers, more (saves, skills, senses, resistances, immunities, languages), notes for the DM. Monster or Boss is a switch: nothing is lost when switching. Saves by itself; Done goes back.
4. **Attack window**: roll to hit or a save; to hit and save numbers are worked out from ability and Challenge and can be typed over; more than one kind of damage. **Power window**: Always On, Some Times a Day, Comes Back on a Roll, Legendary Action, Legendary Resistance, At Some Hit Points, Each Turn. Only one window opens at a time. Closing with unsaved changes asks.
5. **Prepare a Fight**: monsters with how many, map, note, hidden from Players at first (on). XP total and for each hero of the party. No word on how hard it is (a later phase). Fights show on the Monsters tab and, when their map is picked, on Next Session.
6. **Placing**: Place on a monster or a fight goes to the map with the panel of drawing 7. Tap to put the next one down (snap as set), numbered names, ghost where it will stand, Place the Rest puts the others on free squares near the last one, inside the map, not in walls. Stop and Esc leave. Undo takes back one step. A bigger monster takes its squares.
7. **In play** (drawing 8): a placed monster's panel shows its numbers, attacks, powers with counters. Legendary actions come back when its turn starts in the Turn Order; a day's uses with a button; Comes Back on a Roll offers the roll at the start of its turn; At Some Hit Points gives a reminder once, with a button to set the new Armor Class; nothing changes by itself. NOTHING rolls to hit or takes hit points by itself: that is phase 6.
8. **Monster Sets** stay as they are. Bring In makes a fight of a copy.
9. Without a campaign: the pick list grows from 67 to all SRD monsters (the built-in ones that aren't in the SRD stay, with what they have); a monster placed from it has its numbers in its panel too. The rest is for campaigns.

## Rules that decide the review
- **Players get none of it.** No group, note, attack, power, counter, Armor Class, Challenge, or name of a hidden monster, in any message to a Player, a Co-DM, the TV or a room, nor in what their browser keeps. Extend the CA-P checks: read every message.
- **Saved work.** Tables, campaigns, autosaves and files made with the live app (main) open exactly as before, and the live app opens a file of the new one without losing the new parts (it keeps fields it doesn't know: check it, also for tokens). Format version stays 1. Use the room the format has (`monsters`; add `fights`, `groups`).
- A placed monster is a copy: later changes in the campaign don't touch it. Say so once on the page.
- Everything read from a file is checked: types, lengths, numbers, how many; text goes in as text.
- All windows can be closed (X, Esc, tap outside where the others do).
- **Numbers**: use the format and script of branch `attack-test` (`qa/srd/monsters.py`, `source.json`, the table in index.html), grown to the whole SRD, each number checked against the SRD's text; keep the credit line (CC BY 4.0) in the app and README. Put the long text in so that the page doesn't open slower: measure size and start time before and after (say the numbers), parse it only when asked for.
- No names from published books outside the SRD anywhere, also not in tests or examples. Never "Wren".
- Fast with 300 campaign monsters and 60 on a map.
- 1280, 1024 and 390; at 390 nothing cut off, controls at least 44 px. Keyboard and focus as on the other campaign pages.
- Help topics for each new thing with a working Show Me, `qa/controls.md`, AGENTS.md.
- US spelling, plain words, buttons and headings with capitals on main words.

## Tests
New `qa/harness/monsters.js` (S list, B builder, F fights, P placing, D in play, X privacy, O old files, H hostile file, V sizes). While building only the affected ones; at the end the full suite once, split over the cores.
