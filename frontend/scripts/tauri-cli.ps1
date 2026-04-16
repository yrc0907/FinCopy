$ErrorActionPreference = "Stop"

$frontendPath = Split-Path -Parent $PSScriptRoot
$tauriCliPath = Join-Path $frontendPath "node_modules\\.bin\\tauri.cmd"

if (-not (Test-Path $tauriCliPath)) {
  throw "Tauri CLI is not installed. Run pnpm install first."
}

. (Join-Path $PSScriptRoot "dev-environment.ps1")

if ($args.Length -gt 0 -and $args[0] -eq "dev") {
  $ports = Set-FinCapDevEnvironment
  $devConfigOverride = @{ build = @{ devUrl = $ports.FrontendUrl } } | ConvertTo-Json -Compress
  $forwardedArgs = @()
  $tempConfigPath = Join-Path ([System.IO.Path]::GetTempPath()) "fincap.tauri.dev.override.json"

  if ($args.Length -gt 1) {
    $forwardedArgs = $args[1..($args.Length - 1)]
  }

  Write-Host "Tauri dev frontend: $($ports.FrontendUrl)"
  Write-Host "Tauri dev backend: $($ports.BackendUrl)"
  Set-Content -LiteralPath $tempConfigPath -Value $devConfigOverride -Encoding UTF8

  try {
    & $tauriCliPath $args[0] --config $tempConfigPath @forwardedArgs
    exit $LASTEXITCODE
  } finally {
    if (Test-Path $tempConfigPath) {
      Remove-Item -LiteralPath $tempConfigPath -Force
    }
  }
}

& $tauriCliPath @args
exit $LASTEXITCODE
