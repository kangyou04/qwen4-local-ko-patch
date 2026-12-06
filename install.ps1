param(
  [ValidateSet("AD-Q4_K_M", "AD-IQ4_XS", "AD-IQ3_S", "AD-IQ2_XS", "AD-IQ2_XXS")]
  [string]$Quant = "AD-Q4_K_M",
  [string]$LlamaTag = "b13023",
  [switch]$Interactive,
  [switch]$SkipShortcut
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"

$base = $PSScriptRoot
$llamaDir = Join-Path $base "llama-cpp"
$modelsDir = Join-Path $base "models"
$webuiDir = Join-Path $base "webui-ko"
$tmpDir = Join-Path $base "_downloads"

if ($Interactive) {
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host " Qwen4-35B-A3B 무검열 로컬 AI (한국어 UI 패치) 설치" -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host " 1. AD-Q4_K_M  (35.9 GiB) - 권장: RTX 16GB + RAM 32GB"
  Write-Host " 2. AD-IQ4_XS  (33.0 GiB) - Q4 대비 약간 가벼움"
  Write-Host " 3. AD-IQ3_S   (29.0 GiB) - 용량·속도 절약형"
  Write-Host " 4. AD-IQ2_XS  (22.6 GiB) - 최소 용량 (RAM 16GB 환경)"
  Write-Host ""
  $pick = Read-Host "다운로드할 버전 번호를 입력하세요 (기본값 1)"
  switch ($pick.Trim()) {
    "2" { $Quant = "AD-IQ4_XS" }
    "3" { $Quant = "AD-IQ3_S" }
    "4" { $Quant = "AD-IQ2_XS" }
    default { $Quant = "AD-Q4_K_M" }
  }
  Write-Host "선택한 모델: $Quant" -ForegroundColor Green
  Write-Host ""
}

New-Item -ItemType Directory -Force -Path $llamaDir, $modelsDir, $webuiDir, $tmpDir | Out-Null

Write-Host "=== 1/4. llama.cpp ($LlamaTag, Windows CUDA 12.4) 다운로드 ===" -ForegroundColor Cyan
$zip1 = Join-Path $tmpDir "llama-$LlamaTag-bin-win-cuda-12.4-x64.zip"
$zip2 = Join-Path $tmpDir "cudart-llama-bin-win-cuda-12.4-x64.zip"

if (-not (Test-Path (Join-Path $llamaDir "llama-server.exe"))) {
  & curl.exe -fL -C - --retry 5 --retry-delay 3 -o $zip1 "https://github.com/ggml-org/llama.cpp/releases/download/$LlamaTag/llama-$LlamaTag-bin-win-cuda-12.4-x64.zip"
  if ($LASTEXITCODE -ne 0) { throw "llama.cpp 다운로드 실패" }
  & curl.exe -fL -C - --retry 5 --retry-delay 3 -o $zip2 "https://github.com/ggml-org/llama.cpp/releases/download/$LlamaTag/cudart-llama-bin-win-cuda-12.4-x64.zip"
  if ($LASTEXITCODE -ne 0) { throw "cudart 다운로드 실패" }
  Expand-Archive -Path $zip1 -DestinationPath $llamaDir -Force
  Expand-Archive -Path $zip2 -DestinationPath $llamaDir -Force
  Remove-Item -Path $zip1, $zip2 -Force -ErrorAction SilentlyContinue
} else {
  Write-Host "이미 llama-server.exe가 존재합니다. 건너뜁니다." -ForegroundColor Gray
}

Write-Host "=== 2/4. Qwen4-35B-A3B Uncensored ($Quant) + Vision(mmproj) 다운로드 ===" -ForegroundColor Cyan
$mmproj = Join-Path $modelsDir "mmproj-Qwen4-35B-A3B-BF16.gguf"
$model = Join-Path $modelsDir "Qwen4-35B-A3B-Uncensored-$Quant.gguf"

& curl.exe -fL -C - --retry 10 --retry-delay 5 -o $mmproj "https://huggingface.co/AtomicChat/Qwen4-35B-A3B-Uncensored-GGUF/resolve/main/mmproj-Qwen4-35B-A3B-BF16.gguf"
if ($LASTEXITCODE -ne 0) { throw "mmproj 다운로드 실패" }

& curl.exe -fL -C - --retry 10 --retry-delay 5 -o $model "https://huggingface.co/AtomicChat/Qwen4-35B-A3B-Uncensored-GGUF/resolve/main/Qwen4-35B-A3B-Uncensored-$Quant.gguf"
if ($LASTEXITCODE -ne 0) { throw "모델 다운로드 실패" }

Write-Host "=== 3/4. 한국어 UI 패치 (webui-ko) 자동 추출 (Python 불필요) ===" -ForegroundColor Cyan
Copy-Item -Path (Join-Path $base "ko-ui.js") -Destination (Join-Path $webuiDir "ko-ui.js") -Force

function Fetch-GzipBytes([string]$url) {
  $req = [System.Net.HttpWebRequest]::Create($url)
  $req.AutomaticDecompression = [System.Net.DecompressionMethods]::GZip -bor [System.Net.DecompressionMethods]::Deflate
  $req.Timeout = 10000
  $resp = $req.GetResponse()
  try {
    $ms = New-Object System.IO.MemoryStream
    $resp.GetResponseStream().CopyTo($ms)
    return $ms.ToArray()
  } finally {
    $resp.Close()
  }
}

$tempPort = 18089
$tempBaseUrl = "http://127.0.0.1:$tempPort"
$tempProc = Start-Process -FilePath (Join-Path $llamaDir "llama-server.exe") -ArgumentList @(
  "-m", $model, "--host", "127.0.0.1", "--port", "$tempPort",
  "--load-mode", "mmap", "--lazy-mode", "on", "-ngl", "0", "-c", "512"
) -PassThru -WindowStyle Hidden

$ok = $false
for ($i = 0; $i -lt 45; $i++) {
  Start-Sleep -Seconds 2
  if ($tempProc.HasExited) { break }
  try {
    $r = Invoke-WebRequest -Uri "$tempBaseUrl/health" -TimeoutSec 2 -UseBasicParsing
    if ($r.StatusCode -eq 200) { $ok = $true; break }
  } catch {}
}

if ($ok) {
  $visited = New-Object 'System.Collections.Generic.HashSet[string]'
  $queue = New-Object 'System.Collections.Generic.Queue[string]'
  foreach ($seed in @("/index.html", "/favicon.ico", "/favicon.svg", "/apple-touch-icon-180x180.png", "/manifest.webmanifest")) {
    $queue.Enqueue($seed)
  }
  $patterns = @(
    '(?:src|href)=["'']([^"''#?]+)["'']',
    'from\s*["'']([^"''#?]+\.(?:js|mjs|css))["'']',
    'import\s*\(\s*["'']([^"''#?]+\.(?:js|mjs|css))["'']\s*\)',
    '["'']((?:\.\.?/)+[^"''#?\s]+\.(?:js|mjs|css|woff2?|png|svg|ico|wasm|json))["'']',
    '["''](\.?/_app/[^"''#?\s]+)["'']'
  )
  $count = 0
  while ($queue.Count -gt 0) {
    $rel = $queue.Dequeue()
    if (-not $visited.Add($rel)) { continue }
    try {
      $bytes = Fetch-GzipBytes ($tempBaseUrl + $rel)
    } catch { continue }
    $localFile = Join-Path $webuiDir ($rel.TrimStart('/').Replace('/', '\'))
    $parentDir = Split-Path -Parent $localFile
    if (-not (Test-Path $parentDir)) { New-Item -ItemType Directory -Force -Path $parentDir | Out-Null }
    [System.IO.File]::WriteAllBytes($localFile, $bytes)
    $count++
    if ($rel -match '\.(html|js|mjs|css|webmanifest)$') {
      $txt = [System.Text.Encoding]::UTF8.GetString($bytes)
      $baseUri = New-Object System.Uri ($tempBaseUrl + $rel)
      foreach ($pat in $patterns) {
        foreach ($m in [regex]::Matches($txt, $pat)) {
          $ref = $m.Groups[1].Value
          if ($ref -match '^(https?:|data:|blob:|mailto:)' -or $ref -match '\$\{') { continue }
          try {
            $resolved = (New-Object System.Uri ($baseUri, $ref)).AbsolutePath
            if ($resolved.StartsWith('/') -and -not $visited.Contains($resolved)) {
              $queue.Enqueue($resolved)
            }
          } catch {}
        }
      }
    }
  }
  $idxPath = Join-Path $webuiDir "index.html"
  if (Test-Path $idxPath) {
    $html = [System.IO.File]::ReadAllText($idxPath, [System.Text.Encoding]::UTF8)
    if ($html -notmatch 'ko-ui\.js') {
      $html = $html -replace '</body>', "`t`t<script src=`"/ko-ui.js`"></script>`r`n`t</body>"
      [System.IO.File]::WriteAllText($idxPath, $html, (New-Object System.Text.UTF8Encoding($false)))
    }
    Write-Host "한국어 UI 패치 완료 ($count 개 정적 파일 추출 + ko-ui.js 적용)" -ForegroundColor Green
  }
} else {
  Write-Host "[경고] 임시 서버 응답이 지연되어 webui-ko 자동 추출을 완료하지 못했습니다." -ForegroundColor Yellow
}

if (-not $tempProc.HasExited) { Stop-Process -Id $tempProc.Id -Force -ErrorAction SilentlyContinue }
Remove-Item -Path $tmpDir -Recurse -Force -ErrorAction SilentlyContinue

if (-not $SkipShortcut) {
  Write-Host "=== 4/4. 바탕화면 바로가기 생성 ===" -ForegroundColor Cyan
  $desktop = [Environment]::GetFolderPath("Desktop")
  $lnkPath = Join-Path $desktop "Qwen4 무검열 AI.lnk"
  $ws = New-Object -ComObject WScript.Shell
  $sc = $ws.CreateShortcut($lnkPath)
  $sc.TargetPath = Join-Path $base "run-qwen4.bat"
  $sc.WorkingDirectory = $base
  $sc.Description = "Qwen4-35B-A3B Uncensored 로컬 AI (한국어 UI)"
  $sc.IconLocation = "%SystemRoot%\System32\shell32.dll,23"
  $sc.Save()
}

Write-Host ""
Write-Host "설치가 완료되었습니다! 바탕화면의 'Qwen4 무검열 AI' 또는 run-qwen4.bat를 실행하세요." -ForegroundColor Green
if ($Interactive) { Read-Host "창을 닫으려면 Enter를 누르세요" }
