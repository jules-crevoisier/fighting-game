[CmdletBinding()]
param(
    [string]$WebRoot,
    [string]$SdkRoot,
    [string]$JdkRoot,
    [switch]$Profil,
    [switch]$Wifi
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$android = Join-Path $root 'Android'
$testOnly = $PSBoundParameters.ContainsKey('WebRoot')
if ($Profil -and (-not $testOnly)) { throw 'Le profilage requiert -WebRoot et produit uniquement un APK de test.' }
if (-not $testOnly) { $WebRoot = Join-Path $root 'dist' }
if (-not $SdkRoot) {
    $SdkRoot = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
}
if (-not $JdkRoot) {
    $JdkRoot = Join-Path $env:ProgramFiles 'Android\Android Studio\jbr'
    if (-not (Test-Path -LiteralPath (Join-Path $JdkRoot 'bin\javac.exe'))) { $JdkRoot = $env:JAVA_HOME }
}
if (-not $JdkRoot) { throw 'JDK absent. Indiquer -JdkRoot ou JAVA_HOME.' }

$tools = Join-Path $SdkRoot 'build-tools\35.0.1'
$plateforme = Join-Path $SdkRoot 'platforms\android-35\android.jar'
$aapt = Join-Path $tools 'aapt.exe'
$aapt2 = Join-Path $tools 'aapt2.exe'
$aligner = Join-Path $tools 'zipalign.exe'
$d8 = Join-Path $tools 'lib\d8.jar'
$signer = Join-Path $tools 'lib\apksigner.jar'
$lambda = Join-Path $tools 'core-lambda-stubs.jar'
$java = Join-Path $JdkRoot 'bin\java.exe'
$javac = Join-Path $JdkRoot 'bin\javac.exe'
$cle = Join-Path $env:USERPROFILE '.android\debug.keystore'
$manifest = Join-Path $android 'AndroidManifest.xml'
$activity = Join-Path $android 'src\fr\fangshift\game\MainActivity.java'
$portrait = Join-Path $android 'src\fr\fangshift\game\Portrait.java'
foreach ($file in @($plateforme,$aapt,$aapt2,$aligner,$d8,$signer,$lambda,$java,$javac,$cle,$manifest,$activity,$portrait)) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Fichier requis absent : $file" }
}

if (-not (Test-Path -LiteralPath $WebRoot -PathType Container)) { throw 'Aucune version web. Executer npm run build.' }
$WebRoot = (Resolve-Path -LiteralPath $WebRoot).Path.TrimEnd('\')
foreach ($filename in @('index.html','game.js')) {
    if (-not (Test-Path -LiteralPath (Join-Path $WebRoot $filename) -PathType Leaf)) { throw "Ressource web absente : $filename" }
}

# Seul un dossier de sortie du jeu est accepte comme source de ressources.
$assets = @(Get-ChildItem -LiteralPath $WebRoot -Recurse -File -Force)
foreach ($file in $assets) {
    $relative = $file.FullName.Substring($WebRoot.Length + 1).Replace('\','/')
    if ($relative -notmatch '^[A-Za-z0-9._/-]+\.(html|js|mjs|css|json|svg|png|jpg|jpeg|webp|woff2|webmanifest|wasm|glb|mesh|form|fold|drape|sleeve|lod|txt)$' -or
        $relative -match '(^|/)\.' -or $relative.Contains('..') -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Ressource inattendue dans le dossier web : $relative"
    }
}

function Invoke-FangshiftTool {
    param([string]$ToolPath,[string[]]$ToolArgs)
    & $ToolPath @ToolArgs
    if ($LASTEXITCODE -ne 0) { throw "Erreur de compilation ($LASTEXITCODE) : $ToolPath" }
}

# Windows PowerShell et pwsh n'ont pas toujours les memes modules disponibles
# depuis npm. La classe .NET peut aussi lire une entree Zip sans l'extraire.
function Get-FangshiftDigest {
    param([Parameter(Mandatory=$true)][IO.Stream]$Source)
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($Source)).Replace('-','') }
    finally { $sha.Dispose() }
}

function Get-FangshiftFileDigest {
    param([Parameter(Mandatory=$true)][string]$Path)
    $flux = [IO.File]::OpenRead($Path)
    try { return Get-FangshiftDigest -Source $flux }
    finally { $flux.Dispose() }
}

