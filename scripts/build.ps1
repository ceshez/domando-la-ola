$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    & stellar contract build
    if ($LASTEXITCODE -ne 0) { throw 'Contract build failed' }
} finally { Pop-Location }
