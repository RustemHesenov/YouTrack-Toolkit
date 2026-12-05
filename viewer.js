// viewer.html — .docx / .doc / .pdf / audio göstərici. Faylı content script postMessage ilə ötürür.
const $ = (id) => document.getElementById(id);
const getURL = (p) => (globalThis.chrome?.runtime?.getURL ? chrome.runtime.getURL(p) : new URL(p, location.href).href);

const statusEl = $('status');
const content = $('content');
const toolbar = $('toolbar');

function showError(msg) {
  statusEl.hidden = false;
  statusEl.className = 'error';
  statusEl.textContent = msg;
}
function hideStatus() { statusEl.hidden = true; }

/* ------------------------------- DOCX ------------------------------- */
const BAD_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'FORM']);

function sanitize(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = (el) => {
    for (const child of [...el.children]) {
      if (BAD_TAGS.has(child.tagName)) { child.remove(); continue; }
      for (const attr of [...child.attributes]) {
        const n = attr.name.toLowerCase();
        if (n.startsWith('on')) child.removeAttribute(attr.name);
      }
      if (child.tagName === 'A') {
        const href = child.getAttribute('href') || '';
        if (/^(https?:|mailto:)/i.test(href)) { child.target = '_blank'; child.rel = 'noopener noreferrer'; }
        else if (!href.startsWith('#')) child.removeAttribute('href'); // '#…' stays inside the preview
      }
      if (child.tagName === 'IMG' && !/^data:image\//i.test(child.getAttribute('src') || '')) child.remove();
      else walk(child);
    }
  };
  walk(doc.body);
  return doc.body;
}

async function showDocx(buffer) {
  const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
  const page = document.createElement('article');
  page.className = 'docx-page';
  const body = sanitize(result.value);
  if (!body.textContent.trim() && !body.querySelector('img')) {
    page.textContent = '(The document is empty or could not be read.)';
  } else {
    page.append(...body.childNodes);
  }
  content.append(page);
  hideStatus();
}

/* -------------------------------- DOC ------------------------------- */
async function showDoc(buffer) {
  const head = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  if (head[0] === 0x50 && head[1] === 0x4B) return showDocx(buffer); // a .docx saved with a .doc name
  const { extractDocText } = await import('./doc.js');
  const text = extractDocText(buffer).trim();

  const page = document.createElement('article');
  page.className = 'docx-page';
  const note = document.createElement('p');
  note.className = 'doc-note';
  note.textContent = 'Text-only preview of an old .doc file: formatting and images are not shown.';
  const body = document.createElement('div');
  body.className = 'doc-text';
  body.textContent = text || '(The document is empty or could not be read.)';
  page.append(note, body);
  content.append(page);
  hideStatus();
}

/* ------------------------------- PDF -------------------------------- */
async function showPdf(buffer) {
  const pdfjs = await import('./lib/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = getURL('lib/pdf.worker.min.mjs');
  const pdf = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    cMapUrl: getURL('lib/cmaps/'),
    cMapPacked: true,
    standardFontDataUrl: getURL('lib/standard_fonts/'),
    wasmUrl: getURL('lib/wasm/'),
    iccUrl: getURL('lib/iccs/'),
    isEvalSupported: false
  }).promise;

  toolbar.hidden = false;
  toolbar.textContent = '';
  const mk = (t, title, fn) => { const b = document.createElement('button'); b.textContent = t; b.title = title; b.onclick = fn; toolbar.append(b); return b; };
  const info = document.createElement('span');
  const spacer = document.createElement('span'); spacer.className = 'spacer';
  const zoomLabel = document.createElement('span');
  toolbar.append(info, spacer);
  mk('−', 'Zoom out', () => setZoom(zoom / 1.2));
  toolbar.append(zoomLabel);
  mk('+', 'Zoom in', () => setZoom(zoom * 1.2));
  mk('Fit', 'Fit to width', () => setZoom(1));

  const holder = document.createElement('div');
  holder.id = 'pages';
  content.append(holder);
  hideStatus();

  let zoom = 1;
  let gen = 0;
  const wrappers = [];
  const first = await pdf.getPage(1);
  const firstVp = first.getViewport({ scale: 1 });
  const fitScale = () => Math.max(0.2, (content.clientWidth - 32) / firstVp.width);

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      render(e.target).catch((err) => {
        console.error('[Toolkit for YouTrack]', err);
        showError(`Could not display this PDF: ${err.message || err}`);
      });
    }
  }, { root: content, rootMargin: '800px 0px' });

  async function render(wrap) {
    const myGen = gen;
    if (wrap.dataset.gen === String(myGen)) return;
    wrap.dataset.gen = String(myGen);
    const num = Number(wrap.dataset.page);
    const page = await pdf.getPage(num);
    if (myGen !== gen) return;
    const vp = page.getViewport({ scale: fitScale() * zoom });
    const dpr = window.devicePixelRatio || 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width * dpr);
    canvas.height = Math.floor(vp.height * dpr);
    canvas.style.width = `${Math.floor(vp.width)}px`;
    canvas.style.height = `${Math.floor(vp.height)}px`;
    wrap.style.width = canvas.style.width;
    wrap.style.height = canvas.style.height;
    await page.render({
      canvasContext: canvas.getContext('2d'),
      viewport: vp,
      transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined
    }).promise;
    if (myGen !== gen) return;
    wrap.textContent = '';
    wrap.append(canvas);
  }

  function layout() {
    gen++;
    const s = fitScale() * zoom;
    for (const w of wrappers) {
      w.textContent = '';
      w.style.width = `${Math.floor(firstVp.width * s)}px`;
      w.style.height = `${Math.floor(firstVp.height * s)}px`;
      delete w.dataset.gen;
      io.unobserve(w);
      io.observe(w);
    }
    zoomLabel.textContent = `${Math.round(s * 100)}%`;
  }

  function setZoom(z) {
    zoom = Math.min(4, Math.max(0.3, z));
    layout();
  }

  for (let i = 1; i <= pdf.numPages; i++) {
    const w = document.createElement('div');
    w.className = 'pdf-page';
    w.dataset.page = String(i);
    wrappers.push(w);
    holder.append(w);
  }
  layout();

  const updateInfo = () => {
    const mid = content.scrollTop + content.clientHeight / 3;
    let cur = 1;
    for (const w of wrappers) { if (w.offsetTop <= mid) cur = Number(w.dataset.page); else break; }
    info.textContent = `Page ${cur} / ${pdf.numPages}`;
  };
  content.addEventListener('scroll', updateInfo, { passive: true });
  updateInfo();

  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 150); });
}

