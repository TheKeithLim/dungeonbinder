# Bright, Dim and Dark must look different

Approved by the owner on 29 December 2026. `png/light-dm.jpg` and `png/light-player.jpg`: today beside the new look. `light.patch` is the trial they show, made on 73953fd: take its values, improve its code where you can. Its own commit, any time after your current step.

## What was wrong
- A hero with darkvision (the default) sees dim light as bright. That's the right rule, but the picture followed it, so Dim looked like Bright (for the DM exactly the same).
- For the DM, Dark was hardly darker, and darkvision laid a pale grey haze over it.
- `lightTintCanvas` is added onto the map ("lighter"), so a torch in Dim or Dark made the floor about 40% brighter than Bright, with twice the saturation.

## What it should do
Split how light it *is* from who can *see*. Everything outside bright light gets a cool dark veil, whoever looks: for Players inside what they see, for the DM over the whole map, lighter in dim light than in the dark. Light brings the map back to about its Bright look with a slight warm tone, never above it.

Measured on the same floor spot (0 to 255), Bright 72: DM Dim about 43, DM Dark 23 to 34, torch about 74; Player Dim 43 to 47, darkvision in the dark about 40 and grey.

## Must not change
- Who sees what: `getVisibilityAt`, token, door and effect visibility, explored memory, what is sent. Only pixels' color changes. Nothing black for a Player today may show anything.
- Bright itself, saved data, the mood tint, Magical Darkness, the DM's own reveal and hide. An area the DM revealed by hand still shows clearly to Players: check it in Dim and Dark, the trial's veil may dim it too much.
- Speed: no slower while dragging a token with a torch, or on a moving map (the Player picture is composed every frame there). The trial adds one canvas pass; skip it in Bright.

## Checks
A test that fails on the old code: per mode, with and without darkvision and with and without a torch, DM and Player: Bright > Dim > Dark by a clear step where no light falls, and lit floor within 10% of Bright, saturation too. Also a light with its own color, the TV, and a custom map picture. Screenshots of each.
