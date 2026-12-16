# DrawAsPro on Android

The APK includes the Vite production output from this repository. The app loads a single HTML document with embedded JavaScript, styles, fonts and logo through loadDataWithBaseURL. It keeps the same local HTTPS origin to migrate the previous IndexedDB workspace. Android now uses a private atomic file for the active document and SharedPreferences for grid settings. The native updater uses the network for GitHub release checks and downloads. The editor runs offline and does not upload documents. Use Android 8 or later with an up-to-date System WebView. The desktop editor and the app have separate workspaces.

## Controls

- Tap an object to select it. Double-tap to edit its label. Drag side dots to change width or height, or corner dots for both dimensions. Drag an outside arrow to another shape to create a connection.
- Use two fingers to zoom or pan without committing a drawing gesture. Rotate the phone to put tools on the sides.
- Back closes the current panel or selection before leaving the editor.
- Export JSON to keep all editable pages. Use the document menu to open a JSON backup. Export SVG, PNG or PDF for the current page. Android asks where to save each file.

## Canvas settings

The same settings apply to all pages. Choosing a theme recolors unlocked shapes across the document in one undoable change. New shapes and templates inherit it. The theme is stored in the document and travels with JSON backups. Grid preferences stay on the device.

In Canvas settings, turn on **Snap to grid**. Set **Snap size** to 1–256 canvas pixels, or tap a preset. The default is 20 px. The dot spacing follows this setting even if snapping is disabled. At extreme zoom levels only major dots are displayed. Snapping still uses the selected interval.

Moving a shape snaps its top-left corner. Dragging a selection uses the grabbed shape as the anchor and preserves the existing spacing. Resizing snaps the moving edges and keeps the opposite edges fixed. Changing the setting leaves existing shapes untouched. Settings are saved on this device.

## Pages and updates

Open Pages at the bottom left to rename, duplicate or delete the current page. Duplicates are independent and include nested pages. Deleting a page removes its snapshots and leaves its children accessible. Undo and Redo work within the current session.

If you have a version older than 0.3.0, install the latest APK manually once. Subsequent launches check for newer stable Android releases without blocking the editor. To retry, open the document menu and choose **Check for updates**. Downloads require your approval. The updater verifies the GitHub asset digest, package name, version and signing certificate before handing the APK to Android for confirmation. Android may ask for permission to install from DrawAsPro.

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

Increase both versionCode and versionName in the manifest. Build with the project signing key, replace `android/DrawAsPro.apk` with the verified output, update `android/RELEASE.md` and commit on the Android branch. Pushing a tag like `android-v0.3.0` publishes the signed APK and its checksum to GitHub Releases. The workflow checks the signing certificate, package, release flag and version before publishing. The private key stays off GitHub.
