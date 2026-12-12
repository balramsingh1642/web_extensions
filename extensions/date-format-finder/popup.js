const dateInput = document.getElementById("dateInput");
const formatBox = document.getElementById("formatBox");
const detectedFormatEl = document.getElementById("detectedFormat");
const ambiguityBanner = document.getElementById("ambiguityBanner");
const switchOrderBtn = document.getElementById("switchOrderBtn");
const defaultOrderBtn = document.getElementById("defaultOrderBtn");
const tokensGrid = document.getElementById("tokensGrid");
const copyBtn = document.getElementById("copyBtn");
const pasteBtn = document.getElementById("pasteBtn");
const clearBtn = document.getElementById("clearBtn");

const ORDER_STORAGE_KEY = "dff_default_order";
const LAST_INPUT_KEY = "dff_last_input";

const SHORT_MONTHS = new Set([
  "jan", "feb", "mar", "apr", "may", "jun",
  "jul", "aug", "sep", "oct", "nov", "dec",
]);

const FULL_MONTHS = new Set([
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
]);

let defaultOrder = "DMY"; // "DMY" or "MDY"
let sessionOverride = null; // null | "DMY" | "MDY"

try {
  const savedOrder = localStorage.getItem(ORDER_STORAGE_KEY);
  if (savedOrder === "DMY" || savedOrder === "MDY") {
    defaultOrder = savedOrder;
  }
} catch {
  // Ignore
}

function padToken(raw, base) {
  return raw.length === 1 ? base : base + base;
}

function parseTimePart(timeStr) {
  if (!timeStr) return null;
  const m = timeStr.match(
    /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?\s*(AM|PM|am|pm)?\s*(Z|[+-]\d{2}:?\d{2})?$/
  );
  if (!m) return null;

  const [, hh, mm, ss, ms, ampm, tz] = m;
  const hourVal = Number(hh);
  const minVal = Number(mm);
  const secVal = ss !== undefined ? Number(ss) : 0;

  if (minVal > 59 || secVal > 59) return null;
  if (ampm && (hourVal < 1 || hourVal > 12)) return null;
  if (!ampm && hourVal > 23) return null;

  const hTok = ampm ? padToken(hh, "h") : padToken(hh, "H");
  let fmt = `${hTok}:mm`;
  const tokens = [
    { label: "HOUR", raw: hh, token: hTok },
    { label: "MINUTE", raw: mm, token: "mm" },
  ];

  if (ss !== undefined) {
    fmt += ":ss";
    tokens.push({ label: "SECOND", raw: ss, token: "ss" });
  }
  if (ms !== undefined) {
    const msTok = "S".repeat(ms.length);
    fmt += `.${msTok}`;
    tokens.push({ label: "MILLI", raw: ms, token: msTok });
  }
  if (ampm) {
    fmt += " a";
    tokens.push({ label: "MERIDIEM", raw: ampm, token: "a" });
  }
  if (tz) {
    const tzTok = tz === "Z" ? "'Z'" : "XXX";
    fmt += tz === "Z" ? "'Z'" : " XXX";
    tokens.push({ label: "ZONE", raw: tz, token: tzTok });
  }

  return { format: fmt, tokens };
}

function splitDateAndTime(raw) {
  const trimmed = raw.trim();
  // Handle ISO 'T' separator or space before time
  const isoMatch = trimmed.match(/^(.+?)[T ](\d{1,2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:\s*(?:AM|PM|am|pm))?(?:\s*(?:Z|[+-]\d{2}:?\d{2}))?)$/);
  if (isoMatch) {
    const sep = trimmed[isoMatch[1].length] === "T" ? "'T'" : " ";
    return { datePart: isoMatch[1], sep, timePart: isoMatch[2] };
  }
  return { datePart: trimmed, sep: "", timePart: "" };
}

