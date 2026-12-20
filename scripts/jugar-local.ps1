# Windows PowerShell 5.1. La ventana mantiene actualizado el QR de la mesa.
param([switch]$Check)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)

function Get-UmbralLanAddress {
    $wired = $null
    foreach ($adapter in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
        if ($adapter.OperationalStatus -ne 'Up' -or
            $adapter.NetworkInterfaceType -notin @('Wireless80211', 'Ethernet', 'GigabitEthernet', 'FastEthernetT')) {
            continue
        }
        # Windows puede quitar el adaptador justo al cambiar de red.
        try { $settings = $adapter.GetIPProperties() }
        catch [System.Net.NetworkInformation.NetworkInformationException] { continue }
        $gateway = $settings.GatewayAddresses | Where-Object {
            $_.Address.AddressFamily -eq 'InterNetwork' -and $_.Address.IPAddressToString -ne '0.0.0.0'
        }
        if (-not $gateway) { continue }
        foreach ($entry in $settings.UnicastAddresses) {
            $ip = $entry.Address.IPAddressToString
            if ($ip -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)') { continue }
            if ($adapter.NetworkInterfaceType -eq 'Wireless80211') { return $ip }
            if (-not $wired) { $wired = $ip }
        }
    }
    return $wired
}

Write-Host 'Preparando Umbral con Docker Desktop...'
$directory = Join-Path (Get-Location) '.umbral-lan'
[IO.Directory]::CreateDirectory($directory) | Out-Null
docker compose up -d --no-recreate --wait web
if ($LASTEXITCODE -ne 0) { throw 'Revisa que Docker Desktop este iniciado y volve a abrir Jugar Umbral.' }
$bindings = @(docker compose port web 80)
if ($LASTEXITCODE -ne 0 -or !$bindings.Count -or $bindings[0] -notmatch ':(\d+)$') { throw 'No se pudo leer el puerto de la mesa.' }
$port = [int]$Matches[1]
$table = "http://127.0.0.1:$port"
$path = Join-Path $directory 'umbral-lan.json'
$lastAddress = ''
Write-Host "Mesa en esta PC  $table"
Write-Host 'Deja abierta esta ventana para que el QR se actualice al cambiar de red.'

do {
    $address = Get-UmbralLanAddress
    $data = @{ ip = $address; updatedAt = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
    $pending = "$path.$PID.tmp"
    try {
        [IO.File]::WriteAllText($pending, ($data | ConvertTo-Json -Compress))
        if ([IO.File]::Exists($path)) { [IO.File]::Replace($pending, $path, [NullString]::Value) }
        else { [IO.File]::Move($pending, $path) }
    } catch [IO.IOException] {
        if ($Check) { throw }
        Write-Warning 'No se pudo actualizar la direccion del QR. Reintentando...'
        Start-Sleep -Seconds 4
        continue
    }
    if ($lastAddress -ne $address) {
        if ($address) {
            Write-Host "Celulares en la misma red  http://${address}:$port"
        } else {
            Write-Host 'Sin red local detectada. Conectate al Wi-Fi o ingresa la direccion en la mesa.'
        }
    }
    if ($Check) {
        $result = Invoke-RestMethod -Uri "$table/umbral-lan.json" -TimeoutSec 5
        if ($result.updatedAt -ne $data.updatedAt -or $result.ip -ne $address) { throw 'La mesa no recibio la IP actual.' }
        if ($address) {
            $ready = Invoke-RestMethod -Uri "http://${address}:$port/health/ready" -TimeoutSec 5
            if (-not $ready.ok) { throw 'El servidor no responde en la red local.' }
        }
        Write-Host 'Verificacion de la mesa completada.'
        break
    }
    if ($lastAddress -eq '') { Start-Process -FilePath $table }
    $lastAddress = $address
    Start-Sleep -Seconds 4
} while ($true)
