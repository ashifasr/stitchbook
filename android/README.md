# Stitchbook for Android

This Android Studio project builds the Stitchbook app for Android 8.0 and newer. The native home screen opens one of five live workspaces. The two quick calculators work without a connection.

## Getting started

1. Install the signed APK on the phone. Use a current browser that supports Android Custom Tabs, such as Chrome.
2. Employees should first open the private link from the owner in the phone’s default browser within 24 hours. It opens **Daily work** immediately. Return through **Employees** in the app using that same browser. For a different browser or a new phone, the owner can send a **New private link** from **Employee details**. Owner access uses Netlify.
3. If your launcher supports pinned shortcuts, tap the pin next to your workspace and confirm **Add** on Android.
4. Use the back button or back gesture to return home. Tap **Fabric** or **Wages** to calculate an estimate. To save a fabric plan or record actual wages, use the live workspace.

The site enforces account permissions. The owner can review submitted work from **Owner → Employee work**. Only employees can enter work through **Employees**. Choosing a workspace or pinning its shortcut does not grant access.

## App structure

- `MainActivity` renders the native home screen, network status and shortcut controls.
- `Workspace` restricts navigation to the five known paths and the root of this unit's live site.
- `BrowserSession` starts a Trusted Web Activity with the browser's existing account session. A Custom Tab or regular browser can open if full-screen mode is unavailable. A browser bar may also appear when signing in.
- `CalculatorActivity` and `Estimate` provide on-device estimates with decimal arithmetic. They do not queue or upload an estimate.
- The live screens require internet. They use the existing server APIs, database, sign-in and backup tools. The Android app does not store production data, browser cookies or passwords.

## Build and test

Open the `android` directory in Android Studio, or use the Gradle wrapper from this directory. Use JDK 17 or 21, Android SDK Platform 36 and Android Build Tools 36.0.0.

```sh
./gradlew testReleaseUnitTest assembleDebug
./gradlew assembleRelease
```

On Windows use `gradlew.bat`. The debug app has a separate package ID. It can open the website with browser controls. Release builds are unsigned by default. Use **Build → Generate Signed App Bundle or APK** in Android Studio and select **APK**. Keep signing material outside Git.

For updates, increase `versionCode` and sign with the original key for `in.stitchbook.unit`. The live site's `/.well-known/assetlinks.json` must list the public SHA-256 fingerprint of the app signing certificate. If using a different signing service, use the certificate that signs the installed APK. The Android association is in `src/main/res/values/resources.xml`. The website file is in [public/.well-known/assetlinks.json](../public/.well-known/assetlinks.json).

## Release checks

- Verify the signed APK with `apksigner verify --verbose --print-certs` and check its certificate against the live site.
- Check every destination, pin a shortcut, return from the browser and rotate the phone.
- Confirm that 17 pieces at ₹12.50 display ₹212.50. With 140 pieces at 1.25 metres and 5% wastage, the total is 183.75 metres.
- Test a real owner and employee account separately before distributing a new build to the team.
