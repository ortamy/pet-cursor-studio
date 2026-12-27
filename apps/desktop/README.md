# Pet Cursor Studio • Desktop preview

A free, local-only puppy companion for your real desktop pointer. It follows movement and rests when you stop. The actual OS cursor and hotspot stay visible and clicks pass through. It does not read your keyboard, global mouse clicks, websites, clipboard or screen contents. System-wide click/scroll/volume-key reactions and cursor replacement are not part of this desktop preview; all seven interactive reactions remain available in the web playground.

## Status / downloads

| Platform | Build artifact | Requirements |
|---|---|---|
| Windows | `Pet-Cursor-Studio-Windows-x64.exe` | Windows x64, unsigned preview |
| macOS Apple silicon | `Pet-Cursor-Studio-macOS-arm64.zip` | Apple silicon, unnotarized preview |
| macOS Intel | `Pet-Cursor-Studio-macOS-x64.zip` | Intel Mac, unnotarized preview |
| Linux | `Pet-Cursor-Studio-Linux-x64.AppImage` | x86_64, X11 session, compositor, Chromium sandbox available |

**An installer is available only when it appears in [GitHub Releases](https://github.com/ortamy/pet-cursor-studio/releases).** Otherwise, use the source instructions below. This is an early open-source preview; the release artifacts are not signed with a trusted developer certificate or notarized (macOS uses ad-hoc signing only). Do not bypass OS security warnings. Source builds are a no-cost alternative. Wayland does not expose the global pointer/overlay position and is intentionally not supported here. If the Chromium sandbox is unavailable, the app refuses to create a desktop renderer; do not disable the sandbox.

## Run from source

Clone the repository, install Node.js 24 LTS or a compatible supported version, then:

```sh
cd apps/desktop
npm ci
npm start
```

The first install needs network access for the open-source Electron runtime. The app is offline thereafter. In the system tray/menu bar choose **Pause companion** or **Quit**, or select a different size. Native system clicks remain functional. Set **Reduce motion** for static pet tracking.

The web GLB and lightweight 2D fallback are staged locally by `stage-assets.mjs`. If WebGL is unavailable, the app uses the original lightweight vector puppy. Cursor coordinates are sampled in device-independent pixels; no input events are intercepted or stored. On lock/suspend, the overlay stops. There is no updater, login launch or telemetry.

## Package

```sh
npm test
# Use the build script for your own platform:
npm run build:win
npm run build:mac
npm run build:linux
```

Outputs appear in `dist/`. The GitHub Actions Desktop Preview workflow runs all three native OS builders (Windows x64, macOS Intel + arm64, Linux x64). A manually dispatched workflow uploads CI artifacts; a successful `v2.*` tag build publishes the installers with their checksums as a pre-release.

## Manual platform QA

Before marking a desktop build stable, run on actual OS hardware:

- Move cursor over native apps and text fields; verify all click/drag/scroll input reaches the underlying app.
- Verify sleep, movement, fast reaction, and tray pause/resume/quit. Confirm there is no startup persistence.
- Check secondary monitors with different scaling, negative screen coordinates, and top/bottom screen edges.
- Verify the original 3D puppy renders, gracefully falling back if WebGL is unavailable.
- Lock and unlock the desktop. Test unsupported Wayland message.
- Check desktop firewall/activity monitor: no runtime external network requests.

Native Windows/macOS interaction and Wayland behavior are not implied by passing pure motion-model unit tests or successfully packaging binaries.

MIT. Electron and any bundled third-party runtime dependencies have their own licenses.
