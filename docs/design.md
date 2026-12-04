# lemon cha Design System

This document defines the local UI rules for **lemon cha**, a browser AI chat extension. It is inspired by Material Design 3 principles, but adapted for this product's own lemon, natural, lightweight brand direction.

The component guidance below reflects the 0.2.9 workspace in a browser tab and in the Chrome Side Panel.

## Design Intent

lemon cha should feel calm, fresh, and easy to approach. The interface should support repeated AI conversations without visual pressure. It should feel more like a natural chat companion than a technical control panel.

Core qualities:

- Fresh and lemon-like
- Natural and lightweight
- Warm, low-pressure, and readable
- Clear enough for focused work
- Friendly without becoming decorative or childish

Avoid:

- Heavy cyberpunk or sci-fi AI styling
- Dense enterprise dashboard layouts
- Harsh neon colors
- Overly dark, metallic, or high-contrast futuristic surfaces
- Decorative effects that compete with chat bubbles or the lemon identity

## Material 3 Adaptation

Use Material Design 3 ideas as practical guidance:

- Start from tokens: color, spacing, shape, elevation, and type should be systematic.
- Make components stateful: hover, focus, active, disabled, selected, loading, and error states should be visible.
- Keep hierarchy clear: primary actions, secondary controls, content, and metadata should be visually distinct.
- Prefer soft surfaces and meaningful elevation over heavy borders or shadows.
- Use rounded shapes with restraint. Rounded corners should feel friendly, not bubbly or toy-like.
- Design for accessibility first: readable contrast, keyboard focus, semantic HTML, and predictable interaction.

Do not copy Material components blindly. Adapt them to the lemon cha brand.

## Color System

Primary palette:

- Lemon yellow: primary brand signal and active emphasis.
- Leaf green: success, send, available, and natural accent.
- Warm white: primary background and calm surface base.

Supporting colors:

- Soft warm neutrals for page backgrounds and masks.
- Muted gray-green for secondary text and quiet metadata.
- Gentle red only for destructive actions or clear errors.

Rules:

- Use existing CSS custom properties before adding new values.
- Prefer `--color-*` tokens over hardcoded one-off colors.
- Keep contrast high enough for text, controls, and selected states.
- Dark mode should preserve the lemon and leaf identity, not become cyberpunk.
- Do not introduce unrelated purples, electric blues, neon gradients, metallic grays, or harsh black surfaces.

## Typography

Typography should feel clean and product-focused.

Rules:

- Use the existing font stack and typography scale unless there is a clear product reason.
- Keep chat text highly readable with comfortable line height.
- Labels and compact controls can use smaller, heavier type, but must remain legible.
- Do not use oversized marketing-style headings inside the chat surface.
- Avoid negative letter spacing.

## Spacing and Layout

The layout should feel centered, calm, and scannable.

Rules:

- Keep the main conversation width constrained for comfortable reading.
- Align related elements to the same rail when they belong to the same workflow.
- Use consistent spacing tokens rather than arbitrary pixel values.
- Preserve breathing room around chat bubbles, input controls, and sidebar items.
- Avoid full-width text lines on large screens.
- Keep input controls reachable without crowding the message area.

Responsive expectations:

- Desktop: centered conversation rail, calm side navigation, strong input affordance.
- Tablet: preserve the conversation rail and avoid cramped action rows.
- Mobile: stack controls when needed and keep tap targets usable.

## Shape and Elevation

The product should feel soft and light.

Rules:

- Use existing radius tokens.
- Chat bubbles may be more rounded than utility controls, but should still feel precise.
- Use elevation sparingly for floating input, menus, and overlays.
- Avoid heavy shadows that make the UI feel dense or dramatic.
- Avoid nested card-on-card compositions.

## Components

### Chat Bubbles

Chat bubbles are a core brand element.

Rules:

- Keep assistant and user bubbles visually distinct.
- Preserve readable contrast in both light and dark mode.
- Message actions should stay compact and quiet.
- Avoid putting large decorative assets inside every message.

**Streaming and feedback**

- Keep completed Markdown blocks in place while the response streams so the reader can select text and scroll code horizontally. Preserve that position when the response finishes.
- Open the reasoning disclosure while reasoning arrives. Collapse it when the answer begins, unless the reader changed the disclosure state.
- Keep code controls in the block header. Put the labeled wrap toggle beside the compact copy icon. The wrap toggle exposes its pressed state, and the copy icon has an accessible name.
- Use a compact card on the message rail for request failures. Show the error in text and provide the relevant actions, such as opening model settings or retrying. Keep success feedback such as “Copied” in a short toast.

### Input Box

The input box is a primary product surface.

Rules:

- Keep it visually clear and easy to locate.
- Bottom controls should be compact and aligned.
- The send action should remain visually primary.
- Secondary controls such as model, prompt preset, and thinking mode should feel lightweight.
- Show the selected prompt preset in the composer dropdown. Keep the area above the text field clear and use the first dropdown option to return to chat without a preset.
- When floating over messages, use masks or surfaces so messages do not visually bleed through the input.
- Keep the model and preset or target-language selectors in two columns in the Side Panel. Put the send controls on their own right-aligned row to keep the input usable at narrow widths.

