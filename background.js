// AI Chat History Saver - MV3 service worker
// Stateless: all state lives in chrome.storage.local
// v1.2.1 — added proactive content-script injection so users never need to reload pages.

const ALL_SESSIONS_KEY = "all_sessions";
const MAX_SESSIONS = 50;

// Hostnames where we want to be sure the content script is running.
const PROACTIVE_HOST_HINTS = /(claude\.ai|chatgpt\.com|chat\.openai\.com|gemini\.google\.com|emergent\.sh|perplexity\.ai|deepseek\.com|mistral\.ai|grok\.com|x\.ai|chat\.)/i;

async function injectContentIfPossible(tab) {
  if (!tab || !tab.id || !tab.url) return;
  if (!/^https?:/i.test(tab.url)) return;
  let host = "";
  try { host = new URL(tab.url).hostname; } catch (e) { return; }
  if (!PROACTIVE_HOST_HINTS.test(host)) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: false },
      files: ["content.js"]
    });
  } catch (e) {
    // Safe to ignore — page may be closed/restricted/etc.
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  console.log("Vikrant CHS installed/updated");
  const data = await chrome.storage.local.get(ALL_SESSIONS_KEY);
  if (!Array.isArray(data[ALL_SESSIONS_KEY])) {
    await chrome.storage.local.set({ [ALL_SESSIONS_KEY]: [] });
  }
  // Inject into all currently-open chat tabs so users don't need to reload.
  try {
    const tabs = await chrome.tabs.query({});
    for (const t of tabs) await injectContentIfPossible(t);
  } catch (e) { /* ignore */ }
});

chrome.runtime.onStartup.addListener(async () => {
  try {
    const tabs = await chrome.tabs.query({});
    for (const t of tabs) await injectContentIfPossible(t);
  } catch (e) { /* ignore */ }
});

// Inject on tab navigation completion (covers SPA route changes & fresh nav)
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.status === "complete") injectContentIfPossible(tab);
});

// Inject when a tab becomes active (covers tabs that were dormant)
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    injectContentIfPossible(tab);
  } catch (e) { /* tab gone */ }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      if (!msg || !msg.type) { sendResponse({ ok: false, error: "missing type" }); return; }

      if (msg.type === "GET_SESSION") {
        const key = "session_" + msg.sessionId;
        const data = await chrome.storage.local.get(key);
        sendResponse({ ok: true, messages: data[key] || [] });
        return;
      }

      if (msg.type === "CLEAR_SESSION") {
        const key = "session_" + msg.sessionId;
        await chrome.storage.local.remove(key);
        const data = await chrome.storage.local.get(ALL_SESSIONS_KEY);
        const all = Array.isArray(data[ALL_SESSIONS_KEY]) ? data[ALL_SESSIONS_KEY] : [];
        const updated = all.filter((s) => s !== msg.sessionId);
        await chrome.storage.local.set({ [ALL_SESSIONS_KEY]: updated });
        sendResponse({ ok: true });
        return;
      }

      if (msg.type === "REGISTER_SESSION") {
        const data = await chrome.storage.local.get(ALL_SESSIONS_KEY);
        let all = Array.isArray(data[ALL_SESSIONS_KEY]) ? data[ALL_SESSIONS_KEY] : [];
        if (!all.includes(msg.sessionId)) all.push(msg.sessionId);
        if (all.length > MAX_SESSIONS) {
          const sorted = [...all].sort((a, b) => {
            const ta = parseInt(a.split("_").pop(), 10) || 0;
            const tb = parseInt(b.split("_").pop(), 10) || 0;
            return ta - tb;
          });
          const toRemove = sorted.slice(0, sorted.length - MAX_SESSIONS);
          for (const sid of toRemove) await chrome.storage.local.remove("session_" + sid);
          all = sorted.slice(sorted.length - MAX_SESSIONS);
        }
        await chrome.storage.local.set({ [ALL_SESSIONS_KEY]: all });
        sendResponse({ ok: true });
        return;
      }

      if (msg.type === "NEW_MESSAGES") { sendResponse({ ok: true }); return; }

      sendResponse({ ok: false, error: "unknown type" });
    } catch (e) {
      sendResponse({ ok: false, error: String(e) });
    }
  })();
  return true;
});

chrome.action.onClicked.addListener(() => { console.log("Vikrant CHS clicked"); });
