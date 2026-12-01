# Compila el APK. Lo llama "npm run android:apk" después de copiar el timbre y sincronizar.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent

if (-not $env:JAVA_HOME -or -not (Test-Path "$env:JAVA_HOME\bin\javac.exe")) {
    throw 'Configura JAVA_HOME a un JDK 21 (no un JRE). Consulta README.md.'
}
$version = (& "$env:JAVA_HOME\bin\javac.exe" -version 2>&1 | Out-String).Trim()
if ($version -notmatch 'javac (\d+)' -or [int]$Matches[1] -lt 21) {
    throw "Capacitor 8 requiere JDK 21. JAVA_HOME actual: $env:JAVA_HOME ($version)."
}
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk" }

# Sin el timbre el APK no sirve para generar claves
if (-not (Test-Path "$root\android\app\src\main\assets\public\timbre.brigitech-clave")) {
    throw 'El timbre no quedó dentro del proyecto Android. Ejecuta npm run android:apk (no este script solo).'
}

& "$root\android\gradlew.bat" -p "$root\android" assembleDebug --console=plain
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Copia el APK con un nombre claro a dist-apk/
$version = (Get-Content "$root\package.json" -Raw | ConvertFrom-Json).version
New-Item -ItemType Directory -Force "$root\dist-apk" | Out-Null
$destino = "$root\dist-apk\Licencias-Brigitech-$version.apk"
Copy-Item "$root\android\app\build\outputs\apk\debug\app-debug.apk" $destino -Force
Write-Output "`nAPK listo: $destino"
