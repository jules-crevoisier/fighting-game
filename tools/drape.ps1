param([string[]]$Heroes=@('kiba','smog','echo','oni'))
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$blender="C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"
function Write-FighterModel([string]$Hero){
    if($Hero -eq 'oni'){python art/atelier/oni.py}
    elseif($Hero -eq 'kiba'){python art/atelier/kiba.py}
    else{python art/atelier/underground.py $Hero}
    if($LASTEXITCODE -ne 0){throw "Erreur de maillage pour $Hero"}
}
$samples=$env:FANGSHIFT_CONTACT
try {
    $env:FANGSHIFT_CONTACT='0'
    foreach($Hero in $Heroes){ Write-FighterModel $Hero }
} finally {
    if ($null -eq $samples) {Remove-Item -Path Env:FANGSHIFT_CONTACT -ErrorAction SilentlyContinue}
    else {$env:FANGSHIFT_CONTACT=$samples}
}
python art/atelier/mannequin.py @Heroes
if($LASTEXITCODE -ne 0){throw "Erreur de mannequin"}
& $blender -b --factory-startup --python-exit-code 2 -P art/atelier/cloth_sim.py -- @Heroes
if($LASTEXITCODE -ne 0){throw "Erreur de drapé"}
foreach($Hero in $Heroes){ Write-FighterModel $Hero }
node tools/palette.mjs
if($LASTEXITCODE -ne 0){throw "Erreur de classement des matériaux"}
