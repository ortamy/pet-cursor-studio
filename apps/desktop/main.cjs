'use strict';
const { app, BrowserWindow, dialog, Menu, nativeImage, powerMonitor, protocol, screen, session, Tray } = require('electron');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { advance, equalBounds } = require('./motion.cjs');

const SCHEME = 'pet-local';
const BASE = SCHEME + '://desktop';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ktx2': 'image/ktx2'
};
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self'; worker-src 'none'; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'";
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);

// This companion is deliberately single-instance and does not start at login.
let overlay, tray, timer, latest, renderedBounds;
let manuallyPaused = false, suspended = false, ready = false, ending = false;
let size = 144, reduceMotion = false;

const hasLock = app.requestSingleInstanceLock();
if (!hasLock) app.quit();
else {
  app.on('second-instance', () => { if (ready) setPaused(!manuallyPaused); });
  app.whenReady().then(start).catch(error => {
    dialog.showErrorBox('Pet Cursor Studio', 'The desktop companion could not start.\n' + error.message);
    app.quit();
  });
}

async function registerLocalFiles() {
  await protocol.handle(SCHEME, async request => {
    // Whitelist only read-only packaged assets. Do not serve anything from the host filesystem.
    if (request.method !== 'GET') return new Response(null, { status: 405 });
    let uri;
    try { uri = new URL(request.url); } catch { return new Response(null, { status: 400 }); }
    if (uri.hostname !== 'desktop' || uri.port || uri.username || uri.password) return new Response(null, { status: 403 });
    let relative;
    try { relative = decodeURIComponent(uri.pathname).replace(/^\/+/, ''); } catch { return new Response(null, { status: 400 }); }
    if (!/^(renderer|shared)\/[a-zA-Z0-9_.\/-]+$/.test(relative) || relative.split('/').some(part => part === '..' || part === '.' || part === '')) return new Response(null, { status: 403 });
    const extension = path.extname(relative).toLowerCase();
    if (!MIME[extension]) return new Response(null, { status: 404 });
    const file = path.resolve(app.getAppPath(), relative);
    try {
      return new Response(await readFile(file), {
        status: 200,
        headers: { 'Content-Type': MIME[extension], 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff' }
      });
    } catch { return new Response(null, { status: 404 }); }
  });
  const ses = session.defaultSession;
  ses.setPermissionCheckHandler(() => false);
  ses.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  ses.on('will-download', event => event.preventDefault());
  ses.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (info, callback) =>
    callback({ cancel: !info.url.startsWith(BASE + '/') && !info.url.startsWith('data:') && !info.url.startsWith('blob:' + BASE + '/') })
  );
}

async function start() {
  if (ending) return;
  // AppImage legacy runtime may attempt its own unsafe launch fallback. Never
  // instantiate a renderer when Chromium's process sandbox is disabled.
  if (app.commandLine.hasSwitch('no-sandbox')) {
    dialog.showErrorBox('Pet Cursor Studio: sandbox required', 'This environment cannot enable the standard Chromium sandbox. The desktop companion did not start. Please use the website instead.');
    app.quit();
    return;
  }
  // Wayland intentionally prohibits global cursor coordinates and positioning.
  if (process.platform === 'linux' && (process.env.XDG_SESSION_TYPE === 'wayland' || process.env.WAYLAND_DISPLAY)) {
    dialog.showErrorBox('Pet Cursor Studio: X11 required', 'The desktop overlay currently needs an X11 session. Wayland prevents apps from following the global mouse safely. Use the website demo instead.');
    app.quit();
    return;
  }
  if (process.platform === 'darwin') app.dock?.hide();
  await registerLocalFiles();
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds;
  overlay = new BrowserWindow({
    x: area.x, y: area.y, width: size, height: size,
    transparent: true, frame: false, backgroundColor: '#00000000', show: false,
    resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    alwaysOnTop: true, focusable: false, skipTaskbar: true, hasShadow: false,
    roundedCorners: false, acceptFirstMouse: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true,
      nodeIntegration: false, webSecurity: true, allowRunningInsecureContent: false,
      backgroundThrottling: true, navigateOnDragDrop: false, webviewTag: false
    }
  });
  overlay.setIgnoreMouseEvents(true);
  overlay.setAlwaysOnTop(true, 'floating');
  if (process.platform === 'darwin') overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  overlay.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  overlay.webContents.on('will-navigate', event => event.preventDefault());
  overlay.webContents.on('will-attach-webview', event => event.preventDefault());
  overlay.webContents.on('render-process-gone', () => { overlay?.hide(); setPaused(true); });
  overlay.on('closed', () => { overlay = undefined; ready = false; app.quit(); });
  const trayIcon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png'));
  if (process.platform === 'darwin') trayIcon.setTemplateImage(true);
  // Do not start if there is no way for the owner to pause/quit via tray.
  tray = new Tray(trayIcon);
  tray.setToolTip('Pet Cursor Studio');
  rebuildTray();
  await overlay.loadURL(BASE + '/renderer/index.html');
  ready = true;
  screen.on('display-added', clearMotion);
  screen.on('display-removed', clearMotion);
  screen.on('display-metrics-changed', clearMotion);
  powerMonitor.on('suspend', pauseForPower);
  powerMonitor.on('resume', resumeForPower);
  powerMonitor.on('lock-screen', pauseForPower);
  powerMonitor.on('unlock-screen', resumeForPower);
  poll();
}

