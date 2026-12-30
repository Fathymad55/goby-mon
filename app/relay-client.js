// relay-client.js — the app side of the bridge. No secret lives in this file:
// the key is pasted once into the app's own settings field and kept there.

const DEFAULT_POLL_MS = 5000;      // ask for commands every 5s
const DEFAULT_HEARTBEAT_MS = 600000; // report state even if nothing changed, every 10 min

function createRelay({ url, key, onCommand, getState, onError, pollMs = DEFAULT_POLL_MS, heartbeatMs = DEFAULT_HEARTBEAT_MS }) {
  if (!url || !key) throw new Error('relay: url and key are required');
  const base = url.replace(/\/+$/, '');
  const PAGE_ID = (function () {
    try { var p = sessionStorage.getItem('goby.pageId'); if (!p) { p = 'p' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('goby.pageId', p); } return p; }
    catch (e) { return 'p' + Math.random().toString(36).slice(2, 10); }
  })();
  window.RELAY_PAGE_ID = PAGE_ID;
  const TTL_MS = 60000;
  const firstSeen = {};
  const SEEN_KEY = 'goby.relay.seen';
  function loadSeen() { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch (e) { return new Set(); } }
  function saveSeen(s) { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...s].slice(-400))); } catch (e) {} }
  const seen = loadSeen();
  const results = {};
  let stopped = false;
  let timer = null;
  let lastState = '';
  let lastStateAt = 0;

  const headers = { 'content-type': 'application/json', 'x-relay-key': key };

  async function call(path, init = {}) {
    const res = await fetch(base + path, { ...init, headers });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`relay ${path} ${res.status} ${body.error || ''}`.trim());
    return body;
  }

  async function postState(state, done = []) {
    const json = JSON.stringify(state ?? null);
    const now = Date.now();
    const changed = json !== lastState;
    const due = now - lastStateAt > heartbeatMs;
    if (!changed && !due && done.length === 0) return;
    await call('/state', { method: 'POST', body: JSON.stringify({ done, state: state ?? null, page: PAGE_ID }) });
    lastState = json;
    lastStateAt = now;
  }

  async function tick() {
    if (stopped) return;
    let delay = pollMs;
    try {
      const { commands = [] } = await call('/commands');
      const mine = commands.filter((c) => c && c.id && !seen.has(c.id) && (!c.page || c.page === PAGE_ID));
      const others = commands.filter((c) => c && c.id && !seen.has(c.id) && c.page && c.page !== PAGE_ID);
      const now = Date.now();
      const expired = [];
      const fresh = [];
      for (const c of mine) {
        const at = +(c.at || c.ts || 0) || (firstSeen[c.id] = firstSeen[c.id] || now);
        if (now - at > TTL_MS) expired.push(c); else fresh.push(c);
      }
      if (others.length) { for (const c of others) seen.add(c.id); saveSeen(seen); }
      if (fresh.length || expired.length || others.length) {
        for (const cmd of fresh.concat(expired)) seen.add(cmd.id);
        saveSeen(seen);
        await postState(await getState(), fresh.concat(expired).concat(others).map((c) => c.id));
        for (const c of expired) results[c.id] = { ok: false, at: now, error: 'expired', version: window.BUILD_VERSION || null };
      }
      if (fresh.length) {
        for (const cmd of fresh) {
          try {
            await onCommand(cmd);
            results[cmd.id] = { ok: true, at: Date.now() };
          } catch (err) {
            results[cmd.id] = { ok: false, at: Date.now(), error: String((err && err.message) || err),
              version: window.BUILD_VERSION || (typeof VERSION !== 'undefined' ? VERSION : null),
              catalogCount: (window.BUS && BUS.catalog) ? (BUS.catalog() || []).length : null };
            console.error('relay: command failed', cmd.id, err);
          }
        }
        await postState(await getState(), []);
      } else {
        await postState(await getState(), []);
      }
    } catch (err) {
      const msg = String((err && err.message) || err);
      console.error('relay: poll failed', msg);
      if (typeof onError === 'function') { try { onError(err); } catch (e) {} }
      // a rejected key will not fix itself: slow right down, but keep trying
      delay = / (401|403) /.test(msg) ? 30000 : Math.min(pollMs * 6, 30000);
    }
    if (!stopped) timer = setTimeout(tick, delay);
  }

  // Post the current state once at start, then begin polling.
  postState(typeof getState === 'function' ? getState() : null).catch(() => {});
  timer = setTimeout(tick, 0);

  return {
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
    results() { return Object.assign({}, results); },
    pageId: PAGE_ID,
    async clear() {
      const { commands = [] } = await call('/commands');
      const ids = commands.filter((c) => c && c.id).map((c) => c.id);
      for (const id of ids) { seen.add(id); results[id] = { ok: false, at: Date.now(), error: 'cleared' }; }
      saveSeen(seen);
      await postState(await getState(), ids);
      return ids.length;
    },
    // Call this when something changes in the app so the state goes out right away.
    push() {
      return postState(typeof getState === 'function' ? getState() : null).catch(() => {});
    },
  };
}

// Usage in the app:
//
//   const relay = createRelay({
//     url: '<relay url>',
//     key: settings.relayKey,
//     onCommand: async (cmd) => { await runCommand(cmd.text); },   // throw to retry later
//     getState: () => ({ project: currentProject.name, clips: timeline.length, playhead, preview: '540x960', lastAction: lastActionText }),
//   });

window.createRelay = createRelay;