# Un dossier par execution : aucune suppression d'un ancien APK ni de fichiers utilisateur.
$travail = Join-Path $root 'output\android'
$session = Join-Path $travail ([guid]::NewGuid().ToString('N'))
$classes = Join-Path $session 'classes'
$dex = Join-Path $session 'dex'
$compiled = Join-Path $session 'resources.zip'
$archive = Join-Path $session 'base.apk'
$aligned = Join-Path $session 'aligned.apk'
$signed = Join-Path $session 'signed.apk'
$nom = if ($Wifi) { 'Fangshift-Wifi' } else { 'Fangshift' }
$paquet = if ($Wifi) { 'fr.fangshift.wifi' } else { 'fr.fangshift.game' }
$target = if ($testOnly) { Join-Path $travail "$nom-test.apk" } else { Join-Path $root "release\$nom.apk" }
foreach ($dir in @($classes,$dex,(Split-Path -Parent $target))) {
    [IO.Directory]::CreateDirectory($dir) | Out-Null
}

# Le manifeste original reste rigoureusement hors ligne. La copie de cette
# session seule recoit le paquet, le titre et les permissions de l'edition Wi-Fi.
$extension = @()
$permissions = @('android.permission.VIBRATE')
if ($Wifi) {
    $extension = @(Get-ChildItem -LiteralPath (Join-Path $android 'wifi') -File -Filter '*.java' | Sort-Object Name | Select-Object -ExpandProperty FullName)
    if ($extension.Count -eq 0) { throw 'Sources Wi-Fi manquantes.' }
    $ns = 'http://schemas.android.com/apk/res/android'
    $doc = [Xml.XmlDocument]::new()
    $doc.Load($manifest)
    $noeud = $doc.DocumentElement
    $noeud.SetAttribute('package',$paquet)
    $app = $noeud.SelectSingleNode('application')
    $app.SetAttribute('label',$ns,'Fangshift Wi-Fi') | Out-Null
    foreach ($permission in @('android.permission.INTERNET','android.permission.ACCESS_NETWORK_STATE')) {
        $p = $doc.CreateElement('uses-permission')
        $p.SetAttribute('name',$ns,$permission) | Out-Null
        $noeud.InsertBefore($p,$app) | Out-Null
        $permissions += $permission
    }
    $manifest = Join-Path $session 'AndroidManifest.xml'
    $doc.Save($manifest)
}

if ($Profil) {
    # Instrumentation locale a usage unique. Aucune modification du site,
    # de l'activite source ou du paquet de livraison.
    $instrumente = Join-Path $session 'site'
    [IO.Directory]::CreateDirectory($instrumente) | Out-Null
    foreach ($asset in $assets) {
        $sortie = Join-Path $instrumente $asset.FullName.Substring($WebRoot.Length + 1)
        [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($sortie)) | Out-Null
        [IO.File]::Copy($asset.FullName, $sortie)
    }
    $original = Get-FangshiftFileDigest -Path (Join-Path $WebRoot 'game.js')
    $WebRoot = $instrumente
    $html = Join-Path $WebRoot 'index.html'
    $page = [IO.File]::ReadAllText($html)
    $debut = '<script src="game.js"></script>'
    if (-not $page.Contains($debut)) { throw 'Insertion de la sonde impossible.' }
    [IO.File]::WriteAllText($html, $page.Replace($debut,'<script src="sonde.js"></script>' + $debut))
    [IO.File]::Copy((Join-Path $android 'sonde.js'), (Join-Path $WebRoot 'sonde.js'))
    $assets = @(Get-ChildItem -LiteralPath $WebRoot -Recurse -File)
    if ((Get-FangshiftFileDigest -Path (Join-Path $WebRoot 'game.js')) -ne $original) { throw 'Le binaire du jeu a change.' }
    $source = [IO.File]::ReadAllText($activity)
    $repere = 'private final class Commandes {'
    if (-not $source.Contains($repere)) { throw 'Point de mesure absent.' }
    $pont = @'
        @JavascriptInterface public void mesure(String json) {
            if (json != null && json.length() <= 3000 && json.startsWith("{") && json.endsWith("}")) {
                android.util.Log.i("FangProfil", json);
            }
        }
'@
    $activity = Join-Path $session 'MainActivity.java'
    [IO.File]::WriteAllText($activity, $source.Replace($repere, $repere + [Environment]::NewLine + $pont))
    Write-Output "Profil de test, game.js SHA-256 : $original"
}

Write-Output '1/4  Ressources et manifeste Android'
Invoke-FangshiftTool -ToolPath $aapt2 -ToolArgs @('compile','--dir',(Join-Path $android 'res'),'-o',$compiled)
Invoke-FangshiftTool -ToolPath $aapt2 -ToolArgs @('link','-I',$plateforme,'--manifest',$manifest,'-o',$archive,$compiled)

