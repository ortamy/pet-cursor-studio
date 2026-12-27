import { renderPet } from '../shared/core/index.js';
const canvas = document.querySelector('#puppy');
const fallback = document.querySelector('#fallback');
const config = { petId: 'dog', color: '#d7ab82', size: 144, outline: 2, eyeRing: true, shading: true, enabled: true };
const motionPref = matchMedia('(prefers-reduced-motion: reduce)');
let latest = { state: 'rest', vx: 0, vy: 0, direction: {x:1,y:0}, dt:1/60, reduced: false, size:144 };
let puppy, rendererHealthy = false, frame = 0, lastTime = 0, lastState = '', stateSince = performance.now();
fallback.innerHTML = renderPet('dog', config);

function wake() { if (!frame && !document.hidden) frame = requestAnimationFrame(draw); }
function showFallback() {
  rendererHealthy = false;
  canvas.hidden = true;
  fallback.hidden = false;
}
function draw(now) {
  frame = 0;
  if (document.hidden) { lastTime = 0; return; }
  if (latest.state !== lastState) { lastState = latest.state; stateSince = now; }
  const reduced = latest.reduced || motionPref.matches;
  const dt = lastTime ? Math.min(now-lastTime, 66) : 16;
  lastTime = now;
  if (rendererHealthy) {
    try {
      puppy.render({
        state: reduced ? 'rest' : latest.state,
        vx: reduced ? 0 : latest.vx, vy: reduced ? 0 : latest.vy,
        config: { ...config, size: latest.size }, dt, displaySize: latest.size,
        mode: 'cursor', heading: Math.atan2(latest.direction.x, latest.direction.y),
        reduced, elapsed: now-stateSince
      });
    } catch { showFallback(); }
  }
  if (!rendererHealthy) {
    const moving = !reduced && (latest.state === 'move' || latest.state === 'run');
    const tilt = reduced ? 0 : Math.min(Math.max(latest.vx * .012, -10), 10);
    const bounce = moving ? Math.sin(now/(latest.state === 'run' ? 60 : 95)) * 4 : 0;
    const breathe = reduced ? 1 : 1 + Math.sin(now/450)*.02;
    fallback.style.transform = `translateY(${bounce}px) rotate(${tilt}deg) scaleY(${breathe})`;
    const eyes = fallback.querySelector('[data-pet-eyes]');
    if (eyes) eyes.style.transform = latest.state === 'rest' && !reduced ? 'scaleY(.18)' : '';
  }
  // Desktop can be hidden while paused; no permanent animation then.
  if (!reduced) wake();
}
const unsubscribe = window.petDesktop.subscribe(packet => { latest = packet; wake(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0; lastTime = 0; }
  else wake();
});
motionPref.addEventListener('change', wake);
window.addEventListener('pagehide', () => { unsubscribe(); puppy?.dispose?.(); });
canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); showFallback(); });

// Original model uses the same local renderer and asset as the browser edition.
// It is optional; a GPU failure or incomplete source checkout is never fatal.
try {
  const { createPuppyRenderer } = await import('../shared/web/puppy-renderer.js');
  puppy = await createPuppyRenderer({ canvas });
  if (puppy && typeof puppy.render === 'function') {
    rendererHealthy = true; canvas.hidden = false; fallback.hidden = true;
  }
} catch { showFallback(); }
wake();
