const API_BASE = "http://127.0.0.1:8080";
const SYSTEM_PROMPT =
  "모든 답변은 자연스러운 한국어로만 작성하세요. 중국어(한자)나 불필요한 영어를 섞지 마세요. 사용자가 첨부한 웹페이지 텍스트나 화면 이미지를 정확히 분석해 핵심을 간결하고 실용적으로 답하세요.";

let history = [];
let attachedImage = null; // data:image/jpeg;base64,...
let attachedPage = null;  // { title, url, text }
let abortController = null;

const $ = (id) => document.getElementById(id);
const elMessages = $("messages");
const elInput = $("input");
const elAttachBar = $("attachBar");
const elStatusDot = $("statusDot");
const elStatusText = $("statusText");
const elBtnSend = $("btnSend");
const elBtnStop = $("btnStop");
const elChkThinking = $("chkThinking");

async function checkServer() {
  try {
    const res = await fetch(`${API_BASE}/health`, { cache: "no-store" });
    if (res.ok) {
      elStatusDot.className = "dot online";
      elStatusText.textContent = "연결됨 (127.0.0.1:8080 · 로컬 전용)";
      return true;
    }
  } catch {}
  elStatusDot.className = "dot offline";
  elStatusText.textContent = "꺼짐 — 바탕화면 'Qwen4 무검열 AI'를 먼저 실행하세요";
  return false;
}

function renderAttachBar() {
  if (!attachedImage && !attachedPage) {
    elAttachBar.classList.add("hidden");
    elAttachBar.innerHTML = "";
    return;
  }
  elAttachBar.classList.remove("hidden");
  let html = "";
  if (attachedImage) {
    html += `<img class="attach-thumb" src="${attachedImage}" alt="캡처" />`;
  }
  const parts = [];
  if (attachedImage) parts.push("📸 화면 캡처");
  if (attachedPage) parts.push(`📄 ${attachedPage.title || "페이지 본문"} (${attachedPage.text.length}자)`);
  html += `<div class="attach-info">${escapeHtml(parts.join(" + "))}</div>`;
  html += `<button class="attach-remove" id="btnRemoveAttach" title="첨부 제거">✕</button>`;
  elAttachBar.innerHTML = html;
  $("btnRemoveAttach").onclick = () => {
    attachedImage = null;
    attachedPage = null;
    renderAttachBar();
  };
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

async function captureScreen() {
  const tab = await getActiveTab();
  if (!tab) throw new Error("활성 탭을 찾을 수 없습니다.");
  const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "jpeg", quality: 82 });
  attachedImage = dataUrl;
  renderAttachBar();
  return dataUrl;
}

async function extractPageText(selectionOnly = false) {
  const tab = await getActiveTab();
  if (!tab || !tab.id) throw new Error("활성 탭을 찾을 수 없습니다.");
  if (/^(chrome|edge|whale|about|chrome-extension):/i.test(tab.url || "")) {
    throw new Error("브라우저 내부 설정 페이지에서는 텍스트를 읽을 수 없습니다. (화면 캡처는 가능)");
  }
  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    args: [selectionOnly],
    func: (onlySel) => {
      if (onlySel) {
        return {
          title: document.title,
          url: location.href,
          text: (window.getSelection ? String(window.getSelection()) : "").trim().slice(0, 12000)
        };
      }
      const root = document.querySelector("article, main, [role='main']") || document.body;
      const raw = (root ? root.innerText : document.body.innerText) || "";
      const cleaned = raw.replace(/\n{3,}/g, "\n\n").trim().slice(0, 12000);
      return { title: document.title, url: location.href, text: cleaned };
    }
  });
  const data = results && results[0] && results[0].result;
  if (!data || !data.text) {
    throw new Error(selectionOnly ? "드래그로 선택한 텍스트가 없습니다." : "페이지에서 읽을 텍스트를 찾지 못했습니다.");
  }
  attachedPage = data;
  renderAttachBar();
  return data;
}

function appendUserBubble(text, imgUrl, pageMeta) {
  const welcome = elMessages.querySelector(".welcome");
  if (welcome) welcome.remove();

  const div = document.createElement("div");
  div.className = "msg user";
  let html = "";
  if (imgUrl) html += `<img class="msg-img" src="${imgUrl}" alt="첨부 화면" />`;
  if (pageMeta) html += `<div class="msg-badge">📄 ${escapeHtml(pageMeta.title || "웹페이지")} (${pageMeta.text.length}자)</div><br/>`;
  html += escapeHtml(text);
  div.innerHTML = html;
  elMessages.appendChild(div);
  elMessages.scrollTop = elMessages.scrollHeight;
}

function createAssistantBubble() {
  const div = document.createElement("div");
  div.className = "msg assistant";
  div.innerHTML = `
    <details class="thinking-box hidden">
      <summary>생각 과정 보기</summary>
      <div class="thinking-content"></div>
    </details>
    <div class="answer-content">생각 중...</div>
    <div class="msg-actions hidden">
      <button class="copy-btn">복사</button>
    </div>
  `;
  elMessages.appendChild(div);
  elMessages.scrollTop = elMessages.scrollHeight;
  return div;
}

