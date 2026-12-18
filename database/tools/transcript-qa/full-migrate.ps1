param()

$ErrorActionPreference = 'Stop'
$file = 'database/tools/transcript-qa/full-compose.yml'
$applied = docker compose -f $file exec -T db psql -X -qAt -v ON_ERROR_STOP=1 -U full_qa -d guidelingo_full_qa -c 'SELECT name FROM schema_migrations'
if ($LASTEXITCODE -ne 0 -or !$applied) { throw 'Full QA migration ledger is missing' }

foreach ($line in Get-Content database/deploy/migration-order.txt) {
    $migration = $line.Trim()
    if (!$migration -or $migration.StartsWith('#') -or $migration -in $applied) { continue }
    if ($migration -notmatch '^[0-9]{4}-[0-9]{2}-[0-9]{2}_[a-z0-9_]+\.sql$') { throw "Invalid migration name: $migration" }
    Write-Host "Applying to full QA: $migration"
    Get-Content -Raw -Encoding utf8 "database/migrations/$migration" | docker compose -f $file exec -T db psql -X -q -v ON_ERROR_STOP=1 -U full_qa -d guidelingo_full_qa
    if ($LASTEXITCODE -ne 0) { throw "Full QA migration failed: $migration" }
    docker compose -f $file exec -T db psql -X -q -v ON_ERROR_STOP=1 -U full_qa -d guidelingo_full_qa -c "INSERT INTO schema_migrations (name, applied_by) VALUES ('$migration', 'full QA')"
    if ($LASTEXITCODE -ne 0) { throw "Full QA ledger write failed: $migration" }
}
