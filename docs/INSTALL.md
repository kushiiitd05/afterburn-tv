# Make your TV the same: installing Afterburn

Afterburn is a home screen for Android TV. It was built and tested on a Sony BRAVIA (Android 14). It installs on any Android TV or Google TV running Android 11 or newer, but other models have not been tested, so some pages (the PS4/PS5 input page in particular) may behave differently.

It is free and open source. It never shows "buy" or "rent" offers and needs only one permission: internet.

Pick your path:

- **[Path A: just the remote](#path-a-just-the-remote-no-computer)**, no computer, about 10 minutes.
- **[Path B: with a computer](#path-b-with-a-computer-adb)**, using ADB, about 5 minutes if you have it set up.
- **[Path C: build it yourself](#path-c-build-it-yourself)**, from the source code.

---

## Path A: just the remote (no computer)

You will turn on a hidden setting, install a free app called **Downloader**, and use it to fetch Afterburn.

Menu names differ a little between TV brands. If a name below doesn't match, look for the closest one.

### 1. Turn on Developer mode

1. Open **Settings** → **System** → **About**.
2. Scroll to **Android TV OS build** (or **Build**).
3. Press **OK** on it **7 times** in a row.
4. You'll see **"You are now a developer!"**

Nothing changes on your TV yet. This only unlocks the option in step 3.

### 2. Install Downloader

1. Open the **Google Play Store** on the TV.
2. Search for **Downloader** (the orange app by AFTVnews).
3. Install it.

### 3. Allow Downloader to install apps

1. Open **Settings** → **Apps** → **Security & restrictions** → **Unknown sources**.
2. Switch **Downloader** **on**.

Leave every other app switched off.

### 4. Download Afterburn

1. Open **Downloader**. Allow it to access files if it asks.
2. In the address box, type:
   `github.com/kushiiitd05/afterburn-tv/releases`
3. Press **Go**. The project's download page opens.
4. Under the newest release, click **Afterburn-preview.apk**.
5. When it finishes, press **Install**.
6. When you see **"App installed"**, press **Open**.

Downloader may offer to delete the downloaded file afterwards. Say **Delete**: the app is installed and the file is no longer needed.

### 5. Put it first

1. Go back to your TV's home screen.
2. Find **Afterburn** in your apps row. Hold **OK** on it and choose **Move** (or **Add to favourites**).
3. Move it to the front, so it's the first thing you see.

### 6. Tidy up (optional)

- **Settings** → **Apps** → **Security & restrictions** → **Unknown sources** → switch **Downloader** **off** again.
- You can also turn Developer mode back off under **Settings** → **System** → **Developer options**.

**To remove Afterburn:** Settings → Apps → Afterburn → Uninstall.

---

## Path B: with a computer (ADB)

Needs: the TV and computer on the same network, and `adb` ([Android platform-tools](https://developer.android.com/tools/releases/platform-tools)).

1. Turn on Developer mode (Path A, step 1).
2. On the TV, open **Settings** → **System** → **Developer options**, and turn on **USB debugging** (some TVs call it **ADB debugging** or **Network debugging**).
3. Find the TV's IP address under **Settings** → **Network & Internet** → your network.
4. Connect and install:

   ```bash
   adb connect <tv-ip>:5555        # accept the prompt on the TV the first time
   adb install -r Afterburn-preview.apk
   adb shell am start -n tv.afterburn.preview/.Hub
   ```

   Download `Afterburn-preview.apk` from the [Releases page](https://github.com/kushiiitd05/afterburn-tv/releases), or build it (Path C).

   If your TV only offers **Wireless debugging** (Android 11+), pair first: on the TV choose **Pair device with pairing code**, then run `adb pair <ip>:<pairing-port>` and enter the code, then `adb connect <ip>:<port>` with the port the TV shows.

5. Optional checks:

   ```bash
   adb shell dumpsys package tv.afterburn.preview | grep versionName
   ```

To update, run the same `adb install -r` with the newer APK. To remove: `adb uninstall tv.afterburn.preview`.

---

## Path C: build it yourself

Needs macOS, JDK 17, Android SDK platform 34, build-tools 35 and the ZXing core 3.5.3 jar. The full list and the environment variables are in [`bravia/README.md`](../bravia/README.md).

```bash
git clone https://github.com/kushiiitd05/afterburn-tv.git
cd afterburn-tv
export CACHE=~/Library/Caches/Afterburn   # qr.jar, build35/android-15/, android34/android-34/android.jar
bash bravia/build.sh                      # -> bravia/Afterburn-preview.apk, signed with a key made on first run
node fusion/test_rank.mjs                 # ranker tests (22)
```

Then install it with Path B. An APK you build is signed with your own key, so to switch between your build and the released one, uninstall first.

---

## Make it yours

- **Web sources:** the app ships no site lists. Add your own in `fusion/sources.js`, or generate that file from markdown lists you choose with `tools/fmhy_build.py`.
- **Sound cues:** switch them off on the home screen if you prefer silence.
- **PS4/PS5 page:** map your HDMI ports on the Play page.

## Something went wrong?

| What you see | What to do |
|---|---|
| No **Android TV OS build** line | Look under Settings → **Device Preferences** → About, or search Settings for "build". |
| "Install blocked" / "For your security…" | Step 3: allow **Downloader** under Unknown sources. |
| "App not installed" | An older copy signed with a different key is installed. Uninstall Afterburn, then install again. |
| "There was a problem parsing the package" | The download is incomplete or the TV is older than Android 11. Download it again; check Settings → System → About for the Android version. |
| Afterburn isn't in the apps row | Open **Settings** → **Apps** → **See all apps**; it's listed as **Afterburn**. |
| Search finds nothing in an app you pay for | Open that app once and sign in, then search again. |
