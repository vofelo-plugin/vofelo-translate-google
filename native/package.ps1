$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$out = [IO.Directory]::CreateDirectory((Join-Path $root 'out')).FullName
$manifest = Get-Content -Raw -Encoding UTF8 -LiteralPath "$root/plugin.json" | ConvertFrom-Json
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
$target = [IO.Directory]::CreateDirectory("$out/stage-$([guid]::NewGuid())").FullName
Copy-Item -LiteralPath "$root/plugin.json","$root/../LICENSE" -Destination $target
if (Test-Path -LiteralPath "$root/../NOTICE") { Copy-Item -LiteralPath "$root/../NOTICE" -Destination $target }
Copy-Item -LiteralPath "$root/main.js" -Destination $target
# Always use slash-separated paths and stable timestamps, including on .NET Framework.
function Write-DistributionArchive([string]$Directory,[string]$Path) {
    $archive = [IO.Compression.ZipFile]::Open($Path,[IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($file in Get-ChildItem -LiteralPath $Directory -File -Recurse | Sort-Object FullName) {
            $name = $file.FullName.Substring($Directory.Length + 1).Replace('\','/')
            $entry = $archive.CreateEntry($name)
            $entry.LastWriteTime = [DateTimeOffset]::new(2000,1,1,0,0,0,[TimeSpan]::Zero)
            $inputFile = $file.OpenRead()
            try {
                $stream = $entry.Open()
                try { $inputFile.CopyTo($stream) } finally { $stream.Dispose() }
            } finally { $inputFile.Dispose() }
        }
    } finally { $archive.Dispose() }
}
$pending = Join-Path $out ("package-" + [guid]::NewGuid() + ".zip")
$destination = Join-Path $out "$($manifest.id)-$($manifest.version).vofplugin"
Write-DistributionArchive $target $pending
Move-Item -LiteralPath $pending -Destination $destination -Force
Get-FileHash -LiteralPath $destination -Algorithm SHA256 | Format-List Path,Hash
