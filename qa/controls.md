# Every control, and where it is now

The redesign of December 2026 moved almost everything. This list names every button, field, switch and shortcut of the build before it (7293216) with its place today. Keep it true: a control that moves, changes its name or goes away changes here in the same commit. `qa/harness/redesign.js` checks that every id below is still in the page.

**How to read it.** "Page" is the paper page on the right (a sheet that slides up on a phone). "More" is More Tools: in the rail on a computer, in the dock on a phone. Folded parts open with a tap on their title. Ids are the ones in `index.html`.

## The strap and what was in the top bar

| Before | Now | Id |
|---|---|---|
| DM / Player switch | See What Players See, in the strap (phone: More). Back to Your View takes you back | `btn-view-player`, `btn-view-dm` |
| Bright / Dim / Dark | Light and Fog page. The twins on the Map and Fog pages are gone: one place is enough | `btn-light-bright`, `btn-light-dim`, `btn-light-dark` |
| Fog on or off | Light and Fog: "Players only see what their heroes can see" | `chk-los-enabled` |
| Share menu | Its items are in More, under The Table; the live dot and the number of players are on Invite Players | |
| Player TV Window | More: Show on a TV | `btn-popout-player` |
| Online Room | Invite Players, in the strap. Copy the Invite Link in Getting Ready opens the room and copies the link in one go | `btn-online-room` |
| Stop Sharing | More, only while something is shared; also Stop Hosting in the room's window | `btn-stop-sharing` |
| Push Camera View to Players | More: Bring Players Here (gray while nobody watches) | `btn-push-cam` |
| Map (upload) | More: Change the Map, Choose a File | `btn-upload-map` |
| Campaign menu | More: Save or Open | |
| Export Scene JSON | Save or Open: Save Only This Map | `btn-export-json` |
| Import Scene / UVTT / Foundry | Save or Open: Open a Saved Table | `btn-import-json` |
| Save Full Campaign JSON | Save or Open, and Your Maps: Save the Whole Table | `btn-menu-save-campaign`, `btn-maps-save` |
| Load Sample Dungeon | First visit, Save or Open, and Change the Map | `btn-sample-map`, `insp-sample-btn` |
| Guildbinder | More: Back to Guildbinder | `link-guildbinder` |
| TV Mode, Fullscreen (players' pages) | More | `btn-tv-clean-mode`, `btn-fullscreen` |
| ? (shortcuts) | More: Keyboard Keys, and Help | `btn-shortcuts-help` |
| Inspector on / off | The tab on the page's edge. Phone: the dock opens the page, Close shuts it | `btn-toggle-inspector`, `btn-mobile-close-inspector` |
| Choose a name (room players) | The strap; phone: More (My Hero) | `btn-rp-name` |

## Your maps (the scene tabs)

| Before | Now | Id |
|---|---|---|
| Scene tabs, rename pencil, close | The map's name in the strap opens Your Maps (phone: More) | `scene-tabs-list` |
| New Scene | Your Maps, and More: New Map | `btn-new-scene` |
| Import Scene | Your Maps: Open a Saved Map | `btn-import-scene-tab` |
| Send to players, the Prepping pill, "1 of 2 ready" | A bar at the top of the map while Players see another one: Show Players | `btn-send-scene-live`, `prep-mode-pill`, `wr-ready` |
| Scroll arrows | Gone: the list scrolls | |

## Layers and tools (the rail)

A tool sets its layer. Keys 1 to 5 still choose one directly.

| Before | Now |
|---|---|
| Map & Grid layer | More: Change the Map, and Line Up the Grid |
| Token layer, Select tool | Move |
| Walls layer | Walls and Doors (phone: More) |
| Fog & Lighting layer | Light and Fog (phone: More) |
| Effects & Notes layer | More: Fire, Ice and Webs / Furniture and Carts / Notes |
| Tap-to-Move Path | More: Plan a Route; also on the Measure page |
| Pan | More: Slide the Map. Right button, Space and one finger still pan |
| Align to Grid | More: Line Up the Grid |
| Ruler | Measure (phone: More) |
| Ping | More: Point at Something. Players: Point |
| AoE Templates | More: Spell Shapes |
| Terrain | More: Fire, Ice and Webs |
| Annotate | More: Notes |
| Pencil | Draw and Mark (phone: More) |

New: with Move, tapping a door, a light, a note, a piece of furniture or a patch of fire opens its page. Tapping a token goes back to tokens.

## Settings of a tool

On the page for the DM; on the map for Players, on phones and while the page is hidden. Every size, shape, color and mode is there as before.

| Tool | Ids |
|---|---|
| Line Up the Grid: 1 by 1 to 5 by 5 | `align-squares-group`, `btn-exit-align` |
| Walls, lights, notes: words and Done | `btn-exit-draw` |
| Spell Shapes: shape, size, color, Clear All Shapes | `aoe-shape-group`, `aoe-size-group`, `aoe-color-group`, `btn-aoe-clear`, `btn-exit-aoe` |
| Fire, Ice and Webs: place or erase, nine kinds, circle or square, 5 to 30 ft, Undo, Clear | `terrain-mode-group`, `terrain-type-group`, `terrain-shape-group`, `terrain-size-group`, `btn-terrain-undo`, `btn-terrain-clear`, `btn-exit-terrain` |
| Draw and Mark: draw or erase, eight colors and any color, four widths, Undo, Clear | `draw-mode-group`, `draw-color-group`, `inp-draw-color`, `draw-size-group`, `btn-draw-undo`, `btn-draw-clear`, `btn-exit-brush` |
| Where Does the Party Start? | `btn-party-spot-cancel` |
| Plan a Route: Move, Undo, Cancel | `btn-touch-move-confirm`, `btn-touch-move-undo`, `btn-touch-move-cancel` |

## The bar at the bottom (the map dock)

| Before | Now | Id |
|---|---|---|
| Chat | Chat; opens Dice and Chat | `btn-toggle-chat` |
| Dice | Roll Dice; opens Dice and Chat | `btn-toggle-dice` |
| Init | Start a Fight. While one runs: End the Fight (asks first), and the strip at the top opens the whole order. Players: Turn Order | `btn-toggle-init`, `btn-end-fight` |
| Grid | DM: Line Up the Grid, "Show the squares". Players: More | `chk-grid-visible`, `btn-toggle-grid` |
| Snap | More: Snap to Squares, for the DM and for Players (a Player's is only their own). The DM's is also on Walls and Doors and in Line Up the Grid; all three are one setting | `btn-toggle-snap`, `chk-snap-walls`, `chk-snap-grid` |
| − and +, Fit | The same (phone: pinch, and More: Fit Map) | `btn-zoom-out`, `btn-zoom-in`, `btn-fit-map` |
| 100% | Measure page, and Change the Map, Zoom | `zoom-readout`, `insp-100-btn`, `insp-fit-btn` |
| Fold the bar | The same small arrow | `btn-dock-fold` |
| (new) | Undo: what Ctrl+Z does (phone: More) | `btn-undo` |

## Dice and Chat

One page. It no longer floats, so it has no handle to drag or stretch; the page's own width still changes by dragging its edge.

| Before | Now | Id |
|---|---|---|
| A die rolls at once | Pick a die, then Roll a d20 | `btn-dice-go` |
| 2d6 and other dice | Others: type 2d6 | `inp-dice-formula`, `btn-dice-roll` |
| Dis / Normal / Adv | Normal / Advantage / Disadvantage | `dice-adv-group` |
| Secret DM Roll | Only I can see this roll | `chk-dice-secret` |
| Past rolls, Clear | Others | `dice-log`, `btn-dice-clear` |
| Quick dice in the chat | Gone: the dice are on the same page | |
| Message, Send | The same | `inp-table-chat`, `btn-tchat-send` |
| Secret (chat) | Only for me | `chk-tchat-secret` |
| All / Chat / Rolls / Events, As: DM, Clear | Options | `tchat-filter-group`, `btn-tchat-speaker`, `btn-chat-clear` |
| ↓ Latest, ↻ on a roll | Newest, and the arrow on a roll | `btn-tchat-jump` |

## The fight (initiative)

| Before | Now | Id |
|---|---|---|
| Next | Next Turn, in the strip and in the full list | `btn-strip-next`, `btn-init-next` |
| Roll for initiative | Start a Fight picks everyone on the map if nobody is picked; then Roll for Initiative | `btn-init-roll-sel` |
| Roll the rest, Reroll all, Give XP, Clear | The full list: Roll the Rest, Reroll All, Give XP, End the Fight | `btn-init-roll-rest`, `btn-init-reroll`, `btn-init-xp`, `btn-init-clear` |
| Auto-roll for heroes | Roll for the heroes too | `chk-init-autoroll` |
| Type a number, roll again, remove, tap to find | The full list, on each row; a tap on a face in the strip also finds it | `init-list` |
| Co-DM: Roll for initiative, Next | The full list | `btn-init-roll-codm`, `btn-init-next-codm` |

## A token

Pick it on the map or under On the Map. The small bar beside a token shows for Players and Co-DMs, and for the DM only while the page is closed.

| Before | Now | Id |
|---|---|---|
| −5 −1 +1 +5, Full, exact HP, Max HP | Exact Hit Points | `tok-hp`, `tok-max-hp`, `btn-hp-full` |
| (new) | How much? with Damage and Heal | `tok-amt`, `btn-tok-dmg`, `btn-tok-heal` |
| Status effects | What's Happening to It: four, then "More" | |
| Hide from Players, Init | The two buttons at the bottom of the page | `btn-tok-toggle-hidden` |
| Light preset, bright, dim, darkvision, vision, magical darkness | Light and Sight | `tok-light-preset`, `tok-bright`, `tok-dim`, `tok-darkvision`, `chk-tok-vision`, `chk-tok-dark-sight` |
| Preview Selected Vision | Light and Sight: Show me how far it sees (now off until asked for) | `chk-vision-rings` |
| Name, type, size, portrait, initials, ring color | Picture, Name and Size | `tok-name`, `tok-type`, `tok-size`, `btn-tok-avatar`, `btn-tok-avatar-clear`, `inp-tok-avatar-url`, `btn-tok-avatar-url`, `tok-label`, `inp-tok-color` |
| Copy, Duplicate, Delete, Add to Monster Set | Copy or Delete | `btn-tok-copy`, `btn-tok-dup`, `btn-tok-del`, `btn-tok-add-to-set` |
| Deselect ✕ | Move in the rail, Esc, or a tap on an empty spot | |
| Hide button in the roster | The token's page; a hidden token keeps a button in the list | |
| Give temp HP (Herobinder heroes) | Under Hit Points | `tok-cf-temp`, `btn-tok-cf-temp` |
| Several picked | The page: copy, duplicate, hide, show, keep as a set, delete | |

## Add a Hero or Monster (spawn and roster)

| Before | Now | Id |
|---|---|---|
| + Player, + Monster, + Custom Portrait | New Hero, New Monster, Start from a Picture | `btn-add-player`, `btn-add-monster`, `btn-add-custom-portrait` |
| (new) | Your Party: Add, Add All, and On this map (picks that hero). Above New Hero, only with a party | |
| Copy Party, Paste | Copy the Party, Paste What You Copied | `btn-copy-party`, `btn-paste-tokens` |
| 5e Bestiary: search, number, + Map, + Set | Pick from … Monsters | `btn-toggle-bestiary`, `inp-bestiary-search`, `inp-bestiary-qty`, `sel-bestiary-target-set` |
| Monster sets: new, rename, delete, add, edit, deploy, deploy hidden, export, import | Monster Sets | `btn-toggle-msets`, `inp-mset-name`, `btn-mset-new`, `btn-mset-export`, `btn-mset-import` |
| Undo button in the roster | Undo in the bottom bar | |

## Walls and Doors

| Before | Now | Id |
|---|---|---|
| Wall, Door, Clear Window, Opaque Window, Secret Door, Invisible Wall | Wall, Door, Window, Shuttered Window, Secret Door, Unseen Wall | |
| Select / Move | Move or Delete a Wall: Pick a Wall | `btn-obs-select` |
| Selected segment: kind, open, lock, secret, thickness, delete | The same part, at the top of the page | `obs-type-sel`, `btn-sel-door-open`, `btn-sel-door-lock`, `btn-sel-door-secret`, `rng-sel-obs-thick`, `btn-del-obs`, `btn-deselect-obs` |
| Doors, windows: open, lock, secret, delete | Doors on This Map, Windows on This Map | |
| UVTT import, auto-trace | Find the Walls for Me | `btn-import-uvtt`, `rng-wall-thresh`, `chk-trace-replace`, `btn-auto-trace-walls` |
| Thickness | How Thick They Are | `rng-wall-thick`, `rng-door-thick`, `rng-win-thick`, `btn-reset-thickness` |
| Collision, walls on every layer, reset sample, clear all | More about Walls (walls no longer show with every tool until asked for; Reset Sample Walls only on the Sunken Keep) | `chk-wall-collision`, `chk-walls-always`, `btn-seed-walls`, `btn-clear-walls` |

## Light and Fog

| Before | Now | Id |
|---|---|---|
| Light fixtures: preset, place, select, on, delete, name, feet, tint | Torches and Other Lights | `sel-light-preset`, `btn-place-light`, `btn-select-light`, `lit-name`, `lit-bright`, `lit-dim`, `inp-lit-color`, `btn-lit-toggle`, `btn-lit-del`, `btn-deselect-light` |
| Reveal Map, Draw Fog, brush, polygon, brush size, Reset Fog | Show or Hide Parts Yourself | `btn-fog-reveal`, `btn-fog-hide`, `rng-fog-brush`, `btn-reset-fog` |
| Mood tint, preview as player, overlay strength | Mood and My View | `chk-preview-player`, `rng-dm-fog-op` |

## The map and the grid

| Before | Now | Id |
|---|---|---|
| Upload zone, URL, video play or pause, undo map | Change the Map | `inp-map-url`, `btn-load-map-url`, `btn-toggle-video`, `insp-undo-map-btn`, `btn-dismiss-url-note` |
| Rotate | Turn the Map | `btn-rotate-ccw`, `btn-rotate-cw`, `btn-rotate-180` |
| Map properties, camera | About This Map, Zoom | |
| Align, cell size, offsets, reset | Line Up the Grid, and Exact Numbers | `btn-start-align`, `num-cell-size`, `rng-cell-size`, `num-offset-x`, `rng-offset-x`, `num-offset-y`, `rng-offset-y`, `btn-reset-grid` |
| Opacity, color | Color and Strength | `rng-grid-opacity`, `inp-grid-color` |
| Highlight hovered cell | Light up the square under my pointer | `chk-hover-cell` |

## Fire, furniture and notes

| Before | Now | Id |
|---|---|---|
| Props: built-in, upload, URL, list, clear | Furniture and Carts | `btn-upload-prop`, `inp-prop-url`, `btn-add-prop-url`, `btn-clear-all-props` |
| Selected prop: name, size, keep shape, rotation, opacity, hidden, duplicate, delete | At the top of that page | `inp-prop-name`, `num-prop-w`, `num-prop-h`, `chk-prop-lock-ar`, `rng-prop-rot`, `btn-prop-rot-0`, `rng-prop-opacity`, `chk-prop-hidden`, `btn-prop-dup`, `btn-prop-del`, `btn-deselect-prop` |
| Place effect with an exact radius | Fire, Ice and Webs: An Exact Size | `sel-new-fx-shape`, `num-new-fx-rad`, `btn-tool-place-fx`, `btn-fx-select`, `btn-clear-all-fx` |
| Selected effect: kind, shape, radius, opacity, tint, label, hidden, exceptions, delete | At the top of that page | `sel-fx-type`, `sel-fx-shape`, `num-fx-radius`, `rng-fx-opacity`, `inp-fx-color`, `inp-fx-label`, `chk-fx-hidden`, `btn-fx-delete`, `btn-deselect-fx` |
| + Text Box, + DM Label, + Center | Notes: New Note, Only for Me, Put One in the Middle | `btn-tool-place-note`, `btn-tool-place-dm-label`, `btn-quick-add-note`, `btn-clear-all-notes` |
| Default style, font size, visible to players | How New Notes Look | `sel-new-note-style`, `num-new-note-size`, `chk-new-note-players` |
| Maps folder | Notes That Open a Map | `btn-lfm-pick`, `btn-lfm-rescan`, `btn-lfm-unlink`, `btn-lfm-reconnect` |
| Selected label: text, link, font, look, size, color, visible, through fog, delete | At the top of that page | `txt-note-body`, `sel-note-link-type`, `inp-note-link-target`, `sel-note-font`, `sel-note-style`, `num-note-size`, `inp-note-color`, `chk-note-players`, `chk-note-fog`, `btn-note-delete`, `btn-deselect-note`, `btn-note-open-link` |

## The page itself

| Before | Now | Id |
|---|---|---|
| Collapse or expand all cards | Help, an answer with its button: Open or Close Every Part | `btn-inspector-toggle-all` |
| Reset card order | Help, an answer with its button: Put the Parts Back in Order | `btn-inspector-reset-layout` |
| Drag a card to reorder | Drag its title | |
| Drag the page's edge, double-click to reset | The same | `inspector-resizer` |
| New: an x on messages, the undo message, the phone's next step, the start screen and the name window | Esc does the same | `btn-toast-hide`, `btn-undo-hide` |
| New: a panel that scrolls shows an arrow while there is more below | Bottom of the panel; a tap shows the next part | |
| Phone sheet: drag or tap the handle | The same | `sheet-grab` |
| Shortcut hint bar | Help: Move people and slide the map | |
| Tutorial | The start screen (Learn by Playing, or Do the Tutorial), Help, and once a note on a first own map | `fv-learn`, `fv-just`, `btn-help-tutorial`, `btn-practice-back` |
| Help | A search over answers with Show Me, for the DM (rail, More on a phone) and for Players (More) | `help-search`, `btn-help-clear` |
| Quick Start strip | The open book of the first visit, and Getting Ready (Hide; Help brings it back) | `first-visit`, `btn-hide-steps`, `btn-show-steps` |
| Screen, world and cell position | Measure page | `hud-screen`, `hud-world`, `hud-grid` |
| Tooltips on the rail | Gone: every tool has its name | |

## Campaigns (new, December 2026; only on the DM's page)

| What | Where | Id |
|---|---|---|
| New Campaign, or Your Campaigns (See Them) once there are any | The start screen, first under Or Bring Your Own | `btn-fv-campaigns` |
| Start a Campaign Instead | Getting Ready, under Choose a Map, while no campaign is open | |
| Make This Table a Campaign | More, while no campaign is open. With no campaigns yet also on the Campaign button's page, when the table has something on it | `btn-make-campaign` |
| Campaign | The tool bar, always (not on the practice map): to the prep screen, or without a campaign to Your Campaigns (was in More) | `btn-rail-campaign` |
| New Campaign, Open a File | Your Campaigns, above the list | |
| Save Campaign, Go to the Map, Close | The strap of the campaign's page. Save or Open says Save Campaign too while one is open | `btn-camp-save`, `btn-camp-map`, `btn-camp-close` |
| Help | The strap of every campaign page (only the icon on a phone): How This Works again, or away. Close is gone on a phone while a campaign is open: Go to the Map does the same | `btn-camp-help` |
| How This Works: a few steps, Search All Help, and an x | Under the heading of every campaign page | |
| When it was last saved to a file | The strap; a narrow screen: a card on Next Session | `camp-sign` |
| Add a Hero (name, picture, map, Bring One from Herobinder); Remove on each hero, with Undo; Place (From Herobinder); Put Back and Delete Notes (No Longer in the Party) | The campaign's Party page | |
| Next Session, Maps, Party | The dividers: left on a computer, on top on a phone | `camp-tabs` |
| Maps: Next Time, Rename, Delete, Set Up the Map (was Open; also on Next Session) | A row for each map | |
| Choose a File, Empty Grid | Maps, Add a Map. The page stays open; what it says about the new map has an x (while a file is read, the x stops it) | `camp-map-input` |
| Back to the Campaign, with an x | The strap, once a map was opened with Set Up the Map | `camp-return`, `btn-camp-return`, `btn-camp-return-hide` |
| First Steps: Add a Map, Add Monsters, Prepare a Fight, with an x | Next Session, until the campaign has all three | |
| What a campaign has to say (other tab, full browser, reminder) | A slip at the bottom, with an x | `camp-note`, `btn-camp-note-hide` |

## Windows

They kept their fields and buttons: Online Room (host, join, Herobinder, Co-DM, links, tavern extras), Keyboard Keys, rename and questions, notes, the name window, Give XP, darts, two DM tabs, room lost.

## Keyboard

As before, and X Snap to Squares. On a computer each key shows beside its name. V Move, P route, R measure, Q or Ctrl point, T spell shapes, E fire and ice, A notes, B draw, H slide, G grid, W I D S N M walls and doors, O and L open and lock the picked door, 1 to 5 layers, C Dice and Chat, 0 + − zoom, ? the list, Ctrl+Z, C, V, A, Del, arrows, Shift, Space, Enter, Esc.

## Monsters of a campaign (new, December 2026; only on the DM's page)

| What | Where | Id |
|---|---|---|
| Monsters | A tab of the campaign's page, between Next Session and Maps. Prepared fights also show on Next Session, once their map is picked | |
| Find yours, or any of 322 (also in a fight): yours, Show All, From the Free Rules with Add, See All, Start from Nothing | Monsters, Prepare a Fight | |
| The groups, New Group, Choose Monsters (who is in the open group), Place, Prepare a Fight (one of each), Rename Group, Delete Group | Monsters | |
| Your Campaign: Place for fights and groups, See All, Pick a Monster, Add a Monster | Add a Hero or Monster, with a campaign open | |
| Place, on a monster or a fight | Monsters, Next Session, and the fight's own page: goes to the map | |
| Delete, on a fight (a bin where there is little room) | Monsters and Next Session, before Place; asks first | |
| Prepare a Fight, Bring In (a monster set) | Monsters | |
| Add a Monster: Find one of 322, kind, Challenge, Add on each row and on the card (was Add as It Is), Change a Copy, Close, Read all of it, Start from Nothing, Done | Monsters, Add a Monster | |
| A monster's name, numbers, Monster or Boss, Change (size, kind, groups), Change Picture, attacks, powers, More, Notes for Me, Take It Out of the Campaign | Tap a monster in the list | |
| Attack, Power, Legendary Actions, More, Notes for Me, Size Kind and Groups | Windows over that page, one at a time | |
| A fight's name, who is in it, map, what to remember, hidden at first, Delete This Fight | Prepare a Fight, or tap a fight | |
| Stop placing; Find a monster or a fight; Left to Place; how many of each (− and +); Hidden from Players until I show them; One at a Time, and then Place the Rest; Stop | The page on the right while placing. Campaign is lit in the tool bar | `btn-place-close`, `place-page`, `place-tip` |
| Reminder at some hit points, Legendary Actions, Legendary Resistance, uses of a day, Roll for It, Attacks, All Its Numbers, New Day | The page of a placed monster, under its hit points | |
| Pick from 335 Monsters | Add a Hero or Monster, as before; it was 67 | `btn-toggle-bestiary` |
