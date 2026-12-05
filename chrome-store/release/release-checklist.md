# Release Checklist

## Version 0.2.10 — December 5, 2026

- [x] Build and validate Chrome and Firefox. All 48 Node tests pass.
- [x] Verify the Chrome ZIP matches the clean build, contains 25 runtime files, and retains the 0.2.8 permissions.
- [x] Rebuild and inspect the five store screenshots, with fictional demo content and an empty API key field.
- [x] Update both READMEs and handoff documents. See [0.2.10 release notes](0.2.10.md).
- [x] Upload the ZIP and five screenshots to the Chrome Web Store dashboard and confirm review submission with automatic publication after approval.

## Version 0.2.8 — November 29, 2026

- [x] Model parameter changes and migration documented in [0.2.8.md](0.2.8.md).
- [x] Lint, typecheck, 38 Node tests and Chrome build pass.
- [x] ZIP matches all 14 build files, version 0.2.8; permissions unchanged and private-data scan passed.
- [x] Five current screenshots visually reviewed, 1280×800 RGB JPEG, fictional content and empty API key.
- [x] Both READMEs and asset documentation use the new screenshots; two early screenshots removed.
- [x] Chrome Web Store accepted the 0.2.8 ZIP; public version confirmed as 0.2.7.
- [x] Replace store screenshots and save the draft, retaining v2 icon and promotional tiles.
- [x] Submit for review with automatic publication after approval; dashboard success confirmed.
- GitHub release artifact: [v0.2.8](https://github.com/Greatub/lemon-cha/releases/tag/v0.2.8), using the identical ZIP.

Live paid-provider calls and local Ollama availability have not been tested. Context estimates are conservative; unknown gateways keep generic behavior.

## Version 0.2.7 — November 26, 2026

- Release notes: [0.2.7.md](0.2.7.md).
- No changes to permissions, host permissions, data destinations, or remote-code behavior.
- Chrome Web Store accepted the 0.2.7 ZIP and confirmed submission for review on November 26, 2026. Automatic publication after approval is enabled. The currently published version remains 0.2.6 until approval.

## Historical screenshot requirement — fulfilled in 0.2.8

- [x] Replace the existing store screenshots with current UI screenshots; 0.2.8 replaces the two screenshots retained in 0.2.7.
- [x] Show the sidebar preset shortcuts, inline preset tag with the cancel button on its right, updated model selector, and Side Panel layout.
- [x] Use fictional demo content and remove API keys, account details, private conversations, and unrelated desktop content.
- [x] Use 1280×800 or 640×400 JPEG / 24-bit PNG without alpha, up to five screenshots; confirm requirements in the dashboard.
- [x] Preserve the existing v2 store icon and promotional tiles, then save the draft and verify the new images before submitting the next package.

See [handoff](../../HANDOFF.md) and [model parameter audit](../../docs/model-preset-audit-2026-11-26.md) before choosing the scope of the next version.

## Previous Chrome Web Store status

- Version 0.2.5 was submitted for review on November 19, 2026.
- The submission includes the v2 store icon, small promotional image, and marquee image, plus the `sidePanel` and `unlimitedStorage` permission justifications.

## Build and package

- [x] `npm run lint:chrome`
- [x] `npm run typecheck`
- [x] `npm test`
- [x] `npm run build:chrome`
- [x] Load the unpacked extension in an isolated Chrome profile and verify preset and model configuration flows.
- [x] Package `dist/lemon-cha-extension-0.2.7.zip`
- [x] Run `unzip -t dist/lemon-cha-extension-0.2.7.zip`

## Functional smoke test

- [ ] Open the dedicated chat page from the extension action.
- [ ] Click the extension action again and confirm the existing workspace is focused.
- [ ] Open the Chrome side panel from the workspace. Check chat, history, and model settings at narrow width.
- [ ] Make concurrent changes in the workspace and side panel and verify the history is consistent in both views.
- [ ] Configure an OpenAI-compatible API preset.
- [ ] Test granting, denying and revoking access to a custom API host in Chrome.
- [ ] Configure and test a local Ollama model if available.
- [ ] Send a prompt and verify streaming output.
- [x] Verify preset selection, switching, cancellation, instruction preview, multilingual hints, and stable composer height.
- [x] Verify independent service/custom model configuration and model-list deduplication.
- [ ] Create, rename, move, and delete a conversation.
- [ ] Export a conversation to Markdown.

## Store listing

- [ ] Name and short description reviewed.
- [ ] Full description reviewed.
- [ ] Category selected.
- [ ] Required screenshots uploaded.
- [x] Small promotional image uploaded.
- [x] Marquee promotional image uploaded.

## Privacy and review

- [ ] Privacy practices fields completed.
- [ ] Permission justifications match the current manifest.
- [ ] Public privacy policy URL provided.
- [ ] No API keys or private conversations appear in screenshots.
- [ ] Store listing, privacy policy, and review notes describe the same behavior.

## Packaging command

```bash
npm run build:chrome
(cd dist/lemon-cha && zip -r -X ../lemon-cha-extension-0.2.7.zip .)
```
