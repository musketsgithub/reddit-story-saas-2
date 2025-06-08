# Reddit Story SaaS - Execute Endpoint Ping Script
# This script pings the /api/automated-jobs/execute endpoint every minute

$endpoint = "http://localhost:3000/api/automated-jobs/execute"
$logFile = "execute-ping.log"

function Write-Log {
    param($message)
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $logEntry = "[$timestamp] $message"
    Write-Host $logEntry
    Add-Content -Path $logFile -Value $logEntry
}

Write-Log "Starting execute endpoint ping..."

try {
    $response = Invoke-RestMethod -Uri $endpoint -Method POST -ContentType "application/json" -TimeoutSec 30
    
    if ($response) {
        Write-Log "SUCCESS: Execute endpoint responded successfully"
        Write-Log "Response: $($response | ConvertTo-Json -Compress)"
    } else {
        Write-Log "SUCCESS: Execute endpoint responded (no content)"
    }
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    $statusDescription = $_.Exception.Response.StatusDescription
    Write-Log "ERROR: Failed to ping execute endpoint - Status: $statusCode $statusDescription"
    Write-Log "Error details: $($_.Exception.Message)"
}

Write-Log "Ping completed"
Write-Log "----------------------------------------" 