// AI Chat History Saver - content script (2026, universal heuristic edition)
// - Specific profiles for known chat sites (priority)
// - Universal heuristic fallback for ANY chat-like page (no per-site selectors needed)
// - Multi-selector arrays, streaming-aware dedupe, nested-node pruning.
// - Idempotent: safe to inject multiple times (auto + on-demand via popup).

(function () {
  if (window.__VIKRANT_CHS_LOADED__) { return; }
  window.__VIKRANT_CHS_LOADED__ = true;
  // ---- 1. Known site profiles (selector arrays, first non-empty wins) ----
  const SITE_PROFILES = {
    "claude.ai": {
      user: ['[data-testid="user-message"]', 'div.font-user-message', 'div[class*="user-message"]', '.human-turn'],
      bot:  ['.font-claude-message', '.font-claude-response', 'div[data-is-streaming]', '[data-testid="assistant-message"]', '.assistant-turn']
    },
    "chatgpt.com": {
      user: ['[data-message-author-role="user"]'],
      bot:  ['[data-message-author-role="assistant"]']
    },
    "chat.openai.com": {
      user: ['[data-message-author-role="user"]'],
      bot:  ['[data-message-author-role="assistant"]']
    },
    "gemini.google.com": {
      user: ['user-query', '.user-query', '[class*="user-query"]'],
      bot:  ['model-response', '.model-response', 'message-content', '[class*="model-response"]']
    },
    // Emergent platform (chat UI inside app.emergent.sh / emergent.sh)
    "emergent.sh": {
      user: [
        '[data-testid*="user-message" i]',
        '[data-role="user"]',
        '[data-author="user"]',
        '[class*="user-message" i]',
        '[class*="UserMessage"]',
        '[class*="human-message" i]'
      ],
      bot: [
        '[data-testid*="assistant-message" i]',
        '[data-testid*="agent-message" i]',
        '[data-role="assistant"]',
        '[data-role="agent"]',
        '[data-author="assistant"]',
        '[class*="assistant-message" i]',
        '[class*="agent-message" i]',
        '[class*="AssistantMessage"]',
        '[class*="AgentMessage"]',
        '[class*="bot-message" i]'
      ]
    }
  };

  const hostname = window.location.hostname;
  let profile = null;
  let matchedHost = null;
  for (const key of Object.keys(SITE_PROFILES)) {
    if (hostname === key || hostname.endsWith("." + key)) {
      profile = SITE_PROFILES[key];
      matchedHost = key;
      break;
    }
  }

  // ---- 2. Universal heuristic fallback ----
  // Activate on any hostname that LOOKS like a chat app (URL contains chat/app keywords
  // OR a known LLM provider domain pattern). On non-chat pages, the heuristic will
  // simply find nothing and stay silent — safe to run anywhere.
  const UNIVERSAL_HINTS = /chat|gpt|llm|assistant|agent|copilot|claude|gemini|emergent|perplexity|deepseek|mistral|grok|app\./i;
  const useHeuristic = !profile && UNIVERSAL_HINTS.test(hostname);

  if (!profile && !useHeuristic) {
    return; // Dormant on clearly non-chat pages
  }

  console.log(
    "[AI Chat History Saver] active on", hostname,
    "mode=", profile ? ("profile:" + matchedHost) : "heuristic"
  );

  // ---- 3. Session ----
  const SESSION_KEY = "ai_chat_history_session_id";
  let sessionId = sessionStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = hostname + "_" + Date.now();
    sessionStorage.setItem(SESSION_KEY, sessionId);
  }
  try { chrome.runtime.sendMessage({ type: "REGISTER_SESSION", sessionId }); } catch (e) {}

  const storageKey = "session_" + sessionId;

  let captured = [];
  const seenHashes = new Set();

  function hashCode(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) { h = ((h << 5) - h) + str.charCodeAt(i); h |= 0; }
    return String(h);
  }

  chrome.storage.local.get(storageKey, (data) => {
    const existing = data[storageKey];
    if (Array.isArray(existing)) {
      captured = existing.slice();
      for (const m of captured) seenHashes.add(m.role + ":" + hashCode(m.content));
    }
  });

  function queryFirst(selectorList) {
    if (!Array.isArray(selectorList)) return [];
    for (const sel of selectorList) {
      try {
        const nodes = document.querySelectorAll(sel);
        if (nodes && nodes.length > 0) return Array.from(nodes);
      } catch (e) {}
    }
    return [];
  }

  function pruneNested(nodes) {
    return nodes.filter((n) => {
      for (const other of nodes) {
        if (other !== n && other.contains(n)) return false;
      }
      return true;
    });
  }

  // Universal heuristic: scan for elements whose class / data-attrs contain role hints.
  // Returns {userNodes, botNodes} both pre-pruned of nested nodes.
  function heuristicScan() {
    const USER_HINTS = /(user|human|you-message|prompt-message)/i;
    const BOT_HINTS  = /(assistant|agent|response|model-message|ai-message|bot-message|claude|gpt|gemini)/i;

    const userSet = new Set();
    const botSet  = new Set();

    // Strategy: walk all elements that have data-testid OR a class with "message" in the name
    // (limits scan to plausible chat nodes — performance + accuracy).
    let candidates;
    try {
      candidates = document.querySelectorAll(
        '[data-testid], [data-role], [data-author], [class*="message" i], [class*="Message"]'
      );
    } catch (e) { return { userNodes: [], botNodes: [] }; }

    for (const el of candidates) {
      // Combine all signal strings for this node
      const signal = [
        el.getAttribute("data-testid") || "",
        el.getAttribute("data-role") || "",
        el.getAttribute("data-author") || "",
        el.getAttribute("aria-label") || "",
        el.className && typeof el.className === "string" ? el.className : ""
      ].join(" ");

      const isUser = USER_HINTS.test(signal);
      const isBot  = !isUser && BOT_HINTS.test(signal);
      if (!isUser && !isBot) continue;

      // Require some visible text to consider it a message
      const text = (el.innerText || el.textContent || "").trim();
      if (!text || text.length < 2) continue;

      if (isUser) userSet.add(el);
      else        botSet.add(el);
    }

    return {
      userNodes: pruneNested(Array.from(userSet)),
      botNodes:  pruneNested(Array.from(botSet))
    };
  }

  function scanMessages() {
    let userNodes = [];
    let botNodes  = [];

    if (profile) {
      userNodes = pruneNested(queryFirst(profile.user));
      botNodes  = pruneNested(queryFirst(profile.bot));
    }

    // If profile yielded nothing (or no profile), use universal heuristic.
    if (userNodes.length === 0 && botNodes.length === 0) {
      const h = heuristicScan();
      userNodes = h.userNodes;
      botNodes  = h.botNodes;
    }

    if (userNodes.length === 0 && botNodes.length === 0) return;

    const allNodes = [];
    userNodes.forEach((n) => allNodes.push({ role: "user", node: n }));
    botNodes.forEach((n) => allNodes.push({ role: "assistant", node: n }));
    allNodes.sort((a, b) => {
      if (a.node === b.node) return 0;
      const pos = a.node.compareDocumentPosition(b.node);
      if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
      if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      return 0;
    });

    let changed = false;
    for (const { role, node } of allNodes) {
      const text = (node.innerText || node.textContent || "").trim();
      if (!text || text.length < 2) continue;
      const h = role + ":" + hashCode(text);
      if (seenHashes.has(h)) continue;
      // Streaming-aware: if a previous assistant message is a strict prefix, replace it.
      if (role === "assistant" && captured.length > 0) {
        const last = captured[captured.length - 1];
        if (last.role === "assistant" && text.startsWith(last.content) && text !== last.content) {
          seenHashes.delete(last.role + ":" + hashCode(last.content));
          captured.pop();
        }
      }
      seenHashes.add(h);
      captured.push({ role, content: text, timestamp: Date.now() });
      changed = true;
    }

    if (changed) {
      chrome.storage.local.set({ [storageKey]: captured }, () => {
        try {
          chrome.runtime.sendMessage({ type: "NEW_MESSAGES", sessionId, count: captured.length });
        } catch (e) {}
      });
    }
  }

  // Debounce
  let debounceTimer = null;
  function debounce() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(scanMessages, 350);
  }

  debounce();
  const observer = new MutationObserver(() => { debounce(); });
  observer.observe(document.body, { childList: true, subtree: true });

  // Safety re-scan every 3s for batched / shadow-DOM mutations.
  setInterval(scanMessages, 3000);
})();
