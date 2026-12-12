(() => {
  if (window.__ocrSelectorLoaded) return;
  window.__ocrSelectorLoaded = true;

  function removeExisting() {
    document.getElementById("__ocr_overlay_root")?.remove();
    document.getElementById("__ocr_result_modal")?.remove();
  }

  function startSelector({ host, saveRegion }) {
    removeExisting();

    const overlay = document.createElement("div");
    overlay.id = "__ocr_overlay_root";
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "2147483647",
      background: "rgba(15, 23, 42, 0.25)",
      cursor: "crosshair",
      userSelect: "none",
    });

    const hint = document.createElement("div");
    hint.textContent = saveRegion
      ? "Drag to select & save region (Esc to cancel)"
      : "Drag to select OCR region (Esc to cancel)";
    Object.assign(hint.style, {
      position: "fixed",
      top: "14px",
      left: "50%",
      transform: "translateX(-50%)",
      background: "#111827",
      color: "#ffffff",
      padding: "7px 14px",
      borderRadius: "8px",
      fontFamily: "system-ui, sans-serif",
      fontSize: "13px",
      fontWeight: "600",
      boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
    });

    const box = document.createElement("div");
    Object.assign(box.style, {
      position: "fixed",
      border: "2px solid #3b82f6",
      background: "rgba(59, 130, 246, 0.16)",
      display: "none",
      pointerEvents: "none",
    });

    overlay.appendChild(hint);
    overlay.appendChild(box);
    document.documentElement.appendChild(overlay);

    let startX = 0;
    let startY = 0;
    let dragging = false;

    const cleanup = () => {
      window.removeEventListener("keydown", onKeyDown, true);
      overlay.remove();
    };

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        cleanup();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);

    overlay.addEventListener("mousedown", (e) => {
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      Object.assign(box.style, {
        left: `${startX}px`,
        top: `${startY}px`,
        width: "0px",
        height: "0px",
        display: "block",
      });
    });

    overlay.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const x = Math.min(startX, e.clientX);
      const y = Math.min(startY, e.clientY);
      const w = Math.abs(e.clientX - startX);
      const h = Math.abs(e.clientY - startY);
      Object.assign(box.style, {
        left: `${x}px`,
        top: `${y}px`,
        width: `${w}px`,
        height: `${h}px`,
      });
    });

    overlay.addEventListener("mouseup", (e) => {
      if (!dragging) return;
      dragging = false;
      const rect = {
        x: Math.min(startX, e.clientX),
        y: Math.min(startY, e.clientY),
        width: Math.abs(e.clientX - startX),
        height: Math.abs(e.clientY - startY),
      };
      cleanup();

      if (rect.width < 6 || rect.height < 6) {
        return;
      }

      let label = "";
      if (saveRegion) {
        label = window.prompt("Name this saved region:", "Text Region") || "Saved Region";
      }

      // Wait two animation frames so overlay is fully repainted away before captureVisibleTab
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          chrome.runtime.sendMessage({
            type: "REGION_SELECTED",
            rect,
            dpr: window.devicePixelRatio || 1,
            host,
            saveRegion,
            label,
          });
        });
      });
    });
  }

  function showResult({ imageUrl, text, warning }) {
    removeExisting();

    const modal = document.createElement("div");
    modal.id = "__ocr_result_modal";
    Object.assign(modal.style, {
      position: "fixed",
      right: "18px",
      bottom: "18px",
      width: "360px",
      maxWidth: "calc(100vw - 36px)",
      zIndex: "2147483647",
      background: "#ffffff",
      color: "#111827",
      border: "1px solid #d1d5db",
      borderRadius: "12px",
      boxShadow: "0 14px 36px rgba(15, 23, 42, 0.22)",
      padding: "14px",
      fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
      fontSize: "13px",
      display: "flex",
      flexDirection: "column",
      gap: "10px",
    });

    const header = document.createElement("div");
    Object.assign(header.style, {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      fontWeight: "700",
    });
    header.textContent = "OCR - Image Reader";

    const closeBtn = document.createElement("button");
    closeBtn.textContent = "Close";
    Object.assign(closeBtn.style, {
      border: "1px solid #d1d5db",
      background: "#f9fafb",
      borderRadius: "6px",
      padding: "3px 8px",
      cursor: "pointer",
      fontSize: "12px",
    });
    closeBtn.onclick = () => modal.remove();
    header.appendChild(closeBtn);
    modal.appendChild(header);

    if (imageUrl) {
      const preview = document.createElement("img");
      preview.src = imageUrl;
      Object.assign(preview.style, {
        maxWidth: "100%",
        maxHeight: "120px",
        objectFit: "contain",
        borderRadius: "6px",
        border: "1px solid #e5e7eb",
        background: "#f8fafc",
      });
      modal.appendChild(preview);
    }

    if (warning) {
      const warnBox = document.createElement("div");
      warnBox.textContent = warning;
      Object.assign(warnBox.style, {
        background: "#fefce8",
        border: "1px solid #fde047",
        color: "#854d0e",
        padding: "8px 10px",
        borderRadius: "8px",
        fontSize: "12px",
        lineHeight: "1.4",
      });
      modal.appendChild(warnBox);
    }

    if (text) {
      const pre = document.createElement("textarea");
      pre.value = text;
      pre.rows = 5;
      Object.assign(pre.style, {
        width: "100%",
        border: "1px solid #d1d5db",
        borderRadius: "8px",
        padding: "8px",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: "12.5px",
        resize: "vertical",
      });
      modal.appendChild(pre);

      const copyBtn = document.createElement("button");
      copyBtn.textContent = "Copy Extracted Text";
      Object.assign(copyBtn.style, {
        background: "#1d75b8",
        color: "#ffffff",
        border: "none",
        borderRadius: "8px",
        padding: "9px 12px",
        fontWeight: "600",
        cursor: "pointer",
      });
      copyBtn.onclick = async () => {
        await navigator.clipboard.writeText(pre.value);
        copyBtn.textContent = "Copied!";
        setTimeout(() => {
          copyBtn.textContent = "Copy Extracted Text";
        }, 1200);
      };
      modal.appendChild(copyBtn);
    }

    document.documentElement.appendChild(modal);
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "INIT_OCR_SELECTOR") {
      startSelector(msg);
    } else if (msg.type === "SHOW_OCR_RESULT") {
      showResult(msg);
    }
  });
})();