function detectDatePart(dateStr, order) {
  // 1. Year-first numeric: YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD
  let m = dateStr.match(/^(\d{4})([-/\.])(\d{1,2})\2(\d{1,2})$/);
  if (m) {
    const [, yyyy, sep, p2, p3] = m;
    const n2 = Number(p2);
    const n3 = Number(p3);
    if (n2 >= 1 && n2 <= 12 && n3 >= 1 && n3 <= 31) {
      const mTok = padToken(p2, "M");
      const dTok = padToken(p3, "d");
      return {
        format: `yyyy${sep}${mTok}${sep}${dTok}`,
        ambiguous: false,
        tokens: [
          { label: "YEAR", raw: yyyy, token: "yyyy" },
          { label: "MONTH", raw: p2, token: mTok },
          { label: "DAY", raw: p3, token: dTok },
        ],
      };
    }
  }

  // 2. Day/Month numeric: DD/MM/YYYY, MM-DD-YYYY, DD.MM.YY, etc.
  m = dateStr.match(/^(\d{1,2})([-/\.])(\d{1,2})\2(\d{2}|\d{4})$/);
  if (m) {
    const [, p1, sep, p2, yr] = m;
    const n1 = Number(p1);
    const n2 = Number(p2);
    const yTok = yr.length === 4 ? "yyyy" : "yy";

    if (n1 >= 1 && n2 >= 1) {
      let mode = order;
      let ambiguous = false;

      if (n1 > 12 && n1 <= 31 && n2 <= 12) {
        mode = "DMY";
      } else if (n2 > 12 && n2 <= 31 && n1 <= 12) {
        mode = "MDY";
      } else if (n1 <= 12 && n2 <= 12) {
        ambiguous = true;
      } else {
        return null;
      }

      if (mode === "DMY") {
        const dTok = padToken(p1, "d");
        const mTok = padToken(p2, "M");
        return {
          format: `${dTok}${sep}${mTok}${sep}${yTok}`,
          ambiguous,
          activeOrder: "DMY",
          tokens: [
            { label: "DAY", raw: p1, token: dTok },
            { label: "MONTH", raw: p2, token: mTok },
            { label: "YEAR", raw: yr, token: yTok },
          ],
        };
      }

      const mTok = padToken(p1, "M");
      const dTok = padToken(p2, "d");
      return {
        format: `${mTok}${sep}${dTok}${sep}${yTok}`,
        ambiguous,
        activeOrder: "MDY",
        tokens: [
          { label: "MONTH", raw: p1, token: mTok },
          { label: "DAY", raw: p2, token: dTok },
          { label: "YEAR", raw: yr, token: yTok },
        ],
      };
    }
  }

  // 3. Day MonthName Year: 15-Jan-2026 or 15 January 2026
  m = dateStr.match(/^(\d{1,2})([-/ ])([A-Za-z]+)\2(\d{2}|\d{4})$/);
  if (m) {
    const [, dd, sep, mon, yr] = m;
    const low = mon.toLowerCase();
    let mTok = null;
    if (SHORT_MONTHS.has(low)) mTok = "MMM";
    else if (FULL_MONTHS.has(low)) mTok = "MMMM";
    if (mTok && Number(dd) >= 1 && Number(dd) <= 31) {
      const dTok = padToken(dd, "d");
      const yTok = yr.length === 4 ? "yyyy" : "yy";
      return {
        format: `${dTok}${sep}${mTok}${sep}${yTok}`,
        ambiguous: false,
        tokens: [
          { label: "DAY", raw: dd, token: dTok },
          { label: "MONTH", raw: mon, token: mTok },
          { label: "YEAR", raw: yr, token: yTok },
        ],
      };
    }
  }

  // 4. MonthName Day, Year: Jan 15, 2026 or January 15, 2026
  m = dateStr.match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{2}|\d{4})$/);
  if (m) {
    const [, mon, dd, yr] = m;
    const low = mon.toLowerCase();
    let mTok = null;
    if (SHORT_MONTHS.has(low)) mTok = "MMM";
    else if (FULL_MONTHS.has(low)) mTok = "MMMM";
    if (mTok && Number(dd) >= 1 && Number(dd) <= 31) {
      const dTok = padToken(dd, "d");
      const yTok = yr.length === 4 ? "yyyy" : "yy";
      return {
        format: `${mTok} ${dTok}, ${yTok}`,
        ambiguous: false,
        tokens: [
          { label: "MONTH", raw: mon, token: mTok },
          { label: "DAY", raw: dd, token: dTok },
          { label: "YEAR", raw: yr, token: yTok },
        ],
      };
    }
  }

  return null;
}

function renderTokens(tokens) {
  tokensGrid.innerHTML = "";
  if (!tokens || tokens.length === 0) {
    return;
  }
  for (const tok of tokens) {
    const card = document.createElement("div");
    card.className = "token-item";

    const nameEl = document.createElement("div");
    nameEl.className = "token-name";
    nameEl.textContent = tok.label;

    const valEl = document.createElement("div");
    valEl.className = "token-value";
    valEl.textContent = `${tok.raw} \u2192 ${tok.token}`;

    card.appendChild(nameEl);
    card.appendChild(valEl);
    tokensGrid.appendChild(card);
  }
}

