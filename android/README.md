# DrawAsPro on Android

The APK includes the Vite production output from this repository. Version 0.2.1 loads a single HTML document with embedded JavaScript, styles, fonts and logo through loadDataWithBaseURL. It keeps the same local HTTPS origin for IndexedDB. No network or broad storage permissions are requested. Use Android 8 or later with an up-to-date System WebView. The desktop editor and the app have separate IndexedDB stores.

## Controls

- Tap an object to select it. Double-tap to edit its label. Drag the handles to resize or connect objects.
- Use two fingers to zoom or pan without committing a drawing gesture. Rotate the phone to put tools on the sides.
- Back closes the current panel or selection before leaving the editor.
- Export JSON to keep all editable pages. Use the document menu to open a JSON backup. Export SVG, PNG or PDF for the current page. Android asks where to save each file.

## Build from the repository root

Use Windows, PowerShell 7.4+, Node.js 24, JDK 17 on PATH and Android SDK Platform 35 with Build Tools 35.0.0. Set ANDROID_HOME to the SDK root. Use your own single-key keystore outside this checkout with matching store and key passwords. Android requires the original signing key to update an installed build.

```powershell
npm ci
npm test
$env:DRAWASPRO_PASSWORD = Read-Host "Keystore password" -MaskInput
try {
    ./android/build.ps1 -Key C:/keys/drawaspro.p12
} finally {
    Remove-Item Env:DRAWASPRO_PASSWORD
}
```

The script rebuilds the editor, compiles the Activity, packages the assets, signs the APK and verifies its signature and alignment. The result is in `.qa/DrawAsPro.apk`.

## Mobile browser test

Run node android/bundle.mjs from the repository root to generate .qa/web/index.html if you have not built the APK. Then run the following commands.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node android/mobile-test.cjs
```

This checks the production editor in mobile Chromium with a simulated Android export interface. It exercises touch editing, undo and redo, persistence after reload, pinch zoom, Back, four export formats and JSON import. It saves portrait and landscape screenshots under `.qa/`. On an Android device, also check the system file picker, keyboard, Back gesture, rotation and offline launch.

## Publishing

Build with the project signing key, replace `android/DrawAsPro.apk` with the verified output, update `android/RELEASE.md` and commit on the Android branch. Pushing a tag like `android-v0.2.1` publishes the signed APK and its checksum to GitHub Releases. The workflow checks the signing certificate, package, release flag and version before publishing. The private key stays off GitHub.
