param([switch]$Source, [switch]$Playtest)
$ErrorActionPreference="Stop"
$base = (Get-Location).Path
if ($Source -and $Playtest) {throw "Choose either the source archive or the playtest archive"}
if ($Playtest) {
  $name = "SCRAPSHIFT-6.0-preview3-playtest.zip"
  $root = $base
  $inputs = @("SCRAPSHIFT.html","PLAYTEST.html")
} elseif ($Source) {
  $name = "SCRAPSHIFT-6.0-preview3-source.zip"
  $root = $base
  $inputs = @('src','dist','server','server.cjs','Start-Server.cmd','SERVER.md','SERVER-NOTICES.txt','public','assets','scripts','tests','comparisons','index.html','tsconfig.json','package.json','package-lock.json','README.md','README.en.md','TEST-RESULTS.md','DEVELOPMENT.md','PLAYTEST.html','SCRAPSHIFT.html','.gitignore')
} else {
  $name = "SCRAPSHIFT-6.0-preview3-server.zip"
  $inputs = @("dist","server.cjs","Start-Server.cmd","SERVER.md","SERVER-NOTICES.txt")
  $root = $base
}
$files = foreach($file in $inputs) {
  $f = Get-Item -LiteralPath $file -Force
  if ($f.PSIsContainer) { Get-ChildItem -LiteralPath $f.FullName -Recurse -File -Force }
  else { $f }
}
$out = Join-Path $base $name
$stream = [IO.File]::Open($out,[IO.FileMode]::Create,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
$z = [IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Create)
try {
  foreach($f in $files) {
    $relative=[IO.Path]::GetRelativePath($root,$f.FullName).Replace('\','/')
    if($relative.StartsWith('..')){throw $relative}
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z,$f.FullName,$relative,[IO.Compression.CompressionLevel]::Fastest)
  }
} finally { $z.Dispose(); $stream.Dispose() }
$z=[IO.Compression.ZipFile]::OpenRead($out)
try{
  if($z.Entries.Count -ne $files.Count){throw "File count mismatch"}
  foreach($f in $files) {
    $relative=[IO.Path]::GetRelativePath($root,$f.FullName).Replace('\','/')
    $item=$z.GetEntry($relative)
    if ($null -eq $item -or $item.Length -ne $f.Length) { throw "Size mismatch in $relative" }
    $s=$item.Open()
    try{
      if ((Get-FileHash -InputStream $s).Hash -ne (Get-FileHash -LiteralPath $f.FullName).Hash){throw "Hash mismatch in $relative"}
    } finally {$s.Dispose()}
  }
  Write-Output "$name : $($z.Entries.Count) files verified byte for byte, $((Get-Item -LiteralPath $out).Length) bytes"
} finally {$z.Dispose()}
