chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  }

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "qwen4-explain",
      title: "Qwen4로 설명·분석하기",
      contexts: ["selection"]
    });
    chrome.contextMenus.create({
      id: "qwen4-translate",
      title: "Qwen4로 자연스럽게 한국어 번역",
      contexts: ["selection"]
    });
    chrome.contextMenus.create({
      id: "qwen4-reply-3tone",
      title: "Qwen4로 답글 초안 3가지 톤 만들기",
      contexts: ["selection"]
    });
    chrome.contextMenus.create({
      id: "qwen4-image-analyze",
      title: "Qwen4로 이 이미지 분석하기",
      contexts: ["image"]
    });
    chrome.contextMenus.create({
      id: "qwen4-image-prompt",
      title: "Qwen4로 ComfyUI 프롬프트 추출하기",
      contexts: ["image"]
    });
    chrome.contextMenus.create({
      id: "qwen4-summarize-page",
      title: "Qwen4로 이 페이지 요약하기",
      contexts: ["page"]
    });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || !tab.id) return;

  if (chrome.sidePanel && chrome.sidePanel.open) {
    try {
      await chrome.sidePanel.open({ tabId: tab.id });
    } catch {}
  }

  const payload = {
    type: "CONTEXT_ACTION",
    menuItemId: info.menuItemId,
    selectionText: info.selectionText || "",
    srcUrl: info.srcUrl || "",
    pageUrl: info.pageUrl || tab.url || "",
    pageTitle: tab.title || "",
    ts: Date.now()
  };

  await chrome.storage.local.set({ pendingAction: payload });
  chrome.runtime.sendMessage(payload).catch(() => {});
});
