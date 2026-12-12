/**
 * Background Service Worker for OCR - Image Reader
 * Coordinates page region selection, visible tab capture, cropping, and OCR execution.
 */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "START_REGION_SELECT") {
    injectSelector(message.tabId, message.host, message.saveRegion)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "REGION_SELECTED") {
    const tabId = sender.tab?.id;
    const windowId = sender.tab?.windowId;
    handleCaptureAndOcr(tabId, windowId, message.rect, message.dpr, message.host, message.saveRegion, message.label)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "RUN_SAVED_REGION") {
    handleCaptureAndOcr(
      message.tabId,
      message.windowId,
      message.region.rect,
      message.region.dpr || 1,
      null,
      false,
      message.region.label
    )
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  return false;
});

async function injectSelector(tabId, host, saveRegion) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content/selector.js"],
  });
  await chrome.tabs.sendMessage(tabId, {
    type: "INIT_OCR_SELECTOR",
    host,
    saveRegion,
  });
}

async function cropImageDataUrl(fullDataUrl, rect, dpr) {
  const res = await fetch(fullDataUrl);
  const blob = await res.blob();
  const bitmap = await createImageBitmap(blob);

  const sx = Math.max(0, Math.round(rect.x * dpr));
  const sy = Math.max(0, Math.round(rect.y * dpr));
  const sw = Math.max(1, Math.min(bitmap.width - sx, Math.round(rect.width * dpr)));
  const sh = Math.max(1, Math.min(bitmap.height - sy, Math.round(rect.height * dpr)));

  const canvas = new OffscreenCanvas(sw, sh);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
  bitmap.close();

  const croppedBlob = await canvas.convertToBlob({ type: "image/png" });
  const buffer = await croppedBlob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return {
    dataUrl: `data:image/png;base64,${btoa(binary)}`,
    blob: croppedBlob,
  };
}

async function runConfiguredOcr(tabId, croppedDataUrl, croppedBlob) {
  const { ocrSettings } = await chrome.storage.local.get(["ocrSettings"]);
  const settings = ocrSettings || { provider: "browser" };

  if (settings.provider === "custom" && settings.customUrl) {
    const form = new FormData();
    form.append("file", croppedBlob, "region.png");
    const response = await fetch(settings.customUrl, { method: "POST", body: form });
    if (!response.ok) {
      throw new Error(`Custom OCR endpoint returned HTTP ${response.status}`);
    }
    const payload = await response.json();
    return payload.text || payload.result || JSON.stringify(payload);
  }

  if (settings.provider === "ocrspace" && settings.ocrSpaceApiKey) {
    const form = new FormData();
    form.append("apikey", settings.ocrSpaceApiKey);
    form.append("base64Image", croppedDataUrl);
    form.append("language", settings.language || "eng");
    const response = await fetch("https://api.ocr.space/parse/image", {
      method: "POST",
      body: form,
    });
    const payload = await response.json();
    if (payload.IsErroredOnProcessing) {
      throw new Error((payload.ErrorMessage || ["OCR.space failed"]).join(", "));
    }
    const parsed = (payload.ParsedResults || []).map((r) => r.ParsedText || "").join("\n").trim();
    return parsed || "(No text detected)";
  }

  // Default: Try Chrome's built-in TextDetector API inside the tab context
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId },
    func: async (imageUrl) => {
      if (typeof window.TextDetector !== "function") {
        return {
          supported: false,
          text: "",
          note: "Browser TextDetector API is not enabled. Enable chrome://flags/#enable-experimental-web-platform-features or configure an OCR endpoint in Open Settings.",
        };
      }
      const img = new Image();
      img.src = imageUrl;
      await img.decode();
      const detector = new window.TextDetector();
      const blocks = await detector.detect(img);
      const text = blocks.map((b) => b.rawValue).join("\n").trim();
      return {
        supported: true,
        text: text || "(No text detected in selected region)",
        note: "",
      };
    },
    args: [croppedDataUrl],
  });

  return result.supported ? result.text : `__NO_ENGINE__:${result.note}`;
}

async function handleCaptureAndOcr(tabId, windowId, rect, dpr, host, saveRegion, label) {
  if (saveRegion && host) {
    const store = await chrome.storage.local.get(["savedRegions"]);
    const all = store.savedRegions || {};
    const siteList = all[host] || [];
    siteList.push({
      id: `reg_${Date.now()}`,
      label: label || `Region ${siteList.length + 1}`,
      rect,
      dpr,
    });
    all[host] = siteList;
    await chrome.storage.local.set({ savedRegions: all });
  }

  const fullDataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
  const { dataUrl, blob } = await cropImageDataUrl(fullDataUrl, rect, dpr);

  let text = "";
  let warning = "";
  try {
    const out = await runConfiguredOcr(tabId, dataUrl, blob);
    if (out.startsWith("__NO_ENGINE__:")) {
      warning = out.replace("__NO_ENGINE__:", "");
    } else {
      text = out;
    }
  } catch (err) {
    warning = err.message;
  }

  if (text) {
    await chrome.storage.local.set({
      lastOcrResult: { text, timestamp: Date.now() },
    });
  }

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content/selector.js"],
  });
  await chrome.tabs.sendMessage(tabId, {
    type: "SHOW_OCR_RESULT",
    imageUrl: dataUrl,
    text,
    warning,
  });
}
