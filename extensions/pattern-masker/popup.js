const inputEl = document.getElementById("inputText");
const outputEl = document.getElementById("outputText");
const inputCountEl = document.getElementById("inputCount");
const outputCountEl = document.getElementById("outputCount");
const statusTextEl = document.getElementById("statusText");
const copyBtn = document.getElementById("copyBtn");
const pasteBtn = document.getElementById("pasteBtn");
const clearBtn = document.getElementById("clearBtn");

const STORAGE_KEY = "pattern_masker_last_input";

/**
 * Mask digits (0-9) as 'N' and ASCII letters (A-Z, a-z) as 'C'.
 * All symbols, punctuation, and whitespace are preserved as-is.
 */
function maskPattern(text) {
  let result = "";
  for (const ch of text) {
    if (ch >= "0" && ch <= "9") {
      result += "N";
    } else if ((ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z")) {
      result += "C";
    } else {
      result += ch;
    }
  }
  return result;
}

function formatCharCount(length) {
  return `${length} ${length === 1 ? "char" : "chars"}`;
}

function setStatus(message, timeoutMs = 2000) {
  statusTextEl.textContent = message;
  if (timeoutMs > 0) {
    window.clearTimeout(setStatus._timer);
    setStatus._timer = window.setTimeout(() => {
      statusTextEl.textContent = "Ready";
    }, timeoutMs);
  }
}

function updateOutput(persist = true) {
  const raw = inputEl.value;
  const masked = maskPattern(raw);
  outputEl.value = masked;
  inputCountEl.textContent = formatCharCount(raw.length);
  outputCountEl.textContent = formatCharCount(masked.length);

  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, raw);
    } catch {
      // Ignore storage quota issues in restricted contexts
    }
  }
}

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    inputEl.value = chip.dataset.sample || "";
    updateOutput();
    inputEl.focus();
    setStatus("Preset loaded");
  });
});

inputEl.addEventListener("input", () => updateOutput());

clearBtn.addEventListener("click", () => {
  inputEl.value = "";
  updateOutput();
  inputEl.focus();
  setStatus("Cleared");
});

copyBtn.addEventListener("click", async () => {
  const masked = outputEl.value;
  if (!masked) {
    setStatus("Nothing to copy");
    return;
  }
  try {
    await navigator.clipboard.writeText(masked);
    copyBtn.textContent = "Copied!";
    setStatus("Copied masked pattern");
    window.setTimeout(() => {
      copyBtn.textContent = "Copy Output";
    }, 1200);
  } catch {
    outputEl.select();
    document.execCommand("copy");
    setStatus("Copied masked pattern");
  }
});

pasteBtn.addEventListener("click", async () => {
  try {
    const text = await navigator.clipboard.readText();
    inputEl.value = text;
    updateOutput();
    setStatus("Pasted from clipboard");
  } catch {
    inputEl.focus();
    setStatus("Press Ctrl/Cmd+V to paste");
  }
});

// Initialize with saved value or default sample
let initial = "367SBSB11";
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved !== null) {
    initial = saved;
  }
} catch {
  // Ignore
}
inputEl.value = initial;
updateOutput(false);
