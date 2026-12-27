#!/usr/bin/env sh
# Rebuild the vendored optional browser renderer. No runtime package install required.
set -eu
root="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
npm install --prefix "$tmp" --no-audit --no-fund three@0.188.0 esbuild@0.28.2
cat >"$tmp/entry.js" <<'JS'
export { WebGLRenderer, Scene, OrthographicCamera, Group, Box3, Vector3, Color, AmbientLight, HemisphereLight, DirectionalLight, AnimationMixer, LoopOnce, LoopRepeat, Mesh, MeshBasicMaterial, CircleGeometry, Texture, CanvasTexture, SRGBColorSpace, ACESFilmicToneMapping, MathUtils } from 'three';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
JS
"$tmp/node_modules/.bin/esbuild" "$tmp/entry.js" --bundle --minify --format=esm --legal-comments=inline --outfile="$root/apps/web/vendor/three-bundle.js"
cp "$tmp/node_modules/three/LICENSE" "$root/apps/web/vendor/THREE-LICENSE.txt"
