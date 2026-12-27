# Biscuit (original articulated 3D puppy)

The puppy was designed specifically for Pet Cursor Studio. Every mesh, material,
joint motion and studio preview is created from the procedural Blender source
in `scripts/build_puppy.py`. No source models, images, stock animations or
proprietary character artwork are incorporated.

Rebuild with Blender 4.3+:

```sh
blender -b -t 4 --python scripts/build_puppy.py
# Optional Pillow conversion for the lightweight poster:
python - <<'PYCODE'
from PIL import Image
im = Image.open("apps/web/assets/puppy-render.png").convert("RGBA")
x0, y0, x1, y1 = im.getchannel("A").getbbox()
n = max(x1 - x0, y1 - y0) + 50
x, y = (x0 + x1)//2 - n//2, (y0 + y1)//2 - n//2
im.crop((x, y, x+n, y+n)).save("apps/web/assets/puppy.webp", quality=91, method=6)
PYCODE
```

The single binary glTF is oriented +Y up, +Z forward. Its pivot is at floor
height, with no embedded lights, cameras, images or external resources.
The exported GLB is <400 KB, with 16,452 triangles, 38 mesh objects and nine animation clips. Every action keys the actual head, ears, eyes, tail and/or limbs rather than
only transforming the whole model. Animation clips are case-sensitive:

- Idle, Walk, Run, Hop
- Sleep, Shake, Scroll, Perch, Surprise

Runtime customization:
- **Coat**: primary cinnamon color (safe to recolor);
- **Cream**, **Ear**, **InnerEar**: secondary sculpted markings;
- **EyeRing**: independently hideable ring meshes `Ring_L`, `Ring_R`;
- **Eye**, **Catchlight**, **Nose**, **Mouth**, **Collar**, **Tag**: accent materials.

`puppy.webp` is the transparent original studio-rendered poster, for a
low-power or reduced-motion mode. It is not the interactive 3D mesh.

MIT licensed together with the repository.
