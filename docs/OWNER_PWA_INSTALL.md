# Install OQ VARENTO Owner Control Panel on Android

The owner control panel is an installable PWA, not an APK and does not require an app store. Its manifest provides dedicated 192×192 and 512×512 PNG icons (including a maskable icon) required by Android Chrome installability checks.

## Staging installation

1. Open the Staging owner sign-in page: https://oq-varento-staging.sotakofficial1.workers.dev/owner
2. Sign in with the Staging owner account.
3. Open https://oq-varento-staging.sotakofficial1.workers.dev/owner/app
4. Tap **تثبيت تطبيق لوحة المالك** in the owner app header.
5. If Chrome does not show the install prompt, open Chrome's **⋮** menu and choose **Install app** or **Add to Home screen**.
6. Launch **OQ VARENTO Owner** from the phone home screen. Sign in again if the session has expired.

## Important

- This is the **Staging** application for testing, not the final Production app.
- The owner manifest and its `/owner/` scope are separate from the end-user app.
- The PWA requires an internet connection. Private owner pages are deliberately not cached offline.
- The manifest is authenticated; sign in before opening the app route and installing.
- Installing the Production app will be a separate step after Production is approved and deployed.