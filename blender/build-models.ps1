# Full asset pipeline: paint textures -> build in Blender -> compress GLB into public/models.
#   npm run models            (export only)
#   npm run models -- -Render (also write preview renders to blender/out)
param([switch]$Render)
$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
$blender = $env:BLENDER
if (-not $blender) {
  $blender = Get-ChildItem 'C:\Program Files\Blender Foundation\*\blender.exe' | Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
& "$PSScriptRoot\render-textures.ps1"
$flags = @('--export'); if ($Render) { $flags += '--render' }
& $blender --background --factory-startup --python "$PSScriptRoot\build_kaaba_mataf.py" -- @flags
& $blender --background --factory-startup --python "$PSScriptRoot\build_pilgrims.py" -- @flags
Push-Location $root
npx gltf-transform optimize blender/out/kaaba_mataf_raw.glb public/models/kaaba_mataf.glb `
  --compress meshopt --texture-compress webp --texture-size 2048 --simplify false
# keep the three pilgrim variants as separate meshes (each becomes one InstancedMesh)
npx gltf-transform optimize blender/out/pilgrims_raw.glb public/models/pilgrims.glb `
  --compress meshopt --simplify false --join false --flatten false
Pop-Location
