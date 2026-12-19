# Paint the procedural textures (blender/textures-src/textures.html) to PNG with headless Edge.
# Usage:  powershell -File blender/render-textures.ps1
$ErrorActionPreference = 'Continue'
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$src = (Resolve-Path "$PSScriptRoot\textures-src\textures.html").Path
$outDir = "$PSScriptRoot\textures"
New-Item -ItemType Directory -Force $outDir | Out-Null
$jobs = @{
  kiswa_body     = 1024
  kiswa_atlas    = 2048
  kiswa_atlas_mr = 2048
  marble         = 1024
  marble_grey    = 512
  stone          = 512
}
foreach ($name in $jobs.Keys) {
  $size = $jobs[$name]
  $out = Join-Path $outDir "$name.png"
  $url = 'file:///' + ($src -replace '\\', '/') + "?tex=$name"
  $profile = Join-Path $env:TEMP 'hajj-tex-edge-profile'
  $args = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    "--user-data-dir=`"$profile`"", '--virtual-time-budget=20000', "--window-size=$size,$size",
    "--screenshot=`"$out`"", "`"$url`"")
  Start-Process -FilePath $edge -ArgumentList $args -Wait -NoNewWindow -RedirectStandardError (Join-Path $env:TEMP 'edge-tex.log')
  Write-Output "$name -> $out ($((Get-Item $out).Length) bytes)"
}
