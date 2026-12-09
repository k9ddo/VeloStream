$hdrs = @{
  "Cookie" = "hd=on"
  "User-Agent" = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122.0.0.0"
  "X-Requested-With" = "XMLHttpRequest"
  "Referer" = "https://net22.cc/"
}

# Step 1: Search
$ts = [Math]::Floor([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())
$searchRes = Invoke-WebRequest "https://net22.cc/search.php?s=I+Hear+Your+Voice&t=$ts" -Headers $hdrs -UseBasicParsing
$id = ($searchRes.Content | ConvertFrom-Json).searchResult[0].id
Write-Host "ID = $id"

# Step 2: Real token
$playRes = Invoke-WebRequest "https://net22.cc/play.php" -Method POST `
  -Headers ($hdrs + @{"Content-Type"="application/x-www-form-urlencoded"}) `
  -Body "id=$id" -UseBasicParsing
$tok = ($playRes.Content | ConvertFrom-Json).h
Write-Host "Token = $tok"

# Step 3: Playlist
$ts2 = [Math]::Floor([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())
$plUrl = "https://net52.cc/playlist.php?id=$id&t=I+Hear+Your+Voice&h=$([Uri]::EscapeDataString($tok))&tm=$ts2"
$pl = (Invoke-WebRequest $plUrl -Headers $hdrs -UseBasicParsing).Content | ConvertFrom-Json
$rawFile = $pl[0].sources[0].file
Write-Host "Raw file = $rawFile"

# Step 4: Apply fix — replace in=unknown with real token
$m3u8 = if ($rawFile -match "^https?://") { $rawFile } else { "https://net52.cc$rawFile" }
$m3u8 = $m3u8 -replace "\?in=[^&]+", "?$tok"
Write-Host "Fixed M3U8 = $m3u8"

# Step 5: Fetch master M3U8 with token
$masterRes = Invoke-WebRequest $m3u8 -Headers $hdrs -UseBasicParsing
$master = [System.Text.Encoding]::UTF8.GetString($masterRes.Content)
Write-Host ""
Write-Host "=== Master M3U8 ==="
Write-Host $master

# Step 6: Pick 720p sub-manifest and verify CDN accepts it
$subLine = ($master -split "`n" | Where-Object { $_ -match "freecdn4" -and $_ -match "720p" } | Select-Object -First 1).Trim()
Write-Host ""
Write-Host "Sub-manifest URL: $subLine"
if ($subLine) {
  $subRes = Invoke-WebRequest $subLine -Headers @{"Referer"="https://net52.cc/";"User-Agent"="Mozilla/5.0";"Origin"="https://net52.cc"} -UseBasicParsing
  $subTxt = [System.Text.Encoding]::UTF8.GetString($subRes.Content)
  $lines = $subTxt -split "`n"
  Write-Host ""
  Write-Host "Sub-manifest lines: $($lines.Count)"
  Write-Host "First segment: $($lines | Where-Object { $_ -notmatch '^#' -and $_ -ne '' } | Select-Object -First 1)"
  Write-Host ""
  if ($subTxt -match "Only Valid") {
    Write-Host "FAIL - CDN still blocking"
  } else {
    Write-Host "SUCCESS - CDN accepted the token, video will play!"
  }
}
