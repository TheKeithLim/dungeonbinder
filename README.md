# Dungeonbinder

(Repository name: `dungeonbinder`. The app was called ArcaneTable until 2026-12.)

A self-contained, single-file **D&D 5e Virtual Tabletop** built with HTML5 Canvas and vanilla JavaScript — zero build tools or backend servers required.

## Live App
- Live: `https://thekeithlim.github.io/dungeonbinder/`
- Preview: `https://thekeithlim.github.io/dungeonbinder/preview/`

The app works from any repository name: the deploy workflow and the app use only relative paths and the page's own address.

## Key Features
- **Map Import & Strictly Square 5ft Grid**: Upload PNG/JPG/WebP battlemaps (or `.dd2vtt` / `.uvtt` Universal VTT files) with a built-in sample dungeon, *The Sunken Keep* (on the first visit, or More Tools > Change the Map), and drag-box **Line Up the Grid**.
- **Tokens, Waypoints & DMG 5/10/5 Ruler**: Player and monster tokens (`1×1`–`4×4`) with avatars, HP bars, status effects, 5e vision/light/Darkvision, waypoint movement, and alternating 5/10/5 diagonal distance measurement. Squares entered inside a **Difficult Terrain** ground effect count double in the ruler and token-move readouts.
- **Textured Walls, Doors & Windows**: Vector walls, lockable oak/iron doors, clear glass windows (openable like transparent doors), and opaque shuttered windows with adjustable thickness and auto-carving.
- **2D Raycasting, Shared Lighting & 3-Tier Fog of War**: Real-time line of sight, global Bright Light vs. Darkness, shared light sources + map light fixtures, grayscale Darkvision, and DM Reveal Map / Draw Fog / Reset Fog tools (brush & polygon).
- **Campaigns**: keep several tables side by side, each with its maps, party and notes for the next session. They stay in the browser, and each one can be saved to a file as a backup or to move it to another device.
- **Several Maps & Dual-Screen / Online Sync**: a list of maps (while the DM prepares another one, a bar says which map Players still see), local **Player TV** pop-out, WebRTC **Online Rooms** (1-click Join Links for phones/tablets/laptops), portable **JSON Session / Campaign** export & import, and **Co-DMs** chosen from the room's players. The DM table is **autosaved every 2 minutes** in the browser (IndexedDB) and offered back with *Carry On from Last Time?* on the next load.

- **Herobinder heroes**: link hero tokens to their Herobinder character sheets. HP, conditions and initiative follow the sheet, and players can join the Online Room from their sheet.
- **Waiting Room**: players who join while the DM prepares wait in a tavern where they can walk around, open a door, tap things and say they're ready.
- **Layout**: a green leather strap with a row of tools, a paper page that shows only what the open tool needs, and a bottom bar for dice, chat, undo, the fight and zoom. On phones the tools sit at the bottom and the page is a sheet that slides up. A first visit offers the sample, your own map, an empty grid or a saved table, and *Getting Ready* ticks off the first three steps.

## Preview builds keep separate saves
The live site, `/preview/` and `/pr-N/` share one browser origin. Builds served from `/preview/` or `/pr-N/` store their autosave, monster sets, chat log, preferences, Player TV sync channel and Player TV window under their own names (suffix `__preview` or `__pr-N`), so testing a preview can't overwrite the live campaign. The live site keeps its original names. To test a preview with a real campaign, use **Save the Whole Table** on live and load the file in the preview.

Tests: `node --test tests/storage-scope.test.js` (no dependencies).

## Pictures and fonts
Everything is embedded in `index.html`.

- Isaura: *Joan of Arc* by John Everett Millais, 1865. Tamsin: *The Cardsharps* by Caravaggio, about 1594. The Goblin Boss and the Ogre: trolls by John Bauer. All public domain.
- The Sunken Keep map and the leather, paper and wood were made for Guildbinder.
- Monsters: this work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC, available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License, https://creativecommons.org/licenses/by/4.0/legalcode. Changes: the numbers are kept in a table, a few of them put into our own words (`qa/srd/`). The text comes from the npm package `@opencharacter/5e-srd-5.1` (CC BY 4.0).
- Fonts: Grenze Gotisch, Spectral and Barlow Semi Condensed, under the SIL Open Font License.
