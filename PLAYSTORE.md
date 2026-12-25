# Google Play release — what is ready, what you must do

The app is a PWA. The Play build is a **Trusted Web Activity (TWA)**: a small
Android shell that opens the live site full screen, with no browser address bar
when the site and the app are linked. Nothing in the web app is copied into the
APK, so a new deploy reaches users without a store update.

Package name: `ma.sayad.mohammedia`
Version: `1.0.0` (`versionCode 1`)
Target SDK: 36 (Android 16) — Google's rule for new apps since 31 Aug 2026
Min SDK: 23 (Android 6)

---

## 1. Ready in this repo

| Item | Where |
| --- | --- |
| Android project (Gradle, TWA shell) | `android/` |
| App icon, all densities, and splash | `android/app/src/main/res/` |
| Upload key + `keystore.properties` (not in git) | `android/sayad-upload.jks` |
| Digital Asset Links file | `public/.well-known/assetlinks.json` |
| Web manifest with store metadata and screenshots | `public/manifest.webmanifest` |
| Store icon 512×512 | `store/icon-512.png` |
| Feature graphic 1024×500 | `store/feature-graphic-1024x500.png` |
| Store listing text (EN, FR, AR) | `store/listing.md` |
| Privacy policy, terms, safety pages | `public/privacy.html`, `public/terms.html`, `public/safety.html` |
| Phone screenshots 360×640 (EN, EN rig, AR) | `store/screenshots/` |
| Signed release bundle | `android/app/build/outputs/bundle/release/app-release.aab` |
| Key tool and assetlinks writer | `android/scripts/make-upload-key.sh` |
| Build instructions | `android/README.md` |

**The upload key exists only on this machine.** Copy these two files somewhere
safe before you use another computer:

- `android/sayad-upload.jks`
- `android/keystore.properties`

Upload key SHA-256:
`B4:21:D9:DE:A3:A4:09:EB:CE:1B:E1:7E:FE:37:EB:71:0A:08:AB:DE:76:6E:42:38:29:54:05:BE:2D:C5:EB:C7`

Do not commit the `.jks` file or `keystore.properties`. Both are in
`android/.gitignore`.

## 2. The domain must be final

`android/gradle.properties` currently points at:

```
sayad.host=sayad-mohammedia.vercel.app
```

That host does not exist yet. Before the first upload:

1. Deploy this branch to a permanent HTTPS domain.
2. Put that domain in `android/gradle.properties` (no `https://`, no slash).
3. Edit `public/.well-known/assetlinks.json` if the package name changes.
4. Run `npm run build`, deploy, open `https://<domain>/.well-known/assetlinks.json`
   in a browser and check that it loads.
5. Rebuild the bundle and upload it.

A TWA points at one domain. If the domain changes after release, every installed
app breaks and you must ship a new version.

## 3. Build the bundle

```bash
export JAVA_HOME=/path/to/jdk-17
cd android
./gradlew bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`.

## 4. What only you can do

These need your identity, your card or your Google account. I cannot do them.

1. **Create a Play Console account.** <https://play.google.com/console>
   One-time US$25. Choose **personal** (needs ID check, then 12 testers) or
   **organization** (needs a D-U-N-S number, up to 30 days, no tester rule).
2. **Create the app** in Play Console with the package name `ma.sayad.mohammedia`
   and the default language. Arabic is a good default for this app.
3. **Upload the first bundle.** Play App Signing is on by default. After the
   first upload, copy the *App signing key certificate* SHA-256 from
   App integrity and run
   `./android/scripts/make-upload-key.sh <that-sha256>`, then redeploy the site.
   Without this the app shows an address bar for users who installed from Play.
4. **Store listing.** Paste the text from `store/listing.md`. Upload
   `store/icon-512.png`, `store/feature-graphic-1024x500.png` and the three
   screenshots in `store/screenshots/`. Play accepts these sizes. Sharper
   screenshots (1080×1920) are better if you can take them on a real phone.
5. **Privacy policy URL.** Use `https://<domain>/privacy.html`. The app also serves
   `/terms.html` and `/safety.html`, and the settings panel and the spot panel
   link to them.
6. **App content forms.** Data safety, content rating, target audience, ads
   (none), and app access. Give the reviewer a test account for the email
   sign-in, or explain that the whole app works without signing in.
7. **Account deletion.** Not needed for this build. The dark app has no sign-up
   screen: a user cannot create an account in it, so Play's account-deletion rule
   does not apply. In the Data safety form, say that the app collects no account
   data and no personal data. If you later add the email sign-in screen, you must
   add deletion inside the app and on the web before that update.
8. **Closed test.** A personal account needs 12 testers opted in for 14 days in
   a row, then a production-access request. Plan two to three weeks of waiting.
9. **Review.** Google then reviews the app, usually in a few days.

## 5. Also worth fixing before review

- Keep the safety warning visible: the app gives sea conditions, and a wrong
  forecast is a real risk. The full description already says a forecast is not
  a guarantee, and `/safety.html` repeats it.
- The app sends the coordinates you look at to Open-Meteo and to the map tile
  servers. Answer the Data safety form with that: approximate location is sent
  to those services, not collected by us, and no data is shared for advertising.
- The screenshots are 360×640 because the preview browser does not scale its
  captures. Play accepts them, but a real phone makes cleaner ones.

## 6. Costs and timing

- Play Console: US$25 once. No yearly fee.
- Everything else (domain, hosting, Supabase) is on your side.
- First release, personal account: about 3 to 4 weeks because of the 14-day test.
  Organization account: 1 to 2 weeks plus the D-U-N-S wait.
