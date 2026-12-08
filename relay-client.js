// relay-client.js — the app side of the bridge. No secret lives in this file:
// the key is pasted once into the app's own settings field and kept there.

const DEFAULT_POLL_MS = 5000;      // ask for commands every 5s
const DEFAULT_HEARTBEAT_MS = 600000; // report state even if nothing changed, every 10 min

function createRelay({ url, key, onCommand, getState, pollMs = DEFAULT_POLL_MS, heartbeatMs = DEFAULT_HEARTBEAT_MS }) {
  if (!url || !key) throw new Error('relay: url and key are required');
  const base = url.replace(/\/+$/, '');
  const seen = new Set();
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
    await call('/state', { method: 'POST', body: JSON.stringify({ done, state: state ?? null }) });
    lastState = json;
    lastStateAt = now;
  }

  async function tick() {
    if (stopped) return;
    let delay = pollMs;
    try {
      const { commands = [] } = await call('/commands');
      const done = [];
      for (const cmd of commands) {
        if (!cmd || seen.has(cmd.id)) continue;
        seen.add(cmd.id);
        try {
          await onCommand(cmd);
        } catch (err) {
          // Leave it unacked so the next poll tries again; report the failure upward.
          console.error('relay: command failed', cmd.id, err);
          continue;
        }
        done.push(cmd.id);
      }
      await postState(await getState(), done);
    } catch (err) {
      console.error('relay: poll failed', err.message);
      delay = Math.min(pollMs * 6, 30000); // back off when offline, keep trying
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