function updateOrderButtonLabel() {
  defaultOrderBtn.textContent =
    defaultOrder === "DMY" ? "Day First (dd/MM)" : "Month First (MM/dd)";
}

function analyze(persist = true) {
  const raw = dateInput.value;
  if (persist) {
    try {
      localStorage.setItem(LAST_INPUT_KEY, raw);
    } catch {
      // Ignore
    }
  }

  updateOrderButtonLabel();

  if (!raw.trim()) {
    formatBox.classList.add("error");
    detectedFormatEl.textContent = "Enter a date string above";
    ambiguityBanner.classList.add("hidden");
    renderTokens([]);
    return;
  }

  const effectiveOrder = sessionOverride || defaultOrder;
  const { datePart, sep, timePart } = splitDateAndTime(raw);
  const dateRes = detectDatePart(datePart, effectiveOrder);

  let timeRes = null;
  if (timePart) {
    timeRes = parseTimePart(timePart);
  } else if (!dateRes) {
    timeRes = parseTimePart(raw.trim());
  }

  if (!dateRes && !timeRes) {
    formatBox.classList.add("error");
    detectedFormatEl.textContent = "Unrecognized date format";
    ambiguityBanner.classList.add("hidden");
    renderTokens([]);
    return;
  }

  if (timePart && !timeRes) {
    formatBox.classList.add("error");
    detectedFormatEl.textContent = "Invalid time portion";
    ambiguityBanner.classList.add("hidden");
    renderTokens([]);
    return;
  }

  formatBox.classList.remove("error");

  if (dateRes && timeRes) {
    detectedFormatEl.textContent = `${dateRes.format}${sep}${timeRes.format}`;
    renderTokens([...dateRes.tokens, ...timeRes.tokens]);
  } else if (dateRes) {
    detectedFormatEl.textContent = dateRes.format;
    renderTokens(dateRes.tokens);
  } else {
    detectedFormatEl.textContent = timeRes.format;
    renderTokens(timeRes.tokens);
  }

  if (dateRes && dateRes.ambiguous) {
    ambiguityBanner.classList.remove("hidden");
    switchOrderBtn.textContent =
      dateRes.activeOrder === "DMY" ? "Switch to MM/dd" : "Switch to dd/MM";
  } else {
    ambiguityBanner.classList.add("hidden");
  }
}

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    sessionOverride = null;
    dateInput.value = chip.dataset.sample || "";
    analyze();
    dateInput.focus();
  });
});

dateInput.addEventListener("input", () => {
  sessionOverride = null;
  analyze();
});

clearBtn.addEventListener("click", () => {
  sessionOverride = null;
  dateInput.value = "";
  analyze();
  dateInput.focus();
});

switchOrderBtn.addEventListener("click", () => {
  const current = sessionOverride || defaultOrder;
  sessionOverride = current === "DMY" ? "MDY" : "DMY";
  analyze(false);
});

defaultOrderBtn.addEventListener("click", () => {
  defaultOrder = defaultOrder === "DMY" ? "MDY" : "DMY";
  sessionOverride = null;
  try {
    localStorage.setItem(ORDER_STORAGE_KEY, defaultOrder);
  } catch {
    // Ignore
  }
  analyze(false);
});

copyBtn.addEventListener("click", async () => {
  if (formatBox.classList.contains("error")) return;
  const text = detectedFormatEl.textContent;
  try {
    await navigator.clipboard.writeText(text);
    const old = copyBtn.textContent;
    copyBtn.textContent = "Copied!";
    window.setTimeout(() => {
      copyBtn.textContent = old;
    }, 1200);
  } catch {
    // Ignore
  }
});

pasteBtn.addEventListener("click", async () => {
  try {
    const clip = await navigator.clipboard.readText();
    sessionOverride = null;
    dateInput.value = clip.trim();
    analyze();
  } catch {
    dateInput.focus();
  }
});

let initialDate = "01/02/2026";
try {
  const saved = localStorage.getItem(LAST_INPUT_KEY);
  if (saved) initialDate = saved;
} catch {
  // Ignore
}
dateInput.value = initialDate;
analyze(false);
