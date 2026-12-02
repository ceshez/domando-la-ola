$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    & stellar contract bindings typescript --wasm target/wasm32v1-none/release/domando_la_ola.wasm --output-dir frontend/src/bindings --overwrite
    if ($LASTEXITCODE -ne 0) { throw 'Binding generation failed' }
} finally { Pop-Location }
