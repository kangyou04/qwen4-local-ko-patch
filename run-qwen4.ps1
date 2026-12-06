param(
  [int]$ContextSize = 65536
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"

$base = $PSScriptRoot
$server = Join-Path $base "llama-cpp\llama-server.exe"
$model = (Get-ChildItem (Join-Path $base "models") -Filter "Qwen4-35B-A3B-Uncensored-*.gguf" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName)
$mmproj = Join-Path $base "models\mmproj-Qwen4-35B-A3B-BF16.gguf"
$webui = Join-Path $base "webui-ko"
$uiConfig = Join-Path $base "ui-config.json"
$port = 8080
$url = "http://127.0.0.1:$port"

function Open-AppWindow([string]$targetUrl) {
  $candidates = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
  )
  foreach ($exe in $candidates) {
    if (Test-Path $exe) {
      Start-Process -FilePath $exe -ArgumentList @("--app=$targetUrl", "--window-size=1280,860")
      return
    }
  }
  Start-Process $targetUrl
}

if (-not (Test-Path $server)) { Write-Host "[오류] llama-server.exe를 찾을 수 없습니다: $server" -ForegroundColor Red; Read-Host "Enter를 눌러 종료"; exit 1 }
if (-not (Test-Path $model))  { Write-Host "[오류] 모델 파일을 찾을 수 없습니다: $model" -ForegroundColor Red; Read-Host "Enter를 눌러 종료"; exit 1 }

try {
  $r = Invoke-WebRequest -Uri "$url/health" -TimeoutSec 2 -UseBasicParsing
  if ($r.StatusCode -eq 200) {
    Write-Host "이미 Qwen4 서버가 실행 중입니다. 전용 앱 창을 엽니다..." -ForegroundColor Green
    Open-AppWindow $url
    Start-Sleep -Seconds 2
    exit 0
  }
} catch {}

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " Qwen4-35B-A3B Uncensored (AD-Q4_K_M) + Vision + Agent Mode" -ForegroundColor Cyan
Write-Host " 컨텍스트: $ContextSize (KV q8_0) | 한국어 UI | 전용 데스크톱 앱 창 모드" -ForegroundColor Green
Write-Host " 모델 로딩이 끝나면 전용 창이 자동으로 열립니다: $url" -ForegroundColor Yellow
Write-Host " 종료하려면 이 창을 닫거나 Ctrl+C 를 누르세요." -ForegroundColor Gray
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

$watcherCmd = @"
`$candidates = @(
  "`$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "`${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "`$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
  "`${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "`$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
for (`$i=0; `$i -lt 180; `$i++) {
  Start-Sleep -Seconds 2
  try {
    `$r = Invoke-WebRequest -Uri '$url/health' -TimeoutSec 2 -UseBasicParsing
    if (`$r.StatusCode -eq 200) {
      `$opened = `$false
      foreach (`$exe in `$candidates) {
        if (Test-Path `$exe) { Start-Process -FilePath `$exe -ArgumentList @('--app=$url', '--window-size=1280,860'); `$opened = `$true; break }
      }
      if (-not `$opened) { Start-Process '$url' }
      break
    }
  } catch {}
}
"@
Start-Process -FilePath "powershell.exe" -ArgumentList @("-NoProfile", "-WindowStyle", "Hidden", "-Command", $watcherCmd) -WindowStyle Hidden

& $server `
  -m $model `
  --mmproj $mmproj `
  --agent `
  --path $webui `
  --ui-config-file $uiConfig `
  --host 127.0.0.1 `
  --port $port `
  --load-mode mmap `
  --lazy-mode on `
  --fit on `
  -c $ContextSize `
  -np 1 `
  -ctk q8_0 `
  -ctv q8_0 `
  --jinja

Write-Host ""
Read-Host "서버가 종료되었습니다. 창을 닫으려면 Enter를 누르세요"