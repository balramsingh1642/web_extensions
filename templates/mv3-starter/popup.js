const inputBox = document.getElementById("inputBox");
const outputBox = document.getElementById("outputBox");
const copyBtn = document.getElementById("copyBtn");
const clearBtn = document.getElementById("clearBtn");

function transform(value) {
  return value;
}

inputBox.addEventListener("input", () => {
  outputBox.value = transform(inputBox.value);
});

clearBtn.addEventListener("click", () => {
  inputBox.value = "";
  outputBox.value = "";
  inputBox.focus();
});

copyBtn.addEventListener("click", async () => {
  if (!outputBox.value) return;
  await navigator.clipboard.writeText(outputBox.value);
  copyBtn.textContent = "Copied!";
  setTimeout(() => {
    copyBtn.textContent = "Copy Output";
  }, 1200);
});
