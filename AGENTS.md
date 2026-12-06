# AGENTS.md — AI 에이전트 설치·운영 지침

사용자가 이 GitHub 저장소 URL을 전달하며 **"설치해줘"**라고 요청하면 아래 순서대로 실행하세요.

## 1. 사전 환경 확인 (Windows x64 + NVIDIA GPU)
- `nvidia-smi`로 NVIDIA GPU VRAM과 드라이버 CUDA 버전을 확인합니다. (CUDA 12.4 이상 호환 드라이버 필요)
- `Get-CimInstance Win32_ComputerSystem`으로 시스템 RAM을 확인하고, `Get-PSDrive C`로 디스크 여유 공간을 확인합니다.

## 2. 사양별 권장 양자화 선택
- **RTX 16GB+ / RAM 32GB+ / 여유 45GB+**: `AD-Q4_K_M` (기본값, 35.9 GiB)
- **RTX 12~16GB / RAM 24~32GB**: `AD-IQ4_XS` (33.0 GiB) 또는 `AD-IQ3_S` (29.0 GiB)
- **RAM 16GB / 여유 30GB+**: `AD-IQ2_XS` (22.6 GiB)

## 3. 비대화형 원클릭 설치 실행
Python 등 별도 런타임 없이 순수 PowerShell + Windows 기본 `curl.exe`로 동작합니다.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Quant AD-Q4_K_M
```

- 다운로드 내용:
  - 공식 `ggml-org/llama.cpp` Windows CUDA 12.4 빌드 + `cudart` DLL
  - `AtomicChat/Qwen4-35B-A3B-Uncensored-GGUF` (선택한 양자화 + `mmproj` 비전 파일)
  - 내장 Llama Chat 웹 UI 자동 추출(`webui-ko/`) + 한국어 패치(`ko-ui.js`) 삽입
  - 바탕화면 `Qwen4 무검열 AI.lnk` 바로가기 생성

## 4. 실행 및 검증
- 실행: `.\run-qwen4.bat` (또는 바탕화면 `Qwen4 무검열 AI.lnk`)
- 확인: `http://127.0.0.1:8080/health`가 `200 OK`를 반환하고, `http://127.0.0.1:8080/ko-ui.js`가 로드되면 완료입니다.
- 기본 UI 설정(`ui-config.json`): 한국어 전용 시스템 프롬프트 + Qwen4 Thinking 모드 권장 샘플링(`temperature=1.0`, `top_p=0.95`, `top_k=20`, `min_p=0.0`, `repeat_penalty=1.0`)이 `--ui-config-file`로 자동 적용됩니다.
