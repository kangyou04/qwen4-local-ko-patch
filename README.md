# Qwen4 Local Korean Patch (Qwen4-35B 무검열 로컬 한국어 패치 런처)

Windows PC(NVIDIA GPU)에서 **Qwen4-35B-A3B Uncensored (GGUF)**와 **llama.cpp 에이전트 모드(`--agent`)**를 **100% 로컬·오프라인**으로 실행하고, 내장 **Llama Chat 웹 UI 전체(메뉴·도구 승인 팝업·설정 87개 설명문·가져오기/내보내기)를 한국어로 패치**해 주는 원클릭 런처입니다.

## AI 에이전트에게 설치 맡기기 (가장 빠른 방법)

Claude Code, Codex, Antigravity, Cursor 등에 이 저장소 주소를 붙여넣고 아래처럼 말하면 자동으로 사양을 확인하고 설치해 줍니다. ([AGENTS.md](./AGENTS.md) 포함)

> `"이 GitHub 저장소 내 PC 사양에 맞게 설치해줘"`

## 직접 설치하기 (Python 불필요)

1. 이 저장소를 다운로드(ZIP 압축 해제 또는 `git clone`)합니다.
2. **`install.bat`을 더블클릭**하고 원하는 양자화 번호(1~4번)를 선택합니다.
   - 또는 PowerShell에서 바로 실행:
     ```powershell
     powershell -ExecutionPolicy Bypass -File .\install.ps1 -Quant AD-Q4_K_M
     ```
3. 설치가 끝나면 바탕화면의 **`Qwen4 무검열 AI`** 아이콘을 더블클릭해 실행합니다.

## 주요 기능

- **Llama Chat 한국어 UI 패치 (`ko-ui.js`)**: 영어 전용인 `llama-server` 기본 UI의 사이드바, `+` 메뉴, 도구 승인 팝업(`이번 한 번만 허용` / `거부`), 설정 창 전체 항목과 87개 설명문, `가져오기 / 내보내기` 탭까지 완전 한글화 (Python 설치 불필요)
- **초기 한국어 설정 자동 적용 (`ui-config.json`)**: 처음 실행해도 한국어 전용 시스템 프롬프트(중국어·영어 혼용 방지), Qwen4 공식 Thinking 모드 샘플링(`temperature 1.0`, `top_p 0.95`, `top_k 20`, `min_p 0.0`), 그리고 **`컨텍스트에서 추론 내용 제외(excludeReasoningFromContext)`**가 기본 적용되어 긴 대화에서도 토큰이 빨리 차지 않음
- **전용 데스크톱 앱 창 모드**: 주소창·탭 없는 깔끔한 독립 프로그램 창(`--app`)으로 실행
- **크롬·네이버 웨일·엣지 사이드 패널 확장 프로그램 v3.0 (`chrome-extension/`)**:
  - **통합 채팅 + 로컬 브라우저 조작 에이전트 (`agent.js`)**: 별도 모드 전환 없이 하나의 채팅창에서 *"네이버 열어줘 / 검색창에 날씨 검색해줘 / 36번 클릭해줘"* 지시로 클릭·입력·스크롤·페이지 이동 자동 수행 (새 탭 자동 이동 지원)
  - **Set-of-Mark `[1]~[70]` 주황색 번호 배지 (`🔢 번호 표시`)** + **안전 승인 팝업** (`매 단계 승인` 기본 ON, 해제 시 결제·삭제·전송 등 위험 동작만 승인, 최대 10단계 제한, 즉시 중지)
  - 마크다운 렌더링·코드 복사, 6종 역할 프리셋 + 설정 창, **유튜브 자막 자동 요약**, **답글 3가지 톤 초안**, **웹 이미지 우클릭 바로 분석/프롬프트 추출**, 화면 캡처, 드래그 앤 드롭·`Ctrl+V` 이미지 붙여넣기, **대화 자동 저장·불러오기·`.md` 내보내기** 지원
- **에이전트 + 비전 + 대용량 컨텍스트**: `--agent`(로컬 파일 읽기/쓰기/검색/터미널) + `--mmproj`(이미지 인식) + 기본 **`64K` 컨텍스트** (`-ctk q8_0 -ctv q8_0` KV 캐시 압축 적용, `.\run-qwen4.ps1 -ContextSize 131072`로 **128K** 확장 가능) + SSD PLE 지연 로딩(`--lazy-mode on`)
- **100% 로컬·오프라인**: `127.0.0.1:8080` 로컬 루프백 전용, 외부 서버 전송 없음

