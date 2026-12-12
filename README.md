# Web Extensions Studio

A zero-dependency workspace for building, validating, and packaging free **Manifest V3** browser extensions (Chrome, Edge, Brave, and Firefox) for direct user distribution and Web Store publishing.

## Project Structure

```text
web-extensions/
├── extensions/                 # Individual browser extensions
│   ├── pattern-masker/         # 0-9 -> N | A-Z -> C live pattern masker
│   ├── date-format-finder/     # Smart date format detector & token inspector
│   └── ocr-image-reader/       # Screen region selector & OCR reader
├── templates/
│   └── mv3-starter/            # Boilerplate for creating new extensions
├── scripts/
│   ├── new_extension.py        # Scaffold a new extension + icons + listing doc
│   ├── validate.py             # Validate MV3 manifest, icons, and store readiness
│   ├── package.py              # Build clean .zip packages in dist/
│   └── generate_icons.py       # Pure-Python PNG icon generator (16, 48, 128px)
├── docs/
│   ├── WEB_STORE_PUBLISHING.md # Chrome Web Store, Edge, Firefox & direct sharing guide
│   └── PRIVACY_POLICY_TEMPLATE.md
├── dist/                       # Packaged .zip bundles ready for upload/sharing
└── README.md
```

## Quick Start

### 1. Create a New Extension
```bash
python3 scripts/new_extension.py --name "My Tool" --slug my-tool --description "Short description under 132 chars"
```

### 2. Test Locally in Chrome / Edge / Brave
1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select `extensions/<slug>/`.

### 3. Validate for Web Store Readiness
```bash
python3 scripts/validate.py
```

### 4. Package `.zip` for Distribution & Web Store Upload
```bash
python3 scripts/package.py
```
Packaged archives are written to `dist/<slug>-v<version>.zip`, excluding store-listing drafts and OS metadata files.
