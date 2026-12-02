param([ValidateSet('extend','restore')][string]$Action='extend', [string]$Identity='domando-la-ola-deployer')
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $id = (Get-Content deployments/testnet.json -Raw | ConvertFrom-Json).contractId
    $config = Join-Path (Get-Location) '.stellar'
    $params = @('contract',$Action,'--id',$id,'--source',$Identity,'--network','testnet','--config-dir',$config)
    if ($Action -eq 'extend') { $params += @('--ledgers-to-extend','120960') }
    & stellar @params
    if ($LASTEXITCODE -ne 0) { throw 'Instance maintenance failed' }
    $params = @('contract',$Action,'--wasm','target/wasm32v1-none/release/domando_la_ola.wasm','--source',$Identity,'--network','testnet','--config-dir',$config)
    if ($Action -eq 'extend') { $params += @('--ledgers-to-extend','120960') }
    & stellar @params
    if ($LASTEXITCODE -ne 0) { throw 'Code maintenance failed' }
} finally { Pop-Location }
