// Vikrant-Project — Chat History Saver popup v1.2.0

const SESSION_KEY = "ai_chat_history_session_id";

const el = {
  list: document.getElementById("message-list"),
  siteBadge: document.getElementById("site-badge"),
  msgCount: document.getElementById("msg-count"),
  sessionIdDisplay: document.getElementById("session-id-display"),
  btnCopy: document.getElementById("btn-copy"),
  btnDownload: document.getElementById("btn-download"),
  btnClear: document.getElementById("btn-clear"),
  statusBar: document.getElementById("status-bar"),
  statusPill: document.getElementById("status-pill"),
  statusText: document.getElementById("status-text"),
  toast: document.getElementById("toast"),
};

let currentSessionId = null;
let currentHostname = "";
let currentMessages = [];

function setStatus(text) { el.statusBar.textContent = text; }

function setLive(isLive) {
  if (isLive) {
    el.statusPill.classList.remove("idle");
    el.statusText.textContent = "LIVE";
  } else {
    el.statusPill.classList.add("idle");
    el.statusText.textContent = "IDLE";
  }
}

function showToast(text) {
  el.toast.textContent = text;
  el.toast.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.toast.hidden = true; }, 1800);
}

function shortSession(sid) {
  if (!sid) return "no session";
  // Trim "_<timestamp>" to last 6 digits for compactness
  const parts = sid.split("_");
  const host = parts.slice(0, -1).join("_");
  const ts = parts[parts.length - 1];
  return host + " · " + (ts ? ts.slice(-6) : "");
}

function renderMessages(messages) {
  el.list.innerHTML = "";
  if (!messages || messages.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML = `
      <div class="empty-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="42" height="42" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      </div>
      <p class="empty-title">No messages captured yet</p>
      <p class="empty-sub">Open Claude, ChatGPT, Gemini or Emergent and start chatting — capture is automatic.</p>
    `;
    el.list.appendChild(empty);
    el.msgCount.textContent = "0";
    return;
  }
  for (const m of messages) {
    const row = document.createElement("div");
    row.className = "msg msg-" + (m.role === "user" ? "user" : "assistant");
    row.setAttribute("data-testid", "msg-" + m.role);

    const role = document.createElement("span");
    role.className = "msg-role";
    role.textContent = m.role === "user" ? "USER" : "ASSISTANT";
    row.appendChild(role);

    const content = document.createElement("div");
    content.className = "msg-content";
    content.textContent = m.content;
    row.appendChild(content);

    // Click to expand/collapse long messages
    row.addEventListener("click", () => row.classList.toggle("expanded"));

    el.list.appendChild(row);
  }
  el.msgCount.textContent = String(messages.length);
  requestAnimationFrame(() => { el.list.scrollTop = el.list.scrollHeight; });
}

function buildResumePrompt(messages, sessionId, hostname) {
  const lines = [];
  lines.push("=== AI CHAT HISTORY - RESUME PROMPT ===");
  lines.push("Captured from: " + (hostname || "unknown"));
  lines.push("Session: " + (sessionId || "unknown"));
  lines.push("Messages: " + messages.length);
  lines.push("Date: " + new Date().toISOString());
  lines.push("");
  lines.push("The following is my complete previous conversation with an AI assistant.");
  lines.push("Please read the full history carefully and continue our conversation from where we left off.");
  lines.push("Do not summarize or skip any context. Treat this as a seamless continuation.");
  lines.push("");
  lines.push("--- CONVERSATION HISTORY START ---");
  lines.push("");
  for (const m of messages) {
    lines.push(m.role === "user" ? "[USER]" : "[ASSISTANT]");
    lines.push(m.content);
    lines.push("");
  }
  lines.push("--- CONVERSATION HISTORY END ---");
  lines.push("");
  const last = messages[messages.length - 1];
  let summary = "the previous exchange.";
  if (last) {
    const snippet = (last.content || "").slice(0, 160).replace(/\s+/g, " ");
    summary = "the " + (last.role === "user" ? "user asked" : "assistant said") + ': "' + snippet + '..."';
  }
  lines.push("Now please continue the conversation. The last thing that was happening was: " + summary);
  return lines.join("\n");
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs && tabs[0] ? tabs[0] : null;
}

// Force-inject content.js into the active tab if it isn't already running there.
// This solves "I need to reload the page to capture chats" for tabs that were
// already open before the extension was installed/updated.
async function ensureContentScriptLoaded(tab) {
  if (!tab || !tab.id || !tab.url) return;
  // Skip chrome://, edge://, about:, file:// — scripting API can't inject there.
  if (!/^https?:/i.test(tab.url)) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });
  } catch (e) {
    // Common harmless errors: "Cannot access chrome:// URL", "Frame was removed".
    console.debug("[Vikrant CHS] inject skipped:", e && e.message ? e.message : e);
  }
}