/* ------------------------------- AUDIO ------------------------------ */
const MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', aac: 'audio/aac', webm: 'audio/webm' };

function showAudio(buffer, name) {
  const ext = name.split('.').pop().toLowerCase();
  const blob = new Blob([buffer], { type: MIME[ext] || 'audio/webm' });
  const url = URL.createObjectURL(blob);

  const box = document.createElement('div');
  box.className = 'audio-box';
  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.textContent = `${name} · ${(blob.size / 1024).toFixed(0)} KB`;
  const audio = document.createElement('audio');
  audio.controls = true;
  audio.preload = 'auto';
  audio.src = url;

  // MediaRecorder ilə yazılmış webm-də müddət metadata-sı olmur (duration = Infinity) → seek işləmir.
  // Sonuna "tullanmaq" brauzeri real müddəti hesablamağa məcbur edir.
  audio.addEventListener('loadedmetadata', () => {
    if (audio.duration === Infinity) {
      const fix = () => {
        if (audio.duration !== Infinity) {
          audio.removeEventListener('durationchange', fix);
          audio.currentTime = 0;
          audio.play().catch(() => {});
        }
      };
      audio.addEventListener('durationchange', fix);
      audio.currentTime = 1e101;
    } else {
      audio.play().catch(() => {});
    }
  }, { once: true });

  const speeds = document.createElement('div');
  speeds.className = 'speeds';
  for (const r of [1, 1.5, 2]) {
    const b = document.createElement('button');
    b.textContent = `${r}×`;
    if (r === 1) b.className = 'on';
    b.onclick = () => {
      audio.playbackRate = r;
      for (const x of speeds.children) x.classList.remove('on');
      b.classList.add('on');
    };
    speeds.append(b);
  }
  audio.addEventListener('error', () => showError('This audio format cannot be played in the browser. Use Download.'));

  box.append(meta, audio, speeds);
  content.append(box);
  hideStatus();
}

/* ------------------------------ mesajlaşma -------------------------- */
// viewer.html is web-accessible, so any website can frame it: accept messages only from YouTrack.
const DEFAULT_ORIGIN_RE = /^https:\/\/([^/]+\.)?(youtrack\.cloud|myjetbrains\.com)(:\d+)?$/i;

async function isTrustedOrigin(origin) {
  if (origin === location.origin || DEFAULT_ORIGIN_RE.test(origin)) return true;
  const stored = await globalThis.chrome?.storage?.local.get('sites');
  return !!stored?.sites?.includes(origin.replace(/:\d+$/, ''));
}

window.addEventListener('message', async (e) => {
  if (e.source !== window.parent) return;
  const d = e.data;
  if (!d || !(await isTrustedOrigin(e.origin))) return;
  if (d.type === 'ytpro-error') return showError(d.message || 'Something went wrong.');
  if (d.type !== 'ytpro-open') return;

  content.textContent = '';
  toolbar.hidden = true;
  statusEl.hidden = false;
  statusEl.className = '';
  statusEl.textContent = 'Opening…';
  try {
    if (d.kind === 'docx') await showDocx(d.buffer);
    else if (d.kind === 'doc') await showDoc(d.buffer);
    else if (d.kind === 'pdf') await showPdf(d.buffer);
    else if (d.kind === 'audio') showAudio(d.buffer, d.name);
    else showError('Unsupported file type.');
  } catch (err) {
    console.error('[Toolkit for YouTrack]', err);
    showError(`Could not open file: ${err.message || err}`);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.parent.postMessage({ type: 'ytpro-close' }, '*');
});

window.parent.postMessage({ type: 'ytpro-ready' }, '*');
