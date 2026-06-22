# Changelog

All notable changes to **Chat History Saver** are documented here.

## [1.2.1] — 2026-01-23

### Added
- **Proactive content-script injection** (`background.js`): listens to `tabs.onUpdated`, `tabs.onActivated`, `runtime.onInstalled`, `runtime.onStartup` and injects `content.js` into matching open tabs automatically.
- **Popup-time auto-injection** via `chrome.scripting.executeScript` so opening the popup forces the script into the active tab if missing.
- **Idempotency guard** in `content.js` (`window.__VIKRANT_CHS_LOADED__`) prevents duplicate MutationObservers on re-injection.
- New `tabs` permission to support tab-event listeners.

### Fixed
- **Extension icons** — re-cropped tightly to just the icon-mark portion of the logo (true 365×365 square instead of the prior wide rectangle). 16/48/128 PNGs now render correctly in toolbar and extensions page.

## [1.2.0] — 2026-01-23

### Added
- **Premium UI refresh** branded as *Vikrant-Project — Chat History Saver*
- Logo in popup header, glass-morphism dark panel
- Live-capture pulse-dot indicator (green = capturing, idle = nothing yet)
- Color-coded message bubbles: teal accent for user, purple for assistant
- Click-to-expand long messages, fade-out mask for truncated content
- Gradient toast notifications
- JetBrains Mono for message content, Inter for chrome
- 3-card stats grid (Site / Messages / Session)
- Icons generated from user-supplied logo

## [1.1.0] — 2026-01-23

### Added
- **Universal heuristic detector** — automatically catches messages on any unknown chat site by scanning semantic attributes (`class`, `data-testid`, `data-role`, `data-author`, `aria-label`) for keywords like `user`, `human`, `assistant`, `agent`, `response`
- **app.emergent.sh / emergent.sh profile** — full support for Emergent's chat UI
- Activation gate so heuristic only runs on plausible chat hostnames (`chat|gpt|llm|assistant|agent|copilot|claude|gemini|emergent|perplexity|deepseek|mistral|grok|app.`)

## [1.0.1] — 2026-01-23

### Fixed
- **Stale CSS selectors** — Claude.ai's `.human-turn` / `.assistant-turn` were replaced with `[data-testid="user-message"]` and `.font-claude-message`/`.font-claude-response`
- Multi-fallback selector arrays per site so future DOM changes don't break capture
- Streaming-aware dedupe: assistant partial replaced when new text starts with old text
- `pruneNested()` removes duplicate parent+child captures
- 3-second safety re-scan for batched/shadow-DOM mutations

## [1.0.0] — 2026-01-23

### Initial release
- Manifest V3 Chromium extension
- Profiles for Claude, ChatGPT, Gemini
- MutationObserver-based capture
- Resume Prompt generation
- Download as .txt
- Clear session
- 50-session ring buffer