### Sidebar

The sidebar should support navigation without feeling heavy.

Rules:

- Product logo and name should feel unified.
- Conversation history should be grouped by time when helpful.
- Keep the collapse button, primary actions, preset icons, search, and settings on the same vertical centers when the sidebar changes width.
- Permanent actions should be easy to find, but avoid crowding the sidebar.
- Keep New Chat and Translation fixed. Show at most three other prompt shortcuts, ranked by the number of messages sent with each preset in conversation history. Break ties in catalog order and use that order before there is history. Keep the full catalog available in the composer dropdown.
- Group these shortcuts under **Frequent presets**, using the same heading style as **Folders**. Use a thin divider in the collapsed sidebar and reserve the same row height in both states.
- Place conversation search directly above Settings. Expanded, show the search field; collapsed, show the magnifier in the same row. Activating the magnifier expands the sidebar and focuses the field. Keep the search query when the sidebar changes width.
- Reveal row actions on hover, keyboard focus, or when the menu is open. Use a focusable button for the menu trigger and each action.
- Show rename fields in the row’s title position. `Enter` saves and `Esc` cancels, with focus returned to the row action.

### Menus and Selects

Rules:

- Menus must appear above other surfaces and should not be clipped by the input area.
- Menus may open upward or downward depending on available screen space.
- Menu styling should match the current surface, border, radius, and typography tokens.
- Menu options should remain readable when labels are long.
- Support arrow keys, `Home`, `End`, and `Enter` in dropdowns. Close with `Esc` and restore focus to the trigger.

### Settings

Rules:

- Settings pages should feel like part of the app, not a modal pasted on top.
- Use tabs and grouped fields for clarity.
- Avoid exposing redundant controls when the same setting is available elsewhere.

**Data and reset**

- Show scoped resets first, then JSON backup, chat history, and factory reset. Use the same spacing and surfaces across these groups. Keep the factory-reset group visually distinct with the danger surface.
- Put the backup title and hint on the left and the actions on the right. Place **Export** before **Import**. In a narrow view, move both actions below the hint and keep them aligned to the right.
- Use a secondary button, an AppIcon, and a short visible verb for both actions. The visible verb supplies the accessible name and makes a tooltip redundant.

**Connection checks and confirmations**

- Place **Check connection** and **Refresh local models** together as secondary actions with an icon and visible label. Show the result in text immediately below the buttons and keep long errors readable on narrow screens.
- Keep confirmations in the app. Use the standard panel surface, with **Cancel** first and focused by default. Put the confirming action last and use the danger style for operations such as clearing history or replacing the workspace.

## Interaction Rules

- Every interactive control should have a visible hover and focus state.
- Keyboard focus must be visible.
- Disabled states should be clear but not invisible.
- Loading states should explain what is happening without adding anxiety.
- Local model latency should show a calm, dynamic waiting state.
- Avoid sudden layout jumps when toggling sidebars, menus, or settings.
- Use `--focus-ring` for keyboard focus and keep interactive states consistent across the workspace and settings.
- Give icon-only controls an accessible label. When a button already has a visible label, mark its icon as decorative.

## Accessibility

Minimum expectations:

- Use semantic HTML controls whenever possible.
- Maintain readable contrast for text and controls.
- Keep focus states visible.
- Make icon-only buttons accessible with labels or titles.
- Do not rely on color alone to communicate critical state.
- Keep controls usable with keyboard navigation.

## Copy Tone

Copy should be concise, natural, and calm.

Rules:

- Prefer simple action labels.
- Avoid technical jargon unless it is necessary.
- Avoid dramatic AI language.
- System messages should not clutter the conversation; use temporary notices when possible.

## Implementation Rules

- Inspect existing UI structure before changing visuals.
- Reuse existing component patterns where possible.
- Prefer CSS variables and existing tokens.
- Add new tokens only when the value will be reused.
- Do not add a new UI library unless explicitly requested.
- Keep changes scoped to the requested UI behavior.
- Verify visual changes across relevant viewport sizes when practical.

### Stylesheet ownership

| File | Owns |
| --- | --- |
| `styles.css` | Entry point and stylesheet order |
| `src/styles/shell.css` | Theme tokens, shared controls, workspace frame, sidebar and row actions |
| `src/styles/settings.css` | Settings pages, form controls, settings feedback, and confirmation dialogs |
| `src/styles/chat.css` | Messages, Markdown, error cards, code blocks, and the composer |
| `src/styles/side-panel.css` | Layout overrides specific to the Chrome Side Panel |

Verify changes in a desktop tab and at 400px with the Side Panel layout. Check light and dark themes, keyboard focus, and long localized labels in the affected controls.
