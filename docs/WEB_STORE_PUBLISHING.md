# Web Store Publishing & Free Distribution Guide

This workspace builds **Manifest V3 (MV3)** browser extensions ready for free distribution via:
1. **Chrome Web Store** (works on Google Chrome, Brave, Arc, Opera, Vivaldi)
2. **Microsoft Edge Add-ons** (free developer registration, no fee!)
3. **Firefox Add-ons (AMO)** (free developer registration, no fee!)
4. **Direct Zip Sharing** (users load unpacked or install via enterprise/dev mode)

---

## 1. Validate & Package Before Uploading

Run the validator and packager from the project root:

```bash
python3 scripts/validate.py
python3 scripts/package.py
```

This creates clean `.zip` files in `dist/` (for example, `dist/pattern-masker-v1.0.0.zip`) with dev-only markdown files and macOS `.DS_Store` files stripped out.

---

## 2. Store Asset Checklist

When submitting to the Chrome Web Store or Edge Add-ons:

- **Store Icon**: `128x128` PNG (already generated in `extensions/<slug>/icons/icon128.png`)
- **Screenshots**: 1–5 screenshots at `1280x800` or `640x400` PNG/JPEG showing the extension popup in action
- **Small Promo Tile** (optional): `440x280` PNG
- **Short Description**: Max `132` characters (checked automatically by `scripts/validate.py`)
- **Single Purpose Statement**: One clear sentence explaining the extension's single purpose
- **Permissions Justification**:
  - Extensions with **0 permissions** (like `pattern-masker` and `date-format-finder`) pass store review fastest.
  - Extensions using `activeTab`, `scripting`, or `storage` (like `ocr-image-reader`) only need a brief justification in the Privacy Practices tab.
- **Privacy Policy**: Use `docs/PRIVACY_POLICY_TEMPLATE.md` hosted on GitHub Pages / a public URL if your store listing requests a privacy policy link.

---

## 3. Direct Free Distribution to Users (No Store Required)

To share directly with teammates or users:
1. Send them the `.zip` from `dist/` (e.g., `pattern-masker-v1.0.0.zip`).
2. User unzips the folder.
3. User opens `chrome://extensions` (or `edge://extensions`), enables **Developer mode**, clicks **Load unpacked**, and picks the unzipped folder.
