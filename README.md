# Afterburn — a custom Android TV launcher for Sony BRAVIA

Afterburn replaces the "scroll through six apps to find one film" routine with one screen: type or speak a title and it searches across the streaming apps installed on the TV, ranks the results with a pooled recommendation engine, and deep-links straight into the right app. It also carries live NBA and F1 pages, a sandboxed TV browser, a PS4/PS5 HDMI page and per-category motion and sound. It is a personal project built for a real 2 GB, 32-bit ARM BRAVIA, and it is written as pure Java plus local HTML/CSS/JS with no native code.

![Home: every section is a spine, the one you are on opens up](docs/img/home.png)

| Movies | Where to watch |
|---|---|
| ![Movies](docs/img/movies.png) | ![Where to watch](docs/img/where-to-watch.png) |

*These screenshots show the placeholder artwork that ships in this repository. On the TV, 0.7.1 and later replace it with real pictures within a minute or two of the first start.*

## Install on your TV

Free, no account, remote only. Full guide for non-technical and technical setups: **[docs/INSTALL.md](docs/INSTALL.md)**.

1. **Settings → System → About**, press **Android TV OS build** 7 times ("You are now a developer!").
2. Install **Downloader** from the Play Store, then allow it under **Settings → Apps → Security & restrictions → Unknown sources**.
3. In Downloader, open `github.com/kushiiitd05/afterburn-tv/releases`, pick **Afterburn-preview.apk**, **Install**, **Open**.

With a computer: `adb install -r Afterburn-preview.apk`. Made on a Sony BRAVIA (Android 14); installs on Android TV / Google TV 11+.

## Features

- **Spines layout**: every section, film, record, volume and game stands side by side; Left/Right opens the next one, Up/Down walks its buttons.
- **Search any film or series**: poster, IMDb rating, cast and story from the open Cinemeta catalogue. The words you type are sent there, and nowhere else unless you pick a service.
- **Where to watch row**: the services that fit the page in one sliding row.
- **Unified search across installed apps** with deep links (Netflix, Prime Video, Hotstar, Crunchyroll, Apple TV, YouTube, Spotify and others), plus online catalogs (Wikipedia, TVmaze, iTunes Search).
- **Pooled recommendation engine** (`fusion/rank.js`): de-duplication across sources, diversity via MMR, a boost for the services you have, and buy/rent offers are never shown. Covered by 22 unit tests (`fusion/test_rank.mjs`).
- **Live sports**: NBA from ESPN's public scoreboard and F1 from Jolpica, with spoiler hiding (scores and podiums stay hidden until you reveal them).
- **Sandboxed in-app TV browser** in a separate Android process: about 74k-host ad and pop-up blocking, an overlay sweeper that removes full-screen ads, blocked downloads and permission prompts, a D-pad pointer, and a QR code to send a page to your phone.
- **Short motion and synthesized sound cues**: one thing moves at a time, nothing loops, and motion can be set to full, light or off.
- **PS4/PS5 HDMI input page** that reads Android's input status and lets you map ports.
- **Google speech input** for voice search.

## Architecture

```
bravia/    Java host: Hub (WebView + native bridge), Web (sandboxed browser, :web process), Sports, Catalog, TvApps
fusion/    Search / recommendation UI (find.js, rank.js, catalog.js, evidence.js) and the ranker tests
edition/   Home / category UI, fonts (OFL/Apache), synthesized .wav cues
tools/     Helper to build a source-list file from markdown you supply
```

One WebView renders local pages; `bravia/prepare.py` patches them for TV and `build.sh` packages them with aapt2/javac/d8. No native libraries, no remote executable content, `INTERNET` is the only permission. `bravia/` expects `../fusion` and `../edition` as siblings.

## Measured results

| Metric | Result |
|---|---|
| Moving through a section (0.7, 8 presses, median of 3 runs) | 7% (F1) to 17% (Home) janky frames; NBA 23% of only 26 frames |
| For scale, same TV | one moving box on a black page about 20%, Android Settings 18-19%, Google TV home 45-50% |
| TV browser | 2.7% janky frames after the pointer rewrite in 0.6 (89% before); 15-19% while a long Wikipedia page glides, so quick presses jump instead |
| Cold start | about 1.1 s |
| Ranker tests | 22 passing |
| UI harness | 53 layouts, 0 console errors in the headless audit |

Target device: Sony BRAVIA, Android 14 (API 34), 32-bit ARM, 2 GB RAM.

## Build

Requirements: macOS, JDK 17, Android SDK platform 34 and build-tools 35, and the ZXing core 3.5.3 jar.

```bash
export CACHE=~/Library/Caches/Afterburn   # holds qr.jar, build35/android-15/, android34/android-34/android.jar
bash bravia/build.sh                      # produces bravia/Afterburn-preview.apk, signed with a local key
bash bravia/test-ui.sh                    # optional: Playwright harness (CHROME_BIN may point at Chromium)
node fusion/test_rank.mjs                 # ranker tests
```

`build.sh` also reads `JAVA_HOME`, `BUILD_TOOLS` and `ANDROID_JAR`. The signing key is generated under `~/Library/Application Support/Afterburn` and is never committed. See `bravia/README.md` for details.

## Web sources

The app can open any web directory you configure yourself, and it ships none. `fusion/sources.js` contains inert `example.com` entries; `tools/fmhy_build.py` can generate the same file from markdown lists you choose. You are responsible for what you point it at.

## Disclaimer

This is a personal project and is not affiliated with or endorsed by Sony, Google, Netflix, Spotify, Apple, ESPN, Formula 1, the NBA or any other company named here. All trademarks belong to their owners. All artwork in this repository (posters, covers, photos, logos) is a generated placeholder; the original images are not included. On first start the app fetches real pictures to your own TV from Cinemeta (Metahub), Wikipedia and Wikimedia Commons, Cover Art Archive, Open Library and TVmaze (`bravia/art-online.txt`), one at a time, and keeps them there. They belong to their owners. Delete that file before building to keep the app offline for pictures. Fonts are Anton, Barlow and Barlow Condensed (SIL OFL 1.1) and Yellowtail (Apache 2.0), with licences in `edition/assets/`. The ad-block lists keep their own licences (`bravia/blocklist/README.md`).

## Licence

MIT, see `LICENSE`.
