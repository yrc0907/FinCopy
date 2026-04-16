$ErrorActionPreference = "Stop"

function Get-ListeningPortProcess {
  param(
    [Parameter(Mandatory = $true)]
    [int]$Port
  )

  return Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
}

function Get-AvailableTcpPort {
  param(
    [Parameter(Mandatory = $true)]
    [int]$StartPort,
    [int[]]$ExcludePorts = @()
  )

  $port = $StartPort

  while ($true) {
    if (($ExcludePorts -notcontains $port) -and -not (Get-ListeningPortProcess -Port $port)) {
      return $port
    }

    $port += 1
  }
}

function Get-PreferredOrAvailablePort {
  param(
    [Parameter(Mandatory = $true)]
    [string]$EnvironmentVariableName,
    [Parameter(Mandatory = $true)]
    [int]$DefaultPort,
    [int[]]$ExcludePorts = @()
  )

  $requestedPortValue = [Environment]::GetEnvironmentVariable($EnvironmentVariableName)

  $requestedPort = 0

  if ($requestedPortValue -and [int]::TryParse($requestedPortValue, [ref]$requestedPort)) {

    if (($ExcludePorts -notcontains $requestedPort) -and -not (Get-ListeningPortProcess -Port $requestedPort)) {
      return $requestedPort
    }
  }

  return Get-AvailableTcpPort -StartPort $DefaultPort -ExcludePorts $ExcludePorts
}

function Set-FinCapDevEnvironment {
  $frontendPort = Get-PreferredOrAvailablePort -EnvironmentVariableName "FINCAP_FRONTEND_PORT" -DefaultPort 1420
  $hmrPreferredPort = if ($frontendPort -ge 1421) { $frontendPort + 1 } else { 1421 }
  $hmrPort = Get-PreferredOrAvailablePort -EnvironmentVariableName "FINCAP_FRONTEND_HMR_PORT" -DefaultPort $hmrPreferredPort -ExcludePorts @($frontendPort)
  $backendPort = Get-PreferredOrAvailablePort -EnvironmentVariableName "FINCAP_BACKEND_PORT" -DefaultPort 8765

  $backendUrl = "http://127.0.0.1:$backendPort"
  $frontendUrl = "http://localhost:$frontendPort"

  $env:FINCAP_FRONTEND_PORT = "$frontendPort"
  $env:FINCAP_FRONTEND_HMR_PORT = "$hmrPort"
  $env:FINCAP_BACKEND_HOST = "127.0.0.1"
  $env:FINCAP_BACKEND_PORT = "$backendPort"
  $env:FINCAP_FRONTEND_URL = $frontendUrl
  $env:VITE_TTS_BACKEND_URL = $backendUrl

  return [PSCustomObject]@{
    FrontendPort = $frontendPort
    FrontendUrl = $frontendUrl
    HmrPort = $hmrPort
    BackendPort = $backendPort
    BackendUrl = $backendUrl
  }
}
