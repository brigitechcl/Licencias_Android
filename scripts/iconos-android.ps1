# Genera los iconos del lanzador de Android a partir de assets/brigitech-logo.png (1024x1024,
# copia de cliente/brigitech-logo.png del repo Licencias).
# Uso (solo si cambia el logo): powershell -NoProfile -File scripts/iconos-android.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$res = Join-Path $root 'android\app\src\main\res'
$logo = [System.Drawing.Image]::FromFile((Join-Path $root 'assets\brigitech-logo.png'))

function Write-Icon([string]$path, [int]$size, [double]$scale) {
    $bitmap = New-Object System.Drawing.Bitmap $size, $size
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.Clear([System.Drawing.Color]::Transparent)
    $inner = [int][Math]::Round($size * $scale)
    $offset = [int][Math]::Round(($size - $inner) / 2)
    $graphics.DrawImage($logo, $offset, $offset, $inner, $inner)
    $graphics.Dispose()
    $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bitmap.Dispose()
}

# Tamaño del icono normal y del primer plano del icono adaptativo, por densidad
$sizes = @{ 'mdpi' = @(48, 108); 'hdpi' = @(72, 162); 'xhdpi' = @(96, 216); 'xxhdpi' = @(144, 324); 'xxxhdpi' = @(192, 432) }
foreach ($density in $sizes.Keys) {
    $folder = Join-Path $res "mipmap-$density"
    $legacy, $foreground = $sizes[$density]
    Write-Icon (Join-Path $folder 'ic_launcher.png') $legacy 1.0
    Write-Icon (Join-Path $folder 'ic_launcher_round.png') $legacy 1.0
    # El icono adaptativo recorta los bordes: el logo ocupa la zona segura central
    Write-Icon (Join-Path $folder 'ic_launcher_foreground.png') $foreground 0.62
}
# Logo de la pantalla de inicio de Android 12+
Write-Icon (Join-Path $res 'drawable\brigitech_logo.png') 432 0.62
$logo.Dispose()
Write-Output 'Iconos generados.'
