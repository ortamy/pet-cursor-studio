# Pet Cursor Studio

Five small, original animated SVG companions that follow your pointer. A dependency-free web widget plus a live playground for creating and sharing your own pet styles.

**[Open the playground](https://ortamy.github.io/pet-cursor-studio/)** · **[Try the embed example](https://ortamy.github.io/pet-cursor-studio/examples/)** · MIT

## Meet the pets

| Pet | Pack |
| --- | --- |
| Cat | Cats |
| Dog | Dogs |
| Spider | Spiders |
| Bunny | Small pets |
| Fox | Wild |

Every rig is drawn with original SVG geometry in `packages/core`. No downloaded artwork, brand assets, third-party animation libraries or remote AI services.

## Motion

Move (velocity tilt), click (hop/blink), scroll, shake, rest/sleep, perch, and shortcut/media-key reactions. All motion is driven by a single requestAnimationFrame loop per instance, targeting smooth 60 fps; actual device frame rates vary. Reduced motion respects the user’s system setting. Text fields and interactive controls preserve the native cursor.

Media keys react only when the focused browser exposes the corresponding KeyboardEvent. This is a web widget, **not** an OS-wide mouse replacement. Desktop overlay support is a roadmap item, not part of v1.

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
apps/web/        # responsive live playground and support config
examples/        # standalone embedding example
tests/           # zero-dependency regression tests
scripts/         # local static server
```

## Screenshots & GIFs

- Playground screenshot: add an original capture under `docs/playground.png`.
- Motion demo: add an original recording under `docs/motion.gif`.

The live playground is the interactive reference.

## Support the project

If you like it, [open the support section](https://ortamy.github.io/pet-cursor-studio/apps/web/#support) on the landing page.

The optional Buy Me a Coffee integration uses the single `BMC_SLUG` value in [`apps/web/config.js`](apps/web/config.js). Leave it empty until the maintainer owns a real account. The site does not send a donation or link to a fabricated account. When a valid handle is configured, the header/footer support links open Buy Me a Coffee; the README points to the same support section.

## License

[MIT](LICENSE). Code and original artwork in this repository are licensed under MIT. Contributions are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).
