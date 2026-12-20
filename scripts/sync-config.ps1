param(
  [string]$EnvFile = (Join-Path $PSScriptRoot "..\.env"),
  [string]$OutFile = (Join-Path $PSScriptRoot "..\config.js")
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $EnvFile)) {
  throw "Missing $EnvFile. Copy .env.example to .env and add WEATHER_API_KEY."
}

$values = @{}
foreach ($line in Get-Content $EnvFile) {
  $trimmed = $line.Trim()
  if (-not $trimmed -or $trimmed.StartsWith("#")) { continue }
  $pair = $trimmed -split "=", 2
  if ($pair.Count -eq 2) { $values[$pair[0].Trim()] = $pair[1].Trim() }
}

$weatherKey = $values["WEATHER_API_KEY"]
if (-not $weatherKey) { throw "WEATHER_API_KEY is not set in $EnvFile." }

$escaped = $weatherKey.Replace("\", "\\").Replace('"', '\"')
$content = @"
// Generated from .env by scripts/sync-config.ps1.
// This key is intentionally public: WeatherAPI is called straight from the browser.
window.SKYCRED_CONFIG = Object.freeze({
  WEATHER_API_KEY: "$escaped"
});
"@

Set-Content -Path $OutFile -Value $content -Encoding utf8
Write-Host "Wrote config.js from $EnvFile"