Write-Output '2/4  Java et bytecode DEX'
Invoke-FangshiftTool -ToolPath $javac -ToolArgs (@('-encoding','UTF-8','-proc:none','-source','8','-target','8','-Xlint:-options','-bootclasspath',"$lambda;$plateforme",'-d',$classes,$activity,$portrait) + $extension)
$classFiles = @(Get-ChildItem -LiteralPath $classes -File -Filter '*.class' -Recurse | Select-Object -ExpandProperty FullName)
Invoke-FangshiftTool -ToolPath $java -ToolArgs (@('-cp',$d8,'com.android.tools.r8.D8','--release','--min-api','26','--lib',$plateforme,'--output',$dex) + $classFiles)

Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
$zip = [IO.Compression.ZipFile]::Open($archive,[IO.Compression.ZipArchiveMode]::Update)
try {
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Join-Path $dex 'classes.dex'),'classes.dex',[IO.Compression.CompressionLevel]::Optimal) | Out-Null
    # Sous Windows, AAPT2 peut conserver des barres obliques inverses dans
    # les sous-dossiers de -A. AssetManager exige des chemins avec /.
    foreach ($file in $assets) {
        $path = 'assets/' + $file.FullName.Substring($WebRoot.Length+1).Replace('\','/')
        $niveau = if ($path -match '\.(woff2|webp|png|jpg|jpeg|mesh|form|fold|drape|sleeve|lod)$') {
            [IO.Compression.CompressionLevel]::NoCompression
        } else {
            [IO.Compression.CompressionLevel]::Optimal
        }
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$file.FullName,$path,$niveau) | Out-Null
    }
} finally { $zip.Dispose() }

Write-Output '3/4  Alignement et signature de test Android'
Invoke-FangshiftTool -ToolPath $aligner -ToolArgs @('-f','4',$archive,$aligned)
# Seul le keystore de developpement standard Android est utilise par apksigner.
# Aucune cle de publication. Les valeurs de test par defaut passent par stdin.
@('android','android') | & $java -jar $signer sign --ks $cle --ks-key-alias androiddebugkey --ks-pass stdin --key-pass stdin --v4-signing-enabled false --out $signed $aligned
if ($LASTEXITCODE -ne 0) { throw 'Impossible de signer avec le keystore Android de test standard.' }

Write-Output '4/4  Verification de la signature et de tous les fichiers embarques'
Invoke-FangshiftTool -ToolPath $java -ToolArgs @('-jar',$signer,'verify','--verbose','--min-sdk-version','26',$signed)
Invoke-FangshiftTool -ToolPath $aligner -ToolArgs @('-c','4',$signed)
$badging = Invoke-FangshiftTool -ToolPath $aapt -ToolArgs @('dump','badging',$signed)
if (-not ($badging -match ("^package: name='" + [regex]::Escape($paquet) + "'"))) { throw 'Identifiant APK inattendu.' }
if (-not ($badging -match ("^launchable-activity: name='" + [regex]::Escape("$paquet.MainActivity") + "'"))) { throw 'Activite principale introuvable.' }
$trouvees = @($badging | ForEach-Object { if ($_ -match "^uses-permission[^:]*: name='([^']+)'") { $Matches[1] } })
if (Compare-Object -ReferenceObject $permissions -DifferenceObject $trouvees) { throw 'Liste de permissions inattendue.' }
Write-Output ("Paquet $paquet. Permissions : " + ($trouvees -join ', '))
$zip = [IO.Compression.ZipFile]::OpenRead($signed)
try {
    $code = $zip.GetEntry('classes.dex')
    if (-not $code) { throw 'Bytecode DEX manquant.' }
    # Le JS commun detecte la variante par la presence du pont. Seul le DEX
    # de l'edition Wi-Fi doit definir ce pont, un salon et une ecoute TCP.
    $lu = [IO.StreamReader]::new($code.Open(),[Text.Encoding]::ASCII,$false)
    try { $symboles = $lu.ReadToEnd() } finally { $lu.Dispose() }
    if (-not $symboles.Contains('FangshiftAndroid')) { throw 'Pont de jeu absent.' }
    foreach ($symbole in @('FangshiftWifi','fr/fangshift/wifi/','java/net/ServerSocket','android/net/nsd/NsdManager','javax/net/ssl/SSLSocket')) {
        if ($symboles.Contains($symbole) -ne [bool]$Wifi) { throw "Bytecode inattendu pour cette edition : $symbole" }
    }
    foreach ($file in $assets) {
        $path = 'assets/' + $file.FullName.Substring($WebRoot.Length+1).Replace('\','/')
        $entry = $zip.GetEntry($path)
        if (-not $entry) { throw "Fichier absent de l'APK : $path" }
        $stream = $entry.Open()
        try {
            $inside = Get-FangshiftDigest -Source $stream
        } finally { $stream.Dispose() }
        if ($inside -ne (Get-FangshiftFileDigest -Path $file.FullName)) { throw "Contenu modifie : $path" }
    }
} finally { $zip.Dispose() }
Copy-Item -LiteralPath $signed -Destination $target -Force
Write-Output "APK : $target"
Write-Output "Ressources web verifiees : $($assets.Count)"
Write-Output "SHA-256 : $(Get-FangshiftFileDigest -Path $target)"
