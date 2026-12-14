$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$outDir = Join-Path $PSScriptRoot "server\out"
if (-not (Test-Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir -Force | Out-Null
}

Write-Host "Compiling PolyCompile Studio server..." -ForegroundColor Cyan
javac -d $outDir (Join-Path $PSScriptRoot "server\CompilerServer.java")

$port = if ($env:PORT) { $env:PORT } else { "8080" }
Write-Host "Starting server on http://127.0.0.1:$port" -ForegroundColor Green
Start-Process "http://127.0.0.1:$port"
java -cp $outDir CompilerServer $port
