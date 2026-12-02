$ErrorActionPreference = 'Stop'
$settings = & stellar network settings --network testnet --output json
if ($LASTEXITCODE -ne 0) { throw 'Could not query Testnet' }
($settings | ConvertFrom-Json).updated_entry | Where-Object { $_.state_archival -or $_.scp_timing } | ConvertTo-Json -Depth 10
