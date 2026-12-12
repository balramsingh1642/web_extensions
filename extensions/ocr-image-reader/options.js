const providerSelect = document.getElementById("providerSelect");
const customUrlGroup = document.getElementById("customUrlGroup");
const customUrlInput = document.getElementById("customUrlInput");
const ocrSpaceGroup = document.getElementById("ocrSpaceGroup");
const apiKeyInput = document.getElementById("apiKeyInput");
const saveBtn = document.getElementById("saveBtn");
const statusMsg = document.getElementById("statusMsg");

function toggleFields() {
  const p = providerSelect.value;
  customUrlGroup.classList.toggle("hidden", p !== "custom");
  ocrSpaceGroup.classList.toggle("hidden", p !== "ocrspace");
}

providerSelect.addEventListener("change", toggleFields);

async function loadSettings() {
  const { ocrSettings } = await chrome.storage.local.get(["ocrSettings"]);
  if (ocrSettings) {
    providerSelect.value = ocrSettings.provider || "browser";
    customUrlInput.value = ocrSettings.customUrl || "";
    apiKeyInput.value = ocrSettings.ocrSpaceApiKey || "";
  }
  toggleFields();
}

saveBtn.addEventListener("click", async () => {
  const provider = providerSelect.value;
  const customUrl = customUrlInput.value.trim();
  const ocrSpaceApiKey = apiKeyInput.value.trim();

  let originPattern = null;
  if (provider === "custom" && customUrl) {
    originPattern = `${new URL(customUrl).origin}/*`;
  } else if (provider === "ocrspace") {
    originPattern = "https://api.ocr.space/*";
  }

  if (originPattern) {
    const granted = await chrome.permissions.request({ origins: [originPattern] });
    if (!granted) {
      statusMsg.style.color = "#b91c1c";
      statusMsg.textContent = "Host permission denied by browser.";
      return;
    }
  }

  await chrome.storage.local.set({
    ocrSettings: {
      provider,
      customUrl,
      ocrSpaceApiKey,
    },
  });

  statusMsg.style.color = "#15803d";
  statusMsg.textContent = "Settings saved!";
  window.setTimeout(() => {
    statusMsg.textContent = "";
  }, 2000);
});

loadSettings();
