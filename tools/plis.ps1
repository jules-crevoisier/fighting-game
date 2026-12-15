# Calcul hors ligne du tissu articulé des deux manteaux, à partir de la coupe
# actuelle et de l'ensemble des mouvements échantillonnés dans le jeu.
[CmdletBinding()]
param(
    [ValidateSet('smog','echo')][string[]]$Heroes=@('smog','echo'),
    [switch]$Essai,
    [switch]$Mesure
)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$racine=if($env:FANGSHIFT_TRIAL -eq '1'){'output/essayage'}else{'.'}
function Invoke-FangStep([string]$Tool, [string[]]$Arguments){
    & $Tool @Arguments
    if($LASTEXITCODE -ne 0){throw "Échec de $Tool $Arguments"}
}
$Heroes=@($Heroes | ForEach-Object {$_.ToLowerInvariant()} | Select-Object -Unique)
foreach($Hero in $Heroes) {
    foreach($part in @("assets/$Hero.mesh","assets/$Hero.form","output/mesh/$Hero.json","output/mesh/$Hero.npz")) {
        if(!(Test-Path -LiteralPath "$racine/$part")){throw "Fichier de coupe manquant $part. Exécuter tools/drape.ps1 en premier."}
    }
}
$previousEncoding=$env:PYTHONUTF8
try {
    $env:PYTHONUTF8='1'
    Invoke-FangStep node (@('tools/poses.mjs')+$Heroes)
    Invoke-FangStep node (@('tools/skin-review.mjs','--patron','--panels')+$Heroes)
    foreach($Hero in $Heroes) {
        Invoke-FangStep python @('art/atelier/crease.py',$Hero,'--full')
        # Validation croisée temporelle sur une image sur quatre laissée hors ajustement.
        if ($Mesure) {Invoke-FangStep python @('art/atelier/pleat_field.py',$Hero)}
        Invoke-FangStep python @('art/atelier/pleat_field.py',$Hero,'--all')
        Invoke-FangStep python @('tools/pleat-review.py',$Hero,'--trial')
    }
    if (!$Essai) {
        foreach($Hero in $Heroes){
            Copy-Item -LiteralPath "$racine/output/pli/$Hero.drape" -Destination "$racine/assets/$Hero.drape"
        }
        Invoke-FangStep node (@('tools/skin-review.mjs','--full','--panels')+$Heroes)
    }
} finally {
    $env:PYTHONUTF8=$previousEncoding
}
