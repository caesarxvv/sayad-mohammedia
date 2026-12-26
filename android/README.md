# Android app (Play Store)

This is a Trusted Web Activity (TWA): a small Android shell that opens the live
site full screen. It has no copy of the app inside. When you deploy the site,
the store app shows the new version the next time it starts.

Package name: `ma.sayad.mohammedia`
Version: `1.0.0` (`versionCode 1`)
Target SDK: 36 (Android 16, required by Google Play for new apps)
Min SDK: 23

## Change the site address

Open `android/gradle.properties` and set:

```
sayad.host=sayad-mohammedia.vercel.app
sayad.startPath=/
```

The host must be the final production domain, with no `https://` and no trailing
slash. Then rebuild. The old bundle stops working if the domain changes.

## Make the signing key

```bash
export JAVA_HOME=/path/to/jdk-17
./android/scripts/make-upload-key.sh
```

This writes `android/sayad-upload.jks` and `android/keystore.properties`
(both ignored by git) and `public/.well-known/assetlinks.json`. Keep the key
file and the passwords in a safe place. Without them you cannot update the app.

## Build the bundle

```bash
cd android
./gradlew bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`.
Upload that file to Play Console.

If the wrapper is missing, create it once with a local Gradle:

```bash
cd android && gradle wrapper --gradle-version 8.11.1
```

## Check it locally

```bash
cd android
./gradlew installDebug     # needs a phone or emulator with USB debugging on
```

The app opens the site. If the address bar is still visible, the Digital Asset
Links check failed. Check that `https://<host>/.well-known/assetlinks.json`
opens in a browser and contains the SHA-256 of the key that signed the installed
build.