async function resolveSessionForActiveTab() {
  const tab = await getActiveTab();
  if (!tab || !tab.url) return null;
  // Inject content script into the live tab so existing-open pages capture without reload.
  await ensureContentScriptLoaded(tab);
  let hostname = "";
  try { hostname = new URL(tab.url).hostname; } catch (e) { hostname = ""; }
  currentHostname = hostname;
  el.siteBadge.textContent = hostname || "—";

  const data = await chrome.storage.local.get("all_sessions");
  const all = Array.isArray(data.all_sessions) ? data.all_sessions : [];
  const matching = all.filter((s) => s.startsWith(hostname + "_"));
  if (matching.length === 0) return null;
  matching.sort((a, b) => {
    const ta = parseInt(a.split("_").pop(), 10) || 0;
    const tb = parseInt(b.split("_").pop(), 10) || 0;
    return tb - ta;
  });
  return matching[0];
}

async function loadSession() {
  currentSessionId = await resolveSessionForActiveTab();
  if (!currentSessionId) {
    el.sessionIdDisplay.textContent = "no session";
    currentMessages = [];
    renderMessages([]);
    setLive(false);
    setStatus("No session yet. Capturing in background — click again in a moment.");
    // Re-poll once after 1.2s in case the just-injected content script captures messages
    setTimeout(loadSession._retry || (loadSession._retry = () => silentRefresh()), 1200);
    return;
  }
  el.sessionIdDisplay.textContent = shortSession(currentSessionId);
  const key = "session_" + currentSessionId;
  const data = await chrome.storage.local.get(key);
  currentMessages = Array.isArray(data[key]) ? data[key] : [];
  renderMessages(currentMessages);
  setLive(currentMessages.length > 0);
  setStatus("Updated " + new Date().toLocaleTimeString());
}

async function silentRefresh() {
  const sid = await resolveSessionForActiveTab();
  if (!sid) return;
  currentSessionId = sid;
  el.sessionIdDisplay.textContent = shortSession(sid);
  const data = await chrome.storage.local.get("session_" + sid);
  currentMessages = Array.isArray(data["session_" + sid]) ? data["session_" + sid] : [];
  renderMessages(currentMessages);
  setLive(currentMessages.length > 0);
  setStatus("Updated " + new Date().toLocaleTimeString());
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === "NEW_MESSAGES") {
    if (!currentSessionId || msg.sessionId === currentSessionId) loadSession();
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (currentSessionId && changes["session_" + currentSessionId]) {
    const v = changes["session_" + currentSessionId].newValue;
    currentMessages = Array.isArray(v) ? v : [];
    renderMessages(currentMessages);
    setLive(currentMessages.length > 0);
    setStatus("Updated " + new Date().toLocaleTimeString());
  }
});

el.btnCopy.addEventListener("click", async () => {
  if (!currentMessages || currentMessages.length === 0) {
    setStatus("Nothing to copy — no messages captured yet.");
    showToast("Nothing to copy");
    return;
  }
  const text = buildResumePrompt(currentMessages, currentSessionId, currentHostname);
  try {
    await navigator.clipboard.writeText(text);
    showToast("Copied " + currentMessages.length + " messages");
    setStatus("Resume prompt copied (" + currentMessages.length + " messages).");
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); showToast("Copied"); }
    catch (_) { setStatus("Copy failed: " + e); }
    document.body.removeChild(ta);
  }
});

el.btnDownload.addEventListener("click", () => {
  if (!currentMessages || currentMessages.length === 0) {
    setStatus("Nothing to download yet.");
    showToast("Nothing to download");
    return;
  }
  const text = buildResumePrompt(currentMessages, currentSessionId, currentHostname);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "chat_history_" + (currentSessionId || "session") + ".txt";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus("Downloaded " + currentMessages.length + " messages.");
  showToast("Downloaded .txt");
});

el.btnClear.addEventListener("click", async () => {
  if (!currentSessionId) {
    setStatus("No session to clear.");
    return;
  }
  const sid = currentSessionId;
  await new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "CLEAR_SESSION", sessionId: sid }, () => resolve());
  });
  currentMessages = [];
  renderMessages([]);
  setLive(false);
  setStatus("Session cleared.");
  showToast("Session cleared");
});

loadSession();
