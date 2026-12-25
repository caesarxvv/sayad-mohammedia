
## 10. Play Store packaging (2026-12-25)

Play Store work lives on this branch too. Read `PLAYSTORE.md` for the full plan and
the steps that need the account owner. Short version:

- `android/` is a Trusted Web Activity project (package `ma.sayad.mohammedia`, target SDK 36).
- `android/sayad-upload.jks` and `android/keystore.properties` hold the upload key. They are ignored by git. Back them up.
- `public/.well-known/assetlinks.json` has the upload key SHA-256. Add the Play signing key SHA-256 after the first upload.
- `android/gradle.properties` holds `sayad.host`, currently `sayad-mohammedia.vercel.app`. Change it to the final domain and rebuild.
- Store assets: `store/` (icon, feature graphic, 3 screenshots, listing text in 3 languages).
- Build: `cd android && ./gradlew bundleRelease` -> `android/app/build/outputs/bundle/release/app-release.aab`.
- Not done and needs a decision: in-app and web account deletion (Play requires it because the app has sign-in).
