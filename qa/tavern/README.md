# The tavern picture

The Waiting Room's picture is a 3D scene seen from above, made with code only (no outside pictures or models).

    python3 textures.py                         # rug.png and dart.png, in this folder (needs numpy, Pillow)
    python scene.py -- 1 24 full.png            # Python 3.13 with `pip install bpy`; add 0,0,700,460 for a part
    python3 bake.py full.png ../../index.html   # adds the squares and puts the picture in TAVERN_ART

Positions are in map px and must match `WaitingRoom.TAVERN` in `index.html` (what players can tap, the door, the window).
