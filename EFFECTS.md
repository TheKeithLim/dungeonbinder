# Terrain effects and objects: new pictures

Approved by the owner on 29 December 2026. This replaces "Not in this job" in BRIEF.md. Do it as its own commit after the three steps, or earlier if you're in that code anyway. `png/terrain-effects.jpg` and `png/objects.jpg` show today's picture beside the new one. Use the files as they are; don't recompress.

## Terrain effects (`art/effects/`, 384 by 384)
Swap all nine in `EFFECT_TEXTURES`. They're drawn for today's size (`drawR = r * 1.08`), so the area's edge stays at the radius.
- **Turning:** they're lit from the top left. Acid, ice, grease, rubble and fire: replace the free random angle with at most 20 degrees either way, from the seed. Web, fog, darkness and rune may turn as today.
- **Movement stays, but natural.** Fire: keep the flicker and sparks, drop the second picture that turns the other way. Acid: the bright green rings become small dull bubbles, or go. Ice: fewer, fainter glints, no star shapes. Grease: no violet and blue sheen; a faint warm grey one. Fog and darkness drift as today. Respect reduced motion if the app does.
- **Rune is now pale blue.** Change the default colors of the presets to fit the new pictures. Effects already on a table carry the old default color: those must not get a color wash, so treat the old and the new default alike.
- **Darkness, for Players:** still fully opaque from inside its area exactly as today, edge included; only change the purple edge to a neutral near-black. No pixel may show through that doesn't today. Same for every other rule about who sees which effect.
- A DM's own chosen color keeps tinting, square shapes still clip.

## Objects (`art/objects/`)
Swap the eight pictures in `getBuiltInPresets`. Sizes in squares stay, except the horse: h 0.86 (was 0.64), to match its picture.
- A placed object has its picture stored in the save. **Don't change objects that are already on a table**: they keep their old picture and size.

## Checks
Screenshots of all nine effects and eight objects on the new sample map, DM and Player, round and square, at 5, 10 and 20 ft; an old save with one of each loads unchanged; frame time with twenty effects is no worse than before.
