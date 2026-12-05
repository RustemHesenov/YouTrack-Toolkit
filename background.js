// Registers the content scripts dynamically for self-hosted YouTrack sites added from the popup.
const IDS = ['ytpro-custom-main', 'ytpro-custom'];

async function syncScripts() {
  const { sites = [] } = await chrome.storage.local.get('sites');
  try {
    await chrome.scripting.unregisterContentScripts({ ids: IDS });
  } catch (_) { /* none registered */ }
  if (!sites.length) return;

  const granted = (await chrome.permissions.getAll()).origins || [];
  const matches = sites.map((s) => `${s}/*`).filter((m) => granted.includes(m));
  if (!matches.length) return;

  await chrome.scripting.registerContentScripts([
    { id: IDS[0], matches, js: ['inject.js'], world: 'MAIN', runAt: 'document_start' },
    { id: IDS[1], matches, js: ['content.js'], runAt: 'document_idle' }
  ]);
}

chrome.runtime.onInstalled.addListener(syncScripts);
chrome.runtime.onStartup.addListener(syncScripts);
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'ytpro-sync') {
    syncScripts().then(() => sendResponse({ ok: true }), (e) => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
});