## 크롬 / 네이버 웨일 / 엣지 사이드 패널 확장 프로그램 설치

로컬 Qwen4 서버(`run-qwen4.bat`)가 켜진 상태에서 브라우저 오른쪽 사이드 패널로 바로 띄워 현재 화면과 웹페이지를 분석할 수 있습니다.

1. 브라우저 주소창에 입력:
   - **크롬**: `chrome://extensions`
   - **네이버 웨일**: `whale://extensions`
   - **엣지**: `edge://extensions`
2. 오른쪽 위 **개발자 모드**를 켭니다.
3. **압축해제된 확장 프로그램 로드** 클릭 → 이 저장소의 `chrome-extension` 폴더를 선택합니다.
4. 툴바의 **`Q4`** 아이콘을 클릭하면 사이드 패널이 열립니다. (통합 채팅 + 브라우저 조작 에이전트 `🔢 번호 표시`, 원클릭 페이지·유튜브 요약, 답글 3톤, 화면 캡처 분석, 이미지 우클릭 ComfyUI 프롬프트 추출 지원)

## 시스템 요구사항

- **OS**: Windows 10 / 11 (x64)
- **GPU**: **NVIDIA RTX GPU 필수** (CUDA 12.4 호환 최신 드라이버, 16GB VRAM 권장)
- **RAM**: 32GB 권장 (`AD-IQ2_XS` 선택 시 16GB에서도 구동 가능)
- **저장공간**: 약 40GB 이상 여유 공간 (SSD 권장)

### 양자화 버전 선택 가이드

| 옵션 (`-Quant`) | 파일 크기 | 권장 환경 |
| :--- | ---: | :--- |
| `AD-Q4_K_M` *(기본값)* | 35.9 GiB | RTX 16GB+ / RAM 32GB+ (품질·속도 최고 균형) |
| `AD-IQ4_XS` | 33.0 GiB | RTX 16GB / RAM 24~32GB |
| `AD-IQ3_S` | 29.0 GiB | 용량·속도 절약형 |
| `AD-IQ2_XS` | 22.6 GiB | RAM 16GB 환경 |

## 함께 쓰면 좋은 추천 공개 스킬 (External Skills)

Llama Chat 에이전트 모드에서는 작업 폴더에 마크다운(`.md`) 스킬 파일을 두고 `@파일명.md`로 불러와 활용할 수 있습니다. 아래는 [mattpocock/skills](https://github.com/mattpocock/skills) (Skills For Real Engineers) 중 로컬 Qwen4와 궁합이 좋은 추천 스킬입니다.

| 스킬 | 용도 | 원본 출처 |
| :--- | :--- | :--- |
| **`grill-me`** | 아이디어·기획안의 허점을 날카롭게 질문하며 검증 (무검열 모델과 궁합 최상) | [mattpocock/skills](https://github.com/mattpocock/skills) |
| **`to-spec`** | 막연한 아이디어를 명확한 기획·스펙 문서로 정리 | [mattpocock/skills](https://github.com/mattpocock/skills) |
| **`codebase-design`** | 깊은 모듈·깔끔한 코드 아키텍처 설계 | [mattpocock/skills](https://github.com/mattpocock/skills) |
| **`prototype`** | 설계 검증용 빠른 프로토타입 구상 | [mattpocock/skills](https://github.com/mattpocock/skills) |
| **`code-review`** | 코드 변경사항 및 잠재 버그 리뷰 | [mattpocock/skills](https://github.com/mattpocock/skills) |

> 위 스킬 파일은 본 저장소에 재배포하지 않습니다. 각 원본 저장소에서 직접 다운로드해 작업 폴더에 두고 `@` 멘션으로 사용해 주세요.

## 보안 및 주의사항

- 모델 파일(`.gguf`)은 실행 코드가 포함될 수 없는 순수 텐서+메타데이터 포맷이며, `llama-server`는 `127.0.0.1` 로컬 주소로만 바인딩됩니다.
- `--agent` 모드는 사용자 승인(`이번 한 번만 허용`) 후 실제 파일 수정·명령 실행이 가능하므로, 승인 팝업에서 실행 내용을 반드시 확인하세요.

## 크레딧 및 라이선스

- 본 런처 및 한국어 UI 패치(`ko-ui.js`): **MIT License**
- 추론 엔진: [ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp) (MIT)
- 기반 모델: [Qwen/Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B) / [AtomicChat/Qwen4-35B-A3B-Uncensored-GGUF](https://huggingface.co/AtomicChat/Qwen4-35B-A3B-Uncensored-GGUF) (Apache-2.0)
