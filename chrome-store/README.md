# lemon cha Chrome Web Store Package

This directory contains the store-facing materials for publishing **lemon cha**.

## Contents

- `listing/`: English store listing copy (primary) and Simplified Chinese translation (supplementary).
- `privacy/`: Privacy policy draft and dashboard disclosure notes.
- `release/`: Review notes, permission justifications, and release checklist.
- `assets/asset-requirements.md`: Required and recommended image assets for submission.

## Current upload artifact

Build the extension and package it from the repository root:

```bash
npm run build:chrome
(cd dist/lemon-cha && zip -r -X ../lemon-cha-extension-0.2.8.zip .)
```

Expected upload file:

`dist/lemon-cha-extension-0.2.8.zip`

## Before submitting

1. Confirm the ZIP loads locally in `chrome://extensions/`.
2. Complete the privacy practices fields in the Chrome Web Store Developer Dashboard.
3. Provide a public privacy policy URL.
4. Add the required screenshots and small promotional image described in `assets/asset-requirements.md`.

## Current screenshots

Use the five 1280×800 JPEG files in [assets/screenshots](assets/screenshots/README.md). These replace the old `Untitled-1.png` / `Untitled-2.png` screenshots. Keep the existing v2 store icon and promotional tiles.