async function sendMessage(overrideText = null) {
  const text = (overrideText !== null ? overrideText : elInput.value).trim();
  if (!text && !attachedImage && !attachedPage) return;
  if (abortController) return;

  const online = await checkServer();
  if (!online) {
    alert("로컬 Qwen4 서버(127.0.0.1:8080)가 꺼져 있습니다.\n바탕화면의 'Qwen4 무검열 AI' 아이콘을 먼저 실행해 주세요.");
    return;
  }

  const userPrompt = text || (attachedImage ? "이 화면을 자세히 분석해서 한국어로 설명해줘." : "이 내용을 핵심만 요약해줘.");
  const currentImg = attachedImage;
  const currentPage = attachedPage;

  if (overrideText === null) elInput.value = "";
  attachedImage = null;
  attachedPage = null;
  renderAttachBar();

  appendUserBubble(userPrompt, currentImg, currentPage);

  // Build API message content
  let combinedText = userPrompt;
  if (currentPage) {
    combinedText = `[현재 웹페이지 정보]\n제목: ${currentPage.title}\n주소: ${currentPage.url}\n본문:\n${currentPage.text}\n\n[사용자 요청]\n${userPrompt}`;
  }

  let content;
  if (currentImg) {
    content = [
      { type: "text", text: combinedText },
      { type: "image_url", image_url: { url: currentImg } }
    ];
  } else {
    content = combinedText;
  }

  history.push({ role: "user", content });

  const bubble = createAssistantBubble();
  const thinkBox = bubble.querySelector(".thinking-box");
  const thinkContent = bubble.querySelector(".thinking-content");
  const answerContent = bubble.querySelector(".answer-content");
  const actionsBar = bubble.querySelector(".msg-actions");
  const copyBtn = bubble.querySelector(".copy-btn");

  abortController = new AbortController();
  elBtnSend.classList.add("hidden");
  elBtnStop.classList.remove("hidden");

  let fullAnswer = "";
  let fullThinking = "";

  try {
    const body = {
      model: "qwen4",
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...history],
      stream: true,
      temperature: elChkThinking.checked ? 1.0 : 0.7,
      top_p: elChkThinking.checked ? 0.95 : 0.8,
      top_k: 20,
      chat_template_kwargs: elChkThinking.checked
        ? { enable_thinking: true, reasoning_effort: "high" }
        : { enable_thinking: false, reasoning_effort: "off" }
    };

    const res = await fetch(`${API_BASE}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: abortController.signal
    });

    if (!res.ok) {
      throw new Error(`서버 응답 오류 (HTTP ${res.status})`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const json = JSON.parse(payload);
          const delta = json.choices && json.choices[0] && json.choices[0].delta;
          if (!delta) continue;
          const rChunk = delta.reasoning_content || delta.reasoning || "";
          if (rChunk) {
            fullThinking += rChunk;
            thinkBox.classList.remove("hidden");
            thinkContent.textContent = fullThinking;
          }
          if (delta.content) {
            fullAnswer += delta.content;
            answerContent.textContent = fullAnswer;
          }
          elMessages.scrollTop = elMessages.scrollHeight;
        } catch {}
      }
    }

    if (!fullAnswer && fullThinking) {
      answerContent.textContent = "(추론 과정만 생성되었습니다. 위 '생각 과정 보기'를 확인하세요.)";
    } else if (!fullAnswer) {
      answerContent.textContent = "(응답이 비어 있습니다.)";
    }

    history.push({ role: "assistant", content: fullAnswer });
    actionsBar.classList.remove("hidden");
    copyBtn.onclick = async () => {
      await navigator.clipboard.writeText(fullAnswer);
      copyBtn.textContent = "복사됨!";
      setTimeout(() => (copyBtn.textContent = "복사"), 1200);
    };
  } catch (err) {
    if (err.name === "AbortError") {
      answerContent.textContent = fullAnswer ? `${fullAnswer}\n\n[생성 중지됨]` : "[생성 중지됨]";
    } else {
      answerContent.textContent = `오류: ${err.message}`;
    }
  } finally {
    abortController = null;
    elBtnSend.classList.remove("hidden");
    elBtnStop.classList.add("hidden");
  }
}

// File / Image Drag & Drop + File Picker + Ctrl+V Paste
function handleLocalFile(file) {
  if (!file) return;
  if (file.type && file.type.startsWith("image/")) {
    const reader = new FileReader();
    reader.onload = () => {
      attachedImage = reader.result;
      renderAttachBar();
    };
    reader.readAsDataURL(file);
  } else {
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result || "").slice(0, 16000);
      attachedPage = { title: file.name, url: "로컬 파일", text: txt };
      renderAttachBar();
    };
    reader.readAsText(file, "utf-8");
  }
}

const elFileInput = $("fileInput");
const elDropOverlay = $("dropOverlay");
$("btnFile").onclick = () => elFileInput.click();
elFileInput.onchange = (e) => {
  const f = e.target.files && e.target.files[0];
  if (f) handleLocalFile(f);
  elFileInput.value = "";
};

let dragDepth = 0;
window.addEventListener("dragenter", (e) => {
  e.preventDefault();
  dragDepth++;
  elDropOverlay.classList.remove("hidden");
});
window.addEventListener("dragover", (e) => {
  e.preventDefault();
});
window.addEventListener("dragleave", (e) => {
  e.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) elDropOverlay.classList.add("hidden");
});
window.addEventListener("drop", (e) => {
  e.preventDefault();
  dragDepth = 0;
  elDropOverlay.classList.add("hidden");
  const dt = e.dataTransfer;
  if (dt && dt.files && dt.files.length > 0) {
    handleLocalFile(dt.files[0]);
    return;
  }
  const droppedText = dt && dt.getData("text/plain");
  if (droppedText && droppedText.trim()) {
    attachedPage = { title: "드래그한 텍스트", url: "드롭", text: droppedText.trim().slice(0, 12000) };
    renderAttachBar();
  }
});

elInput.addEventListener("paste", (e) => {
  const items = e.clipboardData && e.clipboardData.items;
  if (!items) return;
  for (const item of items) {
    if (item.type && item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) {
        e.preventDefault();
        handleLocalFile(file);
        return;
      }
    }
  }
});

// Button bindings
$("btnCapture").onclick = async () => {
  try { await captureScreen(); } catch (e) { alert(e.message); }
};
$("btnReadPage").onclick = async () => {
  try { await extractPageText(false); } catch (e) { alert(e.message); }
};
$("btnSelection").onclick = async () => {
  try { await extractPageText(true); } catch (e) { alert(e.message); }
};
$("btnClear").onclick = () => {
  history = [];
  attachedImage = null;
  attachedPage = null;
  renderAttachBar();
  elMessages.innerHTML = `
    <div class="welcome">
      <div class="welcome-title">새 대화를 시작합니다</div>
      <div class="welcome-sub">화면 캡처나 페이지 글 첨부 버튼으로 바로 질문해 보세요.</div>
    </div>`;
};
elBtnSend.onclick = () => sendMessage();
elBtnStop.onclick = () => { if (abortController) abortController.abort(); };

elInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Quick actions
$("qaSummarize").onclick = async () => {
  try {
    await extractPageText(false);
    await sendMessage("이 웹페이지의 핵심 내용을 한국어로 5줄 이내로 명확하게 요약해줘.");
  } catch (e) { alert(e.message); }
};
$("qaTranslate").onclick = async () => {
  try {
    try {
      await extractPageText(true);
    } catch {
      await extractPageText(false);
    }
    await sendMessage("위 내용을 자연스러운 한국어로 번역하고, 핵심 요점도 3줄로 정리해줘.");
  } catch (e) { alert(e.message); }
};
$("qaVision").onclick = async () => {
  try {
    await captureScreen();
    await sendMessage("현재 보고 있는 화면을 분석해서 핵심 내용과 눈에 띄는 요소를 한국어로 정리해줘.");
  } catch (e) { alert(e.message); }
};
$("qaPrompt").onclick = async () => {
  try {
    await captureScreen();
    await sendMessage("이 화면의 이미지 구도, 인물/피사체, 조명, 분위기를 분석해서 ComfyUI/AI 이미지 생성에 바로 쓸 수 있는 고품질 영문 프롬프트를 만들어줘.");
  } catch (e) { alert(e.message); }
};

// Context menu integration
async function handleContextAction(msg) {
  if (!msg || msg.type !== "CONTEXT_ACTION") return;
  await chrome.storage.local.remove("pendingAction");
  if (msg.menuItemId === "qwen4-explain" && msg.selectionText) {
    attachedPage = { title: msg.pageTitle, url: msg.pageUrl, text: msg.selectionText };
    renderAttachBar();
    await sendMessage("선택한 내용을 이해하기 쉽게 한국어로 설명하고 핵심을 정리해줘.");
  } else if (msg.menuItemId === "qwen4-translate" && msg.selectionText) {
    attachedPage = { title: msg.pageTitle, url: msg.pageUrl, text: msg.selectionText };
    renderAttachBar();
    await sendMessage("선택한 문장을 자연스러운 한국어로 번역해줘.");
  } else if (msg.menuItemId === "qwen4-summarize-page") {
    try {
      await extractPageText(false);
      await sendMessage("이 웹페이지의 핵심 내용을 한국어로 5줄 이내로 요약해줘.");
    } catch (e) { alert(e.message); }
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  handleContextAction(msg);
});

// Init
checkServer();
setInterval(checkServer, 8000);
chrome.storage.local.get("pendingAction", ({ pendingAction }) => {
  if (pendingAction && Date.now() - pendingAction.ts < 10000) {
    handleContextAction(pendingAction);
  }
});
