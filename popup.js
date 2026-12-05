const $ = (id) => document.getElementById(id);
const DEFAULT_RE = /^https:\/\/([^/]+\.)?(youtrack\.cloud|myjetbrains\.com|etsn\.az)$/i;

async function getSites() {
  return (await chrome.storage.local.get('sites')).sites || [];
}

async function render() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let origin = null;
  try {
    const u = new URL(tab.url);
    if (u.protocol === 'http:' || u.protocol === 'https:') origin = u.origin.replace(/:\d+$/, '');
  } catch (_) {}

  const sites = await getSites();
  const status = $('status');
  const btn = $('enable');
  btn.hidden = true;
  status.classList.remove('on');

  if (!origin) {
    status.textContent = 'Not available on this page.';
  } else if (DEFAULT_RE.test(origin)) {
    status.textContent = 'Enabled on this site by default ✓';
    status.classList.add('on');
  } else if (sites.includes(origin)) {
    status.textContent = `${new URL(origin).host} is enabled ✓`;
    status.classList.add('on');
  } else {
    status.textContent = `${new URL(origin).host} is not added as a YouTrack site.`;
    btn.hidden = false;
    btn.onclick = async () => {
      btn.disabled = true;
      const granted = await chrome.permissions.request({ origins: [`${origin}/*`] });
      if (granted) {
        await chrome.storage.local.set({ sites: [...new Set([...sites, origin])] });
        await chrome.runtime.sendMessage({ type: 'ytpro-sync' });
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['inject.js'], world: 'MAIN' });
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
      }
      btn.disabled = false;
      render();
    };
  }

  const ul = $('sites');
  ul.textContent = '';
  $('listTitle').hidden = !sites.length;
  for (const s of sites) {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.textContent = new URL(s).host;
    const rm = document.createElement('button');
    rm.textContent = 'Remove';
    rm.onclick = async () => {
      await chrome.storage.local.set({ sites: (await getSites()).filter((x) => x !== s) });
      await chrome.permissions.remove({ origins: [`${s}/*`] });
      await chrome.runtime.sendMessage({ type: 'ytpro-sync' });
      render();
    };
    li.append(span, rm);
    ul.append(li);
  }
}

render();
