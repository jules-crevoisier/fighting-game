param([string[]]$Heroes=@(), [switch]$Serve, [switch]$Prepare, [switch]$Quality)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$root=Join-Path $PWD 'output/essayage'
if($Prepare -or !(Test-Path -LiteralPath "$root/src/palette-data.ts")){
  New-Item -ItemType Directory -Force -Path "$root/src","$root/assets","$root/output/mesh" | Out-Null
  Copy-Item -LiteralPath 'src/palette-data.ts' -Destination "$root/src/"
  Copy-Item -Path 'assets/*.mesh','assets/*.form','assets/*.fold','assets/*.sleeve','assets/*.drape','assets/*.webp' -Destination "$root/assets/"
  Copy-Item -Path 'output/mesh/*.json','output/mesh/*.npz' -Destination "$root/output/mesh/"
}
$trial=$env:FANGSHIFT_TRIAL
$samples=$env:FANGSHIFT_CONTACT
try {
  $env:FANGSHIFT_TRIAL='1'
  if(!$Quality){$env:FANGSHIFT_CONTACT='0'}
  foreach($hero in $Heroes){
    if($hero -eq 'kiba' -or $hero -eq 'oni'){python "art/atelier/$hero.py"}
    elseif($hero -eq 'smog' -or $hero -eq 'echo'){python art/atelier/underground.py $hero}
    else{throw 'Sélectionner un membre de la distribution'}
    if($LASTEXITCODE -ne 0){throw "Échec de sculpture $hero"}
  }
  node tools/palette.mjs
  if($LASTEXITCODE -ne 0){throw 'Échec de palette'}
  if($Serve){node tools/serve.mjs}
} finally {
  $env:FANGSHIFT_TRIAL=$trial
  $env:FANGSHIFT_CONTACT=$samples
}
