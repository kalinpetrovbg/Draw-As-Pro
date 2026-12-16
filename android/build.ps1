#Requires -Version 7.4
param(
    [string]$Tools = "$env:ANDROID_HOME/build-tools/35.0.0",
    [string]$Platform = "$env:ANDROID_HOME/platforms/android-35/android.jar",
    [Parameter(Mandatory)][string]$Key
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = Split-Path $PSScriptRoot
$Tools = (Resolve-Path -LiteralPath $Tools).Path
$Platform = (Resolve-Path -LiteralPath $Platform).Path
$Key = (Resolve-Path -LiteralPath $Key).Path
if (!$env:DRAWASPRO_PASSWORD) { throw 'Set DRAWASPRO_PASSWORD for the signing key.' }
Push-Location $root
try {
    & "$root/node_modules/.bin/tsc.cmd" --noEmit
    node android/bundle.mjs
} finally {
    Pop-Location
}
$work = New-Item -ItemType Directory -Path (Join-Path $root ".qa/android-$([guid]::NewGuid())") -Force
$apk = "$root/.qa/DrawAsPro.apk"
Push-Location $work
try {
    & "$Tools/aapt2.exe" compile --dir "$PSScriptRoot/res" -o res.zip
    & "$Tools/aapt2.exe" link -I $Platform --manifest "$PSScriptRoot/AndroidManifest.xml" -A "$root/.qa/web" -o base.apk res.zip
    javac -encoding UTF-8 --release 8 -classpath $Platform -d classes "$PSScriptRoot/Editor.java" "$PSScriptRoot/Updates.java" "$PSScriptRoot/UpdateFile.java"
    jar cf editor.jar -C classes .
    java -cp "$Tools/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $Platform editor.jar
    jar uf base.apk classes.dex
    & "$Tools/zipalign.exe" -f 4 base.apk aligned.apk
    java -jar "$Tools/lib/apksigner.jar" sign --ks $Key --ks-pass env:DRAWASPRO_PASSWORD --out $apk aligned.apk
    java -jar "$Tools/lib/apksigner.jar" verify --verbose --print-certs $apk
    & "$Tools/zipalign.exe" -c 4 $apk
    Get-FileHash $apk
} finally {
    Pop-Location
}
