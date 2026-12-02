param([string]$Identity = 'domando-la-ola-deployer')
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $config = Join-Path (Get-Location) '.stellar'
    & stellar keys address $Identity --config-dir $config 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        & stellar keys generate $Identity --config-dir $config --network testnet --fund
        if ($LASTEXITCODE -ne 0) { throw 'Could not create/fund Testnet deployer' }
    }
    & "$PSScriptRoot/build.ps1"
    $id = & stellar contract deploy --wasm target/wasm32v1-none/release/domando_la_ola.wasm --source $Identity --network testnet --config-dir $config
    if ($LASTEXITCODE -ne 0) { throw 'Deployment failed' }
    $id = ($id | Select-Object -Last 1).Trim()
    if ($id -notmatch '^C[A-Z2-7]{55}$') { throw 'Invalid deployment response' }
    New-Item -ItemType Directory -Force deployments | Out-Null
    @{contractId=$id; network='testnet'; rpcUrl='https://soroban-testnet.stellar.org'; deployedAt=(Get-Date).ToUniversalTime().ToString('o')} | ConvertTo-Json | Set-Content deployments/testnet.json
    Write-Output "Contract ID: $id"
} finally { Pop-Location }
