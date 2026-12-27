# Pet Cursor Studio

Meet Biscuit, a completely original animated 3D puppy, and five lightweight SVG companions. A live playground, dependency-free SVG web widget, and experimental desktop overlay. No copied character art, telemetry or paid APIs.

**[Open the playground](https://ortamy.github.io/pet-cursor-studio/)** · **[Try the embed example](https://ortamy.github.io/pet-cursor-studio/examples/)** · MIT

## Meet the pets

| Pet | Pack |
| --- | --- |
| Cat | Cats |
| Dog | Dogs |
| Spider | Spiders |
| Bunny | Small pets |
| Fox | Wild |

The vector rigs are authored in `packages/core`. The optional original puppy is modeled and animated in Blender, exported to GLB, and rendered with a local, lazily loaded MIT-licensed Three.js bundle. [Model details](apps/web/assets/README.md).

## Motion

Move (velocity tilt), click (hop/blink), scroll, shake, rest/sleep, perch, and shortcut/media-key reactions. All motion is driven by a single requestAnimationFrame loop per instance, targeting smooth 60 fps; actual device frame rates vary. Reduced motion respects the user’s system setting. Text fields and interactive controls preserve the native cursor.

Media keys react only when the focused browser exposes the corresponding KeyboardEvent. The web stage activates on hover, shows a separate exact click marker, and uses skeletal/part animation for Biscuit. On unsupported GPUs the SVG puppy is used instead. The lightweight embed keeps the original SVG modes.

## Desktop preview

[Windows, Intel/Apple Silicon macOS and Linux releases](https://github.com/ortamy/pet-cursor-studio/releases) appear when platform builds succeed. The desktop app follows the native pointer through a click-through overlay, not a system-wide cursor replacement. It does not capture global keyboard, mouse clicks, scroll or volume keys. Linux X11 only; unsigned/notarization limitations and source build instructions are in [apps/desktop/README.md](apps/desktop/README.md).

## Run locally

Node.js 20+ is the only development requirement.

```bash
git clone https://github.com/ortamy/pet-cursor-studio.git
cd pet-cursor-studio
npm run dev
# Open http://127.0.0.1:4173/
npm test
```

Open the playground, choose a pet, move the pointer, click a state, try a perch, and customize color, size, outline, eye ring and shading. Export a JSON pack to keep your settings; import it to restore them.

## Embed in a site

Copy the `packages/core` folder to your web project (e.g. as `/vendor/pet-cursor/`), then add:

```html
<section id="pet-area" style="position: relative; min-height: 240px">
  Move your mouse in this area.
  <div data-perch>Perch here</div>
</section>

<script type="module">
  import { createPetCursor } from '/vendor/pet-cursor/index.js';
  const cursor = createPetCursor({
    root: document.querySelector('#pet-area'),
    config: { petId: 'cat', color: '#d89a73', size: 72 }
  });
  // cursor.update({ petId: 'fox' });
  // cursor.preview('rest');
  // cursor.destroy(); // unsubscribe from listeners and remove overlay
</script>
```

A local working example is in `examples/index.html`. The live playground uses the same core module.

## Pack format

```json
{
  "version": 1,
  "config": {
    "petId": "cat",
    "color": "#d89a73",
    "size": 72,
    "outline": 2,
    "eyeRing": true,
    "shading": true,
    "enabled": true
  }
}
```

Use the exported `exportPack(config)` and `importPack(json)` helpers for canonical portable packs. Data is validated, never treated as executable HTML or SVG. New original rigs can be added by extending the core registry/renderer and its tests.

## Project map

```
packages/core/   # SVG rigs, configuration, animation and public API
apps/web/        # live 3D/SVG stage, optional bundled Three.js, support config
apps/desktop/    # experimental Electron overlay, platform build scripts
examples/        # standalone embedding example
tests/           # zero-dependency regression tests
scripts/         # local static server, original Blender generator, vendor rebuild
```

## Screenshots & GIFs

![Original Biscuit puppy](apps/web/assets/puppy.webp)

- Playground screenshot: see the [live playground](https://ortamy.github.io/pet-cursor-studio/).
- Motion demo: add an original recording under `docs/motion.gif`.

The live playground is the interactive reference.

## Support the project

If you like it, [open the support section](https://ortamy.github.io/pet-cursor-studio/apps/web/#support) on the landing page.

The optional Buy Me a Coffee integration uses the single `BMC_SLUG` value in [`apps/web/config.js`](apps/web/config.js). Leave it empty until the maintainer owns a real account. The site does not send a donation or link to a fabricated account. When a valid handle is configured, the header/footer support links open Buy Me a Coffee; the README points to the same support section.

## License

[MIT](LICENSE). Project code and original artwork are licensed under MIT. Vendored Three.js retains its own MIT copyright and [license](apps/web/vendor/THREE-LICENSE.txt). Contributions are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).
