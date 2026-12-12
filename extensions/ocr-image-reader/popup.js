const oneTimeBtn = document.getElementById("oneTimeBtn");
const selectRegionBtn = document.getElementById("selectRegionBtn");
const openSettingsBtn = document.getElementById("openSettingsBtn");
const siteBadgeEl = document.getElementById("siteBadge");
const emptyStateEl = document.getElementById("emptyState");
const regionsListEl = document.getElementById("regionsList");
const lastResultBox = document.getElementById("lastResultBox");
const lastResultText = document.getElementById("lastResultText");
const copyLastBtn = document.getElementById("copyLastBtn");
const engineStatusEl = document.getElementById("engineStatus");

let activeTab = null;
let siteHost = "";

function getHostname(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.hostname;
    }
    return "";
  } catch {
    return "";
  }
}

async function loadState() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTab = tab || null;
  siteHost = activeTab?.url ? getHostname(activeTab.url) : "";

  if (!siteHost) {
    siteBadgeEl.textContent = "Unsupported tab";
    oneTimeBtn.disabled = true;
    selectRegionBtn.disabled = true;
    emptyStateEl.textContent = "Open an http:// or https:// webpage to select a region for OCR.";
    return;
  }

  siteBadgeEl.textContent = siteHost;

  const data = await chrome.storage.local.get(["savedRegions", "ocrSettings", "lastOcrResult"]);
  const settings = data.ocrSettings || { provider: "browser" };
  const providerLabels = {
    browser: "Engine: Browser TextDetector",
    custom: "Engine: Local / Custom API",
    ocrspace: "Engine: OCR.space API",
  };
  engineStatusEl.textContent = providerLabels[settings.provider] || "Engine: Browser";

  const allRegions = data.savedRegions || {};
  const siteRegions = allRegions[siteHost] || [];
  renderRegions(siteRegions);

  if (data.lastOcrResult?.text) {
    lastResultBox.classList.remove("hidden");
    lastResultText.textContent = data.lastOcrResult.text;
  }
}

function renderRegions(regions) {
  regionsListEl.innerHTML = "";
  if (!regions.length) {
    emptyStateEl.classList.remove("hidden");
    regionsListEl.classList.add("hidden");
    return;
  }

  emptyStateEl.classList.add("hidden");
  regionsListEl.classList.remove("hidden");

  regions.forEach((region) => {
    const li = document.createElement("li");
    li.className = "region-item";

    const meta = document.createElement("div");
    meta.className = "region-meta";

    const name = document.createElement("span");
    name.className = "region-name";
    name.textContent = region.label || "Saved Region";

    const coords = document.createElement("span");
    coords.className = "region-coords";
    coords.textContent = `${Math.round(region.rect.width)}x${Math.round(region.rect.height)} @ (${Math.round(region.rect.x)}, ${Math.round(region.rect.y)})`;

    meta.appendChild(name);
    meta.appendChild(coords);

    const actions = document.createElement("div");
    actions.className = "region-actions";

    const runBtn = document.createElement("button");
    runBtn.className = "mini-btn run";
    runBtn.type = "button";
    runBtn.textContent = "Run";
    runBtn.addEventListener("click", async () => {
      await chrome.runtime.sendMessage({
        type: "RUN_SAVED_REGION",
        tabId: activeTab.id,
        windowId: activeTab.windowId,
        region,
      });
      window.close();
    });

    const delBtn = document.createElement("button");
    delBtn.className = "mini-btn delete";
    delBtn.type = "button";
    delBtn.textContent = "Del";
    delBtn.addEventListener("click", async () => {
      const store = await chrome.storage.local.get(["savedRegions"]);
      const all = store.savedRegions || {};
      all[siteHost] = (all[siteHost] || []).filter((r) => r.id !== region.id);
      await chrome.storage.local.set({ savedRegions: all });
      renderRegions(all[siteHost]);
    });

    actions.appendChild(runBtn);
    actions.appendChild(delBtn);
    li.appendChild(meta);
    li.appendChild(actions);
    regionsListEl.appendChild(li);
  });
}

async function startSelection(saveRegion) {
  if (!activeTab) return;
  await chrome.runtime.sendMessage({
    type: "START_REGION_SELECT",
    tabId: activeTab.id,
    windowId: activeTab.windowId,
    host: siteHost,
    saveRegion,
  });
  window.close();
}

oneTimeBtn.addEventListener("click", () => startSelection(false));
selectRegionBtn.addEventListener("click", () => startSelection(true));

openSettingsBtn.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

copyLastBtn.addEventListener("click", async () => {
  const text = lastResultText.textContent;
  if (!text) return;
  await navigator.clipboard.writeText(text);
  copyLastBtn.textContent = "Copied";
  window.setTimeout(() => {
    copyLastBtn.textContent = "Copy";
  }, 1200);
});

loadState();
