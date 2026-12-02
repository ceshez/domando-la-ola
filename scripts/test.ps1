$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    & cargo test --locked
    if ($LASTEXITCODE -ne 0) { throw 'Contract tests failed' }
    & cargo fmt --all --check
    if ($LASTEXITCODE -ne 0) { throw 'Rust formatting check failed' }
} finally { Pop-Location }
