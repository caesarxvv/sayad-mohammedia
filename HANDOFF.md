
## 10. Play Store packaging (2026-12-25)

Play Store work lives on this branch too. Read `PLAYSTORE.md` for the full plan and
the steps that need the account owner. Short version:

- `android/` is a Trusted Web Activity project (package `ma.sayad.mohammedia`, target SDK 36).
- `android/sayad-upload.jks` and `android/keystore.properties` hold the upload key. They are ignored by git. Back them up.
- `public/.well-known/assetlinks.json` has the upload key SHA-256. Add the Play signing key SHA-256 after the first upload.
- `android/gradle.properties` holds `sayad.host`, currently `sayad-mohammedia.vercel.app`. Change it to the final domain and rebuild.
- Store assets: `store/` (icon, feature graphic, 3 screenshots, listing text in 3 languages).
- Build: `cd android && ./gradlew bundleRelease` -> `android/app/build/outputs/bundle/release/app-release.aab`.
- Policy pages live at `public/privacy.html`, `public/terms.html`, `public/safety.html`. Use `https://<domain>/privacy.html` in Play Console.
- Account deletion is not needed: the dark app has no sign-up screen, so users cannot create an account. Add it only if the email sign-in UI comes back.
- `public/_store-banner.html` was a temporary page used to render the feature graphic. It was deleted; the URL now falls back to the app.