function clearMotion() { latest = undefined; renderedBounds = undefined; }
function active() { return ready && !ending && !manuallyPaused && !suspended && overlay && !overlay.isDestroyed(); }
function stopPoll() {
  if (timer) clearTimeout(timer);
  timer = undefined;
  clearMotion();
  if (overlay && !overlay.isDestroyed()) overlay.hide();
}
function pauseForPower() { suspended = true; stopPoll(); }
function resumeForPower() { suspended = false; clearMotion(); if (active()) poll(); }
function setPaused(next) {
  manuallyPaused = next;
  stopPoll();
  rebuildTray();
  if (active()) poll();
}
function setSize(next) {
  size = next;
  clearMotion();
  rebuildTray();
  if (active() && !timer) poll();
}
function rebuildTray() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Pet Cursor Studio', enabled: false },
    { label: manuallyPaused ? 'Resume companion' : 'Pause companion', click: () => setPaused(!manuallyPaused) },
    { label: 'Size', submenu: [['Small', 112], ['Medium', 144], ['Large', 176]].map(([label, value]) => ({
      label, type: 'radio', checked: size === value, click: () => setSize(value)
    })) },
    { label: 'Reduce motion', type: 'checkbox', checked: reduceMotion, click: item => { reduceMotion = item.checked; clearMotion(); } },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]));
}
function poll() {
  if (timer) { clearTimeout(timer); timer = undefined; }
  if (!active()) return;
  const cursor = screen.getCursorScreenPoint(); // DIP, not physical device pixels.
  const display = screen.getDisplayNearestPoint(cursor);
  latest = advance(latest, { cursor, area: display.bounds, displayId: display.id, time: performance.now(), size, reduced: reduceMotion });
  const { x, y, width, height } = latest.bounds;
  const nextBounds = { x, y, width, height };
  if (!equalBounds(renderedBounds, nextBounds)) {
    overlay.setBounds(nextBounds, false);
    // Explicit after resizing/moving keeps older X11 window managers click-through.
    overlay.setIgnoreMouseEvents(true);
    renderedBounds = nextBounds;
  }
  if (!overlay.isVisible()) overlay.showInactive();
  overlay.webContents.send('pet-frame', {
    state: latest.state, vx: latest.vx, vy: latest.vy,
    direction: latest.direction, dt: latest.dt / 1000,
    reduced: latest.reduced, size
  });
  // Slow the sampling while the puppy sleeps, for low idle CPU usage.
  timer = setTimeout(poll, latest.state === 'rest' ? 34 : 16);
}

app.on('before-quit', () => {
  ending = true;
  stopPoll();
  if (tray && !tray.isDestroyed()) tray.destroy();
});
app.on('window-all-closed', () => app.quit());
