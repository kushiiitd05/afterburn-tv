# bravia/ — the Android host

A pure-Java Android TV app (`tv.afterburn.preview`) that hosts one WebView with the local HTML/CSS/JS from `../fusion` and `../edition`, plus a second activity (`Web`, separate `:web` process) used as a sandboxed TV browser.

| Path | Role |
|---|---|
| `src/Hub.java` | Launcher activity, WebView host, native bridge (apps, deep links, voice input, HDMI input status, sound cues) |
| `src/Web.java` | Sandboxed TV browser: host blocklist, overlay sweeper, D-pad pointer, QR hand-off |
| `src/Sports.java` | ESPN public scoreboard (NBA) and Jolpica-F1 clients |
| `src/Catalog.java`, `src/Covers.java`, `src/TvApps.java` | Online catalogs, cover cache, installed-app discovery |
| `tv-*.js`, `app-command.js`, `tv.css` | TV layer injected over the web UI at build time (D-pad focus, search, home) |
| `prepare.py` | Assembles `assets/` (patches pages, downsizes large images, merges blocklists) |
| `build.sh` | aapt2 / javac / d8 / zipalign / apksigner pipeline |
| `tests/screens.cjs`, `test-ui.sh` | Playwright harness over the packaged UI (53 layouts) |
| `blocklist/` | Ad and pop-up host lists (see its README for licences) |

## Build

Requirements: macOS (prepare.py uses `sips`), JDK 17, Android SDK platform 34 (`android.jar`), build-tools 35 (`aapt2`, `d8`, `zipalign`, `apksigner`), and the ZXing core 3.5.3 jar (`qr.jar`).

Environment variables read by `build.sh`:

- `CACHE` — directory holding the SDK pieces and work dir (default `~/Library/Caches/Afterburn`); expects `qr.jar`, `build35/android-15/` and `android34/android-34/android.jar`
- `BUILD_TOOLS`, `ANDROID_JAR` — override the two SDK locations
- `JAVA_HOME` — JDK 17

On first run it generates a local signing key under `~/Library/Application Support/Afterburn` (never committed). Output: `bravia/Afterburn-preview.apk`.

`bash test-ui.sh` needs Node, Playwright and Chromium (`CHROME_BIN` may point to a Chromium executable) and runs after a build because it reads `$CACHE/work/assets`.

## Measured on a Sony BRAVIA (Android 14, API 34, 32-bit ARM, 2 GB RAM)

- Hub: 7.8% janky frames, median 18 ms, about 66 MB PSS, no crashes or ANRs across 8 category searches
- TV browser: 2.7% janky frames after the pointer rewrite (was 89%)
- Cold start 1.2 s, warm start 0.14 s
- Headless full-screen audit: 26 screens, 14 searches, about 930 key presses, 6,900 D-pad moves, 0 console errors, 0 focus losses

## Third-party libraries

ZXing core (Apache-2.0, see `ZXing-LICENSE.txt`) is used for the "send page to phone" QR code.
