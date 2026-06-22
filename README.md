<div align="center">

<img src="docs/logo.png" alt="Vikrant-Project — Chat History Saver" width="520" />

# Chat History Saver

### Never lose an AI conversation again. Resume any chat — anywhere, anytime.

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-2dd4bf?style=for-the-badge&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![License: MIT](https://img.shields.io/badge/License-MIT-a855f7?style=for-the-badge)](LICENSE)
[![Version](https://img.shields.io/badge/Version-1.2.1-3b82f6?style=for-the-badge)](https://github.com/vikrant-project/chat-history-saver/releases)
[![Platform](https://img.shields.io/badge/Chrome%20%7C%20Edge%20%7C%20Brave-Compatible-4ade80?style=for-the-badge)](#-installation)

**A blazingly fast, zero-config browser extension that silently captures your AI chat history (Claude · ChatGPT · Gemini · Emergent + universal fallback) so you can resume exactly where you left off — even after your credits run out or your session expires.**

[Install](#-installation) · [Features](#-features) · [How It Works](#-how-it-works) · [Comparison](#-why-not-just-use-x) · [FAQ](#-faq)

</div>

---

## 🤔 The Problem

You're deep into a 50-message coding session with Claude. You're 95% done. Then —

> ⚠️ **You've reached your daily message limit.**
> ⚠️ **Your free tier credits are exhausted.**
> ⚠️ **Conversation too long — please start a new chat.**

All that context. All those clarifications. All those refined prompts. **Gone.** You either pay up, wait hours, or start over and re-explain everything.

**Chat History Saver fixes this in one click.**

---

## ✨ Features

| Feature | What it does |
|---------|--------------|
| 🎯 **Auto-capture** | Silently records every prompt + response as you chat. Zero clicks. Zero config. |
| 🌍 **Universal compatibility** | Pre-tuned profiles for **Claude, ChatGPT, Gemini, Emergent** + a smart heuristic fallback that adapts to *any* chat UI (Perplexity, DeepSeek, Mistral, Grok, your own apps) without a code update |
| 📋 **One-click Resume Prompt** | Generates a paste-ready block with full history + instructions telling the next AI to *continue exactly where you left off* — works across platforms (start in Claude, finish in ChatGPT) |
| 💾 **Download as .txt** | Export the whole conversation as a plain text file for archiving |
| 🚫 **No reload needed** | Multi-layer auto-injection captures messages even on tabs you opened *before* installing the extension |
| 🔒 **100% local** | Everything stored in `chrome.storage.local`. **Zero servers, zero telemetry, zero data leaves your browser.** Open source — read the code yourself |
| 🎨 **Premium dev-tool UI** | Glass-morphism dark panel, live-capture pulse indicator, click-to-expand bubbles, JetBrains Mono content |
| 🔄 **Streaming-aware** | Properly handles token-by-token assistant responses without duplicate captures |
| 💪 **MV3 + service worker** | Modern, future-proof. No deprecated APIs. Compliant with Chrome's 2024+ requirements |
| 📦 **50-session ring buffer** | Keeps your last 50 conversations; oldest auto-purged. Never bloats local storage |

---

## 📥 Installation

### Option A — Load Unpacked (Recommended for now)

1. Download the latest **`chat-history-saver-v1.2.1.zip`** from the [Releases page](https://github.com/vikrant-project/chat-history-saver/releases)
2. Unzip it anywhere on your computer
3. Open `chrome://extensions/` (or `edge://extensions/`, `brave://extensions/`)
4. Toggle **Developer mode** ON (top-right)
5. Click **Load unpacked** → select the unzipped folder
6. Done! The Vikrant-Project icon appears in your toolbar 🎉

### Option B — From source

```bash
git clone https://github.com/vikrant-project/chat-history-saver.git
cd chat-history-saver
# Then load the folder unpacked as in Option A
```

> 📌 *Chrome Web Store listing coming soon.*

---

## 🚀 Usage

### Capture
Just chat normally. The extension runs silently. No popup, no notification, no friction.

### Resume after running out of credits
1. Click the **Vikrant-Project** icon in your toolbar
2. You'll see all captured messages with a live count
3. Click **`📋 Copy Resume Prompt`**
4. Open a new AI chat (same platform or a different one — ChatGPT, Claude, Gemini, anything)
5. Paste as your first message
6. The new AI reads the full history and continues seamlessly 🪄

### Other actions
- **`⬇ Download .txt`** — saves the conversation as a text file
- **`🗑 Clear`** — wipes the current session (current site only)

---

## 🧠 How It Works

```
┌─────────────────────────────────────────────────────────────────┐
│  Browser Tab (claude.ai / chatgpt.com / gemini / emergent / *)  │
│                                                                  │
│   ┌─────────────────────────────────────────────────────────┐   │
│   │  content.js  (injected on document_idle + on-demand)    │   │
│   │  ───────────────────────────────────────────────────    │   │
│   │  1. Detect site → load profile or universal heuristic   │   │
│   │  2. MutationObserver watches DOM for new messages       │   │
│   │  3. Debounced scan extracts user + assistant turns      │   │
│   │  4. Streaming-aware dedupe (handles token-by-token)     │   │
│   │  5. Persist to chrome.storage.local                     │   │
│   └────────────────────┬────────────────────────────────────┘   │
└────────────────────────┼─────────────────────────────────────────┘
                         │
                         ▼
        ┌────────────────────────────────────┐
        │   chrome.storage.local             │
        │   session_<hostname>_<timestamp>   │  ← persistent, local-only
        │   all_sessions: [...] (cap 50)     │
        └────────────────────┬───────────────┘
                             │
                             ▼
        ┌────────────────────────────────────┐
        │   popup/  (the 440×600 panel)      │
        │   - Live message list              │
        │   - Copy Resume Prompt button      │
        │   - Download .txt                  │
        │   - Clear session                  │
        └────────────────────────────────────┘

        ┌────────────────────────────────────┐
        │   background.js  (MV3 SW)          │
        │   - onInstalled / onStartup        │  → auto-injects into all
        │   - tabs.onUpdated / onActivated   │    open chat tabs so you
        │   - Storage CRUD message handlers  │    NEVER need to reload
        └────────────────────────────────────┘
```

### The Universal Heuristic 🧬

Most chat-history extensions break the day a site ships a CSS rename. We solved this with a **two-tier detection system**:

1. **Profiles first** — fast, exact selectors for known platforms
2. **Heuristic fallback** — if profiles return zero matches, we scan all elements for semantic hints in their `class`, `data-testid`, `data-role`, `data-author`, and `aria-label` attributes (looking for keywords like `user`, `human`, `assistant`, `agent`, `response`, `message`)

**Result:** new chat platforms work out of the box. DOM changes don't kill the extension. You don't have to wait for a patch.

---

## ⚖️ Why Not Just Use X?

| Capability | **Chat History Saver** | ChatGPT's Built-in History | Browser Bookmarks | "Save to Notion" Extensions | Manual Copy-Paste |
|------------|:---:|:---:|:---:|:---:|:---:|
| Works on Claude, Gemini, *and* ChatGPT | ✅ | ❌ ChatGPT only | ⚠️ Links only | ⚠️ Varies | ✅ |
| Works on Emergent / custom apps | ✅ | ❌ | ❌ | ❌ | ✅ |
| Auto-captures (no clicks) | ✅ | ✅ | ❌ | ❌ | ❌ |
| One-click **"Resume in new session"** prompt | ✅ | ❌ | ❌ | ❌ | ❌ |
| Cross-platform resume (Claude → ChatGPT) | ✅ | ❌ | ❌ | ❌ | ⚠️ Slow |
| Survives credit exhaustion | ✅ | ❌ (gated) | ❌ | ⚠️ Varies | ✅ |
| Works on tabs already open before install | ✅ | n/a | n/a | ❌ | ✅ |
| Survives DOM changes (heuristic fallback) | ✅ | n/a | n/a | ❌ Breaks often | ✅ |
| 100% local — zero servers | ✅ | ❌ | ✅ | ❌ Cloud | ✅ |
| Open source | ✅ MIT | ❌ | n/a | ⚠️ Mixed | n/a |
| Streaming-aware capture | ✅ | n/a | n/a | ❌ | n/a |
| Manifest V3 compliant | ✅ | n/a | n/a | ⚠️ Varies | n/a |

### What other tools *don't* provide

- **🔄 The Resume Prompt format** — a deliberately engineered text block that tells the *next* AI to continue without summarizing. No competitor does this.
- **🧬 Universal heuristic** — every other extension breaks when sites change their DOM. We adapt automatically.
- **⚡ Zero-reload injection** — most extensions require refreshing every tab after install. We don't.
- **🎯 Cross-platform context transfer** — your Claude conversation can become a ChatGPT conversation. Your Gemini work can flow into Claude. Vendor lock-in dies here.
- **🔒 True local-only privacy** — no analytics, no "anonymous usage stats", no cloud sync, no account. Audit the code yourself.

---

## 🛠️ Supported Platforms (Out of the Box)

| Platform | Status | Detection |
|----------|--------|-----------|
| **Claude** (claude.ai) | ✅ Profile | `[data-testid="user-message"]`, `.font-claude-message`, multi-fallback |
| **ChatGPT** (chatgpt.com / chat.openai.com) | ✅ Profile | `[data-message-author-role]` |
| **Gemini** (gemini.google.com) | ✅ Profile | `user-query`, `model-response` custom elements |
| **Emergent** (app.emergent.sh) | ✅ Profile | Multi-attribute matching |
| **Perplexity, DeepSeek, Mistral, Grok, etc.** | ✅ Heuristic | Auto-detected via semantic attributes |
| **Your custom internal chat tools** | ✅ Heuristic | Works if you use sensible `class` / `data-*` naming |

To add a hardcoded profile for a new platform, edit `SITE_PROFILES` in `content.js`. PRs welcome!

---

## 📂 Project Structure

```
chat-history-saver/
├── manifest.json              # MV3 manifest
├── background.js              # Service worker — proactive injection + storage CRUD
├── content.js                 # DOM observer + profiles + universal heuristic
├── popup/
│   ├── popup.html             # 440×600 panel markup
│   ├── popup.css              # Premium dark glass theme
│   ├── popup.js               # UI logic + clipboard + download
│   └── logo.png               # Brand mark
├── icons/
│   ├── icon16.png             # Toolbar
│   ├── icon48.png             # Extensions page
│   └── icon128.png            # Detail modal & store listing
├── docs/
│   └── logo.png               # README hero image
├── LICENSE                    # MIT
└── README.md                  # You are here
```

---

## 🔐 Privacy & Permissions

The manifest requests:

- `storage` — to save your captured chats locally (`chrome.storage.local`)
- `activeTab` — to know which site you're currently on
- `scripting` — to inject the capture script on-demand
- `tabs` — to detect tab navigation/activation events (proactive injection)
- `host_permissions: <all_urls>` — required because the heuristic must be able to *try* on any chat-like hostname; the extension stays dormant on non-chat pages

**What we DO NOT do:**
- ❌ Send any data anywhere
- ❌ Use analytics or telemetry
- ❌ Require an account or API key
- ❌ Sync to the cloud
- ❌ Read pages we don't recognize as chat UIs (heuristic only activates on plausible chat hostnames)

Audit the entire codebase in under 10 minutes. It's ~400 lines of clean JS.

---

## 🗺 Roadmap

- [ ] Chrome Web Store listing
- [ ] Multi-session browser (view & switch between past conversations)
- [ ] Markdown / JSON export formats
- [ ] Optional encrypted sync via WebDAV / Nextcloud
- [ ] Firefox port (WebExtensions)
- [ ] Profile contributions for: Poe, Pi, Character.AI, Cohere, HuggingChat
- [ ] Smart summarization of long histories before pasting (optional)

---

## 🤝 Contributing

PRs are welcome! Especially for:
- New site profiles
- Bug fixes
- UI polish
- New export formats

```bash
git clone https://github.com/vikrant-project/chat-history-saver.git
# Edit, test by loading unpacked in chrome://extensions
# Open a PR
```

---

## ❓ FAQ

**Q: Does this work on mobile?**
A: Not yet. Chrome on Android doesn't support extensions. Stay tuned for a Kiwi Browser guide.

**Q: My company's internal AI chat isn't being captured.**
A: The heuristic should catch it. If not, open an issue with the HTML structure of one message and we'll add a profile.

**Q: Will my chats be sent anywhere?**
A: No. Read the code. There is literally no `fetch()`, `XMLHttpRequest`, or `WebSocket` to any external domain anywhere in the extension.

**Q: Can I move my saved chats to another browser?**
A: Yes — use the `⬇ Download .txt` button on each session, or export the Chrome storage via DevTools.

**Q: Why did you build this?**
A: Because losing a 2-hour deep dive with an AI because of a usage cap is one of the most frustrating experiences in modern computing. So we fixed it.

---

## 📜 License

MIT © [Vikrant-Project](https://github.com/vikrant-project)

---

<div align="center">

**Built with ☕ and frustration by [Vikrant-Project](https://github.com/vikrant-project)**

If this saved you a session, [⭐ star the repo](https://github.com/vikrant-project/chat-history-saver).

</div>
