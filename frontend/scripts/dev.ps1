$ErrorActionPreference = "Stop"

$frontendPath = Split-Path -Parent $PSScriptRoot
$repoRoot = Split-Path -Parent $frontendPath
$backendPath = Join-Path $repoRoot "backend"
$venvPath = Join-Path $backendPath ".venv"
$venvPython = Join-Path $venvPath "Scripts\\python.exe"
$requirementsPath = Join-Path $backendPath "requirements.txt"
$requirementsHashPath = Join-Path $venvPath ".requirements.sha256"
$buildRequirementsPath = Join-Path $backendPath "requirements-build.txt"
$buildRequirementsHashPath = Join-Path $venvPath ".requirements-build.sha256"
$needsInstall = $false

. (Join-Path $PSScriptRoot "dev-environment.ps1")

function Get-RustHostTarget {
  $rustcCommand = Get-Command rustc -CommandType Application -ErrorAction SilentlyContinue

  if (-not $rustcCommand) {
    return $null
  }

  $hostLine = (& $rustcCommand.Source -vV | Select-String "^host: ").Line

  if (-not $hostLine) {
    throw "Unable to determine the Rust host target."
  }

  return $hostLine.Replace("host: ", "").Trim()
}

if (-not (Test-Path $venvPython)) {
  Write-Host "Creating backend virtual environment..."
  python -m venv $venvPath
  $needsInstall = $true
}

$requirementsHash = (Get-FileHash -Path $requirementsPath -Algorithm SHA256).Hash

if (-not (Test-Path $requirementsHashPath)) {
  $needsInstall = $true
} else {
  $storedHash = (Get-Content -Path $requirementsHashPath -Raw).Trim()
  if ($storedHash -ne $requirementsHash) {
    $needsInstall = $true
  }
}

if ($needsInstall) {
  Write-Host "Installing backend dependencies..."
  & $venvPython -m pip install -r $requirementsPath | Out-Host
  Set-Content -Path $requirementsHashPath -Value $requirementsHash -NoNewline
} else {
  Write-Host "Backend dependencies unchanged. Skipping install."
}

$hostTarget = Get-RustHostTarget

if (-not $hostTarget) {
  Write-Warning "Rust toolchain not found. Skipping desktop backend sidecar preparation. Tauri desktop commands still require Rust."
} else {
  $sidecarBinary = Join-Path $frontendPath "src-tauri\\binaries\\fincap-backend-$hostTarget.exe"

  if (-not (Test-Path $sidecarBinary)) {
  $buildRequirementsHash = (Get-FileHash -Path $buildRequirementsPath -Algorithm SHA256).Hash
  $needsBuildInstall = $false

  if (-not (Test-Path $buildRequirementsHashPath)) {
    $needsBuildInstall = $true
  } else {
    $storedBuildHash = (Get-Content -Path $buildRequirementsHashPath -Raw).Trim()
    if ($storedBuildHash -ne $buildRequirementsHash) {
      $needsBuildInstall = $true
    }
  }

  if ($needsBuildInstall) {
    Write-Host "Installing backend build dependencies..."
    & $venvPython -m pip install -r $buildRequirementsPath | Out-Host
    Set-Content -Path $buildRequirementsHashPath -Value $buildRequirementsHash -NoNewline
  }

  Write-Host "Preparing desktop backend sidecar..."
  & $venvPython (Join-Path $backendPath "build_sidecar.py") | Out-Host
  }
}

$ports = Set-FinCapDevEnvironment
$backendProcess = $null
$startedBackend = $false

try {
  Write-Host "Frontend dev server: $($ports.FrontendUrl)"
  Write-Host "Backend service: $($ports.BackendUrl)"
  Write-Host "HMR port: $($ports.HmrPort)"

  if ($env:FINCAP_DEV_SKIP_FRONTEND -eq "1") {
    Write-Host "Skipping backend and frontend launch because FINCAP_DEV_SKIP_FRONTEND=1."
    exit 0
  }

  Write-Host "Starting backend on $($ports.BackendUrl) ..."
  $previousBackendReload = $env:FINCAP_BACKEND_RELOAD
  $env:FINCAP_BACKEND_RELOAD = "1"
  try {
    $backendProcess = Start-Process -FilePath $venvPython -ArgumentList "run.py" -WorkingDirectory $backendPath -PassThru
  } finally {
    if ($null -eq $previousBackendReload) {
      Remove-Item Env:FINCAP_BACKEND_RELOAD -ErrorAction SilentlyContinue
    } else {
      $env:FINCAP_BACKEND_RELOAD = $previousBackendReload
    }
  }
  $startedBackend = $true
  Start-Sleep -Seconds 2

  pnpm run dev:vite
} finally {
  if ($startedBackend -and $backendProcess -and -not $backendProcess.HasExited) {
    Stop-Process -Id $backendProcess.Id
  }
}
