# Run from the T03 folder. Use a fresh directory with no repository or answer key.
$ErrorActionPreference = 'Stop'
$work = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $work | Out-Null
$inputPath = Join-Path $work 'input.txt'
$outputPath = Join-Path $work 'predictions.json'
$promptLines = node evaluation/prompt.js
if ($LASTEXITCODE -ne 0) { throw 'Catalog discovery failed' }
[IO.File]::WriteAllLines($inputPath, [string[]]$promptLines, [Text.UTF8Encoding]::new($false))
$previousEncoding = $OutputEncoding
try {
  $OutputEncoding = [Text.UTF8Encoding]::new($false)
  Get-Content -Raw -Encoding UTF8 -LiteralPath $inputPath |
    codex exec --ephemeral --ignore-user-config --skip-git-repo-check --sandbox read-only --cd $work -o $outputPath -
  if ($LASTEXITCODE -ne 0) { throw 'Model run failed' }
} finally {
  $OutputEncoding = $previousEncoding
}
Write-Output "Predictions saved in $outputPath"
node evaluation/score.js $outputPath
exit $LASTEXITCODE
