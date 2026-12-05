/* Toolkit for YouTrack — content script (open source, MIT)
 * 1) Adds a native-looking "Preview" button next to .docx / .doc / .pdf / audio attachments
 * 2) Adds a microphone button to the comment toolbar to record a voice message and attach it as a file
 */
(() => {
  if (window.__ytproLoaded) return;
  window.__ytproLoaded = true;

  const VIEWER_URL = chrome.runtime.getURL('viewer.html');
  const VIEWER_ORIGIN = new URL(VIEWER_URL).origin;

  /* ---------------------------------------------------------------- *
   *  File types
   * ---------------------------------------------------------------- */
  const AUDIO_EXT = ['mp3', 'm4a', 'wav', 'ogg', 'oga', 'opus', 'aac', 'webm'];
  const EXT_RE = new RegExp(`^\\s*(.+?\\.(docx|doc|pdf|${AUDIO_EXT.join('|')}))(?:\\s|$|\\?|&)`, 'i');
  const VOICE_PREFIX = 'voice-';

  function kindOf(name) {
    const ext = name.split('.').pop().toLowerCase();
    if (ext === 'docx') return 'docx';
    if (ext === 'doc') return 'doc';
    if (ext === 'pdf') return 'pdf';
    if (ext === 'webm') return name.toLowerCase().startsWith(VOICE_PREFIX) ? 'audio' : null; // other .webm may be video
    return AUDIO_EXT.includes(ext) ? 'audio' : null;
  }

  // YouTrack serves uploaded files from these paths. Matching on the link text alone would
  // hijack ordinary links, e.g. an issue titled "Cannot open report.pdf".
  const FILE_PATH_RE = /\/(api\/files|_persistent)\//;

  function linkInfo(a) {
    const raw = a.getAttribute('href');
    if (!raw || raw.startsWith('#') || /^(javascript|mailto|tel):/i.test(raw)) return null;
    let url;
    try { url = new URL(a.href); } catch (_) { return null; }
    if (url.origin !== location.origin) return null;
    if (!a.hasAttribute('download') && !FILE_PATH_RE.test(url.pathname)) return null;

    let pathName = '';
    try { pathName = decodeURIComponent(url.pathname.split('/').pop() || ''); } catch (_) {}
    const candidates = [
      a.getAttribute('download'), a.getAttribute('title'), a.getAttribute('aria-label'),
      a.textContent, pathName, url.searchParams.get('name')
    ];
    for (const c of candidates) {
      if (!c) continue;
      const m = EXT_RE.exec(c);
      if (m) {
        const name = m[1].trim();
        const kind = kindOf(name);
        if (kind) return { url: url.href, name, kind };
      }
    }
    return null;
  }

  /* ---------------------------------------------------------------- *
   *  Icons
   * ---------------------------------------------------------------- */
  const SVG = (inner) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const ICON = {
    eye: SVG('<path d="M1 8s2.5-4.5 7-4.5S15 8 15 8s-2.5 4.5-7 4.5S1 8 1 8z"/><circle cx="8" cy="8" r="1.8"/>'),
    play: SVG('<path d="M5 3.2v9.6L12.6 8z" fill="currentColor"/>'),
    mic: SVG('<rect x="5.5" y="1.5" width="5" height="8" rx="2.5"/><path d="M3 7.5a5 5 0 0 0 10 0M8 12.5v2"/>')
  };

  /* ---------------------------------------------------------------- *
   *  Page styles (use YouTrack's own Ring UI variables)
   * ---------------------------------------------------------------- */
  const pageStyle = document.createElement('style');
  pageStyle.textContent = `
    .ytpro-icon-btn{display:inline-flex;vertical-align:middle;align-items:center;justify-content:center;width:20px;height:20px;
      margin:0 2px 0 4px;padding:0;border:0;border-radius:var(--ring-border-radius,4px);background:transparent;
      color:var(--ring-link-color,#315fbd);cursor:pointer}
    .ytpro-icon-btn:hover{background:var(--ring-hover-background-color,#edf3ff)}
    .ytpro-rec-on{color:var(--ring-icon-error-color,#cc3645)!important}
  `;
  document.documentElement.appendChild(pageStyle);

  /* ---------------------------------------------------------------- *
   *  Shadow DOM host (preview modal, toast, recorder panel)
   * ---------------------------------------------------------------- */
  const host = document.createElement('div');
  host.id = 'ytpro-host';
  host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;top:0;left:0;width:0;height:0';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      *{box-sizing:border-box}
      :host,div{font-family:var(--ring-font-family,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif);color:var(--ring-text-color,#27282e)}
      .overlay{position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center}
      .panel{width:min(980px,94vw);height:90vh;background:var(--ring-content-background-color,#fff);border-radius:6px;display:flex;
        flex-direction:column;overflow:hidden;box-shadow:0 4px 16px var(--ring-popup-shadow-color,rgba(0,28,54,.1)),0 0 0 1px var(--ring-borders-color,#d3d5db);font-size:14px}
      .panel.audio{height:auto;width:min(520px,94vw)}
      .head{display:flex;align-items:center;gap:8px;padding:0 12px 0 16px;height:44px;flex:none;
        background:var(--ring-content-background-color,#fff);border-bottom:1px solid var(--ring-line-color,#dfe1e5)}
      .head .title{flex:1;min-width:0;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .btn{display:inline-flex;align-items:center;height:24px;padding:0 12px;border:0;border-radius:var(--ring-border-radius,4px);
        font:inherit;font-size:12px;line-height:24px;cursor:pointer;text-decoration:none;white-space:nowrap;
        background:var(--ring-content-background-color,#fff);color:var(--ring-text-color,#27282e);
        box-shadow:inset 0 0 0 1px var(--ring-borders-color,#d3d5db)}
      .btn:hover{box-shadow:inset 0 0 0 1px var(--ring-main-color,#3369d6);color:var(--ring-main-color,#3369d6)}
      .btn.primary{background:var(--ring-main-color,#3369d6);color:#fff;box-shadow:none}
      .btn.primary:hover{background:var(--ring-main-hover-color,#315fbd);color:#fff}
      .btn.icon{width:24px;padding:0;justify-content:center}
      iframe{flex:1;border:0;width:100%;min-height:0;background:#fff;color-scheme:normal}
      .panel.audio iframe{height:170px;flex:none}

      .rec{position:fixed;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:6px;font-size:12px;
        background:var(--ring-content-background-color,#fff);box-shadow:0 4px 16px var(--ring-popup-shadow-color,rgba(0,28,54,.1)),0 0 0 1px var(--ring-borders-color,#d3d5db)}
      .rec .dot{width:8px;height:8px;border-radius:50%;background:var(--ring-icon-error-color,#cc3645);animation:p 1s infinite}
      .rec .time{font-variant-numeric:tabular-nums;min-width:36px;font-size:13px}
      .rec .label{color:var(--ring-secondary-color,#6c707e)}
      @keyframes p{50%{opacity:.25}}
      .fab{width:36px;height:36px;padding:0;border-radius:50%;justify-content:center}
      .hidden{display:none!important}
      .toast{position:fixed;right:20px;bottom:20px;max-width:360px;padding:10px 16px;border-radius:6px;font-size:13px;line-height:1.4;
        background:var(--ring-text-color,#27282e);color:#fff!important;box-shadow:0 4px 16px var(--ring-popup-shadow-color,rgba(0,28,54,.2))}
      .toast.err{background:var(--ring-icon-error-color,#cc3645)}
    </style>
    <div id="modal" class="overlay hidden"></div>
    <div id="toast" class="toast hidden"></div>
    <div id="rec" class="rec hidden"></div>
  `;
  document.documentElement.appendChild(host);
  const $ = (id) => root.getElementById(id);

  /* ---------------------------------------------------------------- *
   *  Toast
   * ---------------------------------------------------------------- */
  let toastTimer;
  function toast(text, isErr = false, ms = 5000) {
    const t = $('toast');
    t.textContent = text;
    t.className = 'toast' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
  }

  /* ---------------------------------------------------------------- *
   *  Preview modal
   * ---------------------------------------------------------------- */
  let closeModal = () => {};

  function mkBtn(label, cls, onClick, title) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn' + (cls ? ' ' + cls : '');
    b.textContent = label;
    if (title) b.title = title;
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }

  function openModal({ title, kind, downloadUrl, downloadName, getPayload }) {
    closeModal();
    const modal = $('modal');
    modal.textContent = '';

    const panel = document.createElement('div');
    panel.className = 'panel' + (kind === 'audio' ? ' audio' : '');
    const head = document.createElement('div');
    head.className = 'head';
    const t = document.createElement('div');
    t.className = 'title';
    t.textContent = title;
    head.append(t);
    if (downloadUrl) {
      const dl = document.createElement('a');
      dl.className = 'btn';
      dl.textContent = 'Download';
      dl.href = downloadUrl;
      dl.download = downloadName || title;
      head.append(dl);
    }
    const x = mkBtn('✕', 'icon', null, 'Close (Esc)');
    head.append(x);

    const iframe = document.createElement('iframe');
    iframe.src = VIEWER_URL;
    iframe.setAttribute('allow', 'autoplay');
    panel.append(head, iframe);
    modal.append(panel);
    modal.classList.remove('hidden');

    let readyResolve;
    const ready = new Promise((r) => (readyResolve = r));

    const onMsg = (e) => {
      if (e.source !== iframe.contentWindow) return;
      if (e.data?.type === 'ytpro-ready') readyResolve();
      if (e.data?.type === 'ytpro-close') closeModal();
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeModal(); } };
    window.addEventListener('message', onMsg);
    document.addEventListener('keydown', onKey, true);
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    x.onclick = () => closeModal();

    closeModal = () => {
      window.removeEventListener('message', onMsg);
      document.removeEventListener('keydown', onKey, true);
      modal.classList.add('hidden');
      modal.textContent = '';
      closeModal = () => {};
    };

    (async () => {
      try {
        const [payload] = await Promise.all([getPayload(), ready]);
        if (!iframe.isConnected) return;
        iframe.contentWindow.postMessage(
          { type: 'ytpro-open', kind, name: title, ...payload },
          VIEWER_ORIGIN,
          payload.buffer ? [payload.buffer] : []
        );
      } catch (err) {
        await ready;
        if (iframe.isConnected) {
          iframe.contentWindow.postMessage({ type: 'ytpro-error', message: String(err.message || err) }, VIEWER_ORIGIN);
        }
      }
    })();
  }

  function previewRemote(info) {
    openModal({
      title: info.name,
      kind: info.kind,
      downloadUrl: info.url,
      downloadName: info.name,
      getPayload: async () => {
        const res = await fetch(info.url, { credentials: 'include' });
        if (!res.ok) throw new Error(`Failed to load file (HTTP ${res.status})`);
        return { buffer: await res.arrayBuffer() };
      }
    });
  }

  /* ---------------------------------------------------------------- *
   *  Attachment scanning → "Preview" buttons
   * ---------------------------------------------------------------- */
  const label = (kind) => (kind === 'audio' ? 'Play' : 'Preview');
  const icon = (kind) => (kind === 'audio' ? ICON.play : ICON.eye);

  // Attachment tiles: <div data-test="attachment-item" data-file-name data-download-url>
  function scanTiles() {
    for (const tile of document.querySelectorAll('[data-test="attachment-item"][data-file-name]')) {
      if (tile.querySelector('.ytpro-tile-btn')) continue;
      const name = tile.getAttribute('data-file-name') || '';
      const url = tile.getAttribute('data-download-url') || '';
      const kind = kindOf(name);
      if (!kind || !url) continue;
      const dlBtn = tile.querySelector('[data-test="download-attachment-button"]');
      if (!dlBtn) continue;
      const dlWrap = dlBtn.closest('[data-test="ring-tooltip"]') || dlBtn;

      // Reuse YouTrack's own icon-button classes so it looks native
      const b = document.createElement('button');
      b.type = 'button';
      b.className = dlBtn.className + ' ytpro-tile-btn';
      b.title = label(kind);
      b.setAttribute('aria-label', label(kind));
      const iconSpan = document.createElement('span');
      const srcIcon = dlBtn.querySelector('[data-test="ring-icon"]');
      if (srcIcon) iconSpan.className = srcIcon.className;
      iconSpan.innerHTML = icon(kind);
      b.append(iconSpan);
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        previewRemote({ url: new URL(url, location.href).href, name, kind });
      });
      const wrap = document.createElement('span');
      wrap.append(b);
      dlWrap.insertAdjacentElement('beforebegin', wrap);
    }
  }

  // Inline links in comment/description text
  function scanLinks() {
    for (const a of document.querySelectorAll('a[href]')) {
      if (host.contains(a)) continue;
      const next = a.nextElementSibling;
      if (next && next.classList.contains('ytpro-icon-btn')) continue;
      const info = linkInfo(a);
      if (!info) continue;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ytpro-icon-btn';
      b.title = `${label(info.kind)}: ${info.name}`;
      b.innerHTML = icon(info.kind);
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        previewRemote(info);
      });
      a.insertAdjacentElement('afterend', b);
    }
  }

  // Plain click on a previewable file opens the preview (download is one click away in the modal).
  // Ctrl/Cmd/Shift/Alt+click keeps YouTrack's default behaviour.
  const TILE_ACTIONS = '[data-test="view-text-button"],[data-test="edit-button"],[data-test="download-attachment-button"],[data-test="attachment-menu"],.ytpro-tile-btn,.ytpro-icon-btn';
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const target = e.target;
    if (!(target instanceof Element) || host.contains(target) || target.closest(TILE_ACTIONS)) return;
    if (target.closest('[contenteditable="true"],textarea')) return; // editing text

    let info = null;
    const tile = target.closest('[data-test="attachment-item"][data-file-name]');
    if (tile) {
      const name = tile.getAttribute('data-file-name') || '';
      const url = tile.getAttribute('data-download-url') || '';
      const kind = kindOf(name);
      if (kind && url) info = { url: new URL(url, location.href).href, name, kind };
    } else {
      const a = target.closest('a[href]');
      if (a) info = linkInfo(a);
    }
    if (!info) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    previewRemote(info);
  }, true);

  /* ---------------------------------------------------------------- *
   *  Voice recorder
   * ---------------------------------------------------------------- */
  const EDITABLE_SEL =
    'textarea,[contenteditable=""]:not([data-test="ring-query-assist-input"]),[contenteditable="true"]:not([data-test="ring-query-assist-input"]),[role="textbox"]';
  let lastEditable = null;
  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (t instanceof Element && !host.contains(t) && t.matches(EDITABLE_SEL)) lastEditable = t;
  }, true);

  const isVisible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  function findEditor() {
    if (lastEditable && lastEditable.isConnected && isVisible(lastEditable)) return lastEditable;
    const all = [...document.querySelectorAll(EDITABLE_SEL)].filter((el) => !host.contains(el) && isVisible(el));
    return all[all.length - 1] || null;
  }

  // YouTrack's "Attach files..." button that belongs to the given editor
  function findAttachButton(editor) {
    let node = editor;
    for (let i = 0; i < 12 && node && node !== document.body; i++, node = node.parentElement) {
      const b = node.querySelector('[data-test="attach-file"]');
      if (b) return b;
    }
    return null;
  }

  // Returns true only if something on the page handled the drop (called preventDefault)
  function attachViaDrop(target, file) {
    const dt = new DataTransfer();
    dt.items.add(file);
    let handled = false;
    for (const type of ['dragenter', 'dragover', 'drop']) {
      const ev = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt });
      const notCancelled = target.dispatchEvent(ev);
      if (type === 'drop') handled = !notCancelled;
    }
    return handled;
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(file);
    });
  }

  // The editor whose mic button was used, as long as it is still on the page
  function micEditor() {
    if (!activeMic || !activeMic.isConnected) return null;
    const attach = findAttachButton(activeMic);
    if (!attach) return null;
    return [...editorContainer(attach).querySelectorAll(EDITABLE_SEL)].find(isVisible) || null;
  }

  async function attachToComment(file) {
    const editor = micEditor() || findEditor();
    if (!editor) {
      toast('Comment field not found. Click into the "Write a comment" field first.', true);
      return false;
    }
    const btn = (activeMic && activeMic.isConnected && findAttachButton(activeMic)) || findAttachButton(editor);
    if (btn) {
      // Preferred: drive YouTrack's own "Attach files" flow via the page-world helper (inject.js)
      const b64 = await fileToBase64(file);
      const result = await new Promise((resolve) => {
        const onRes = (e) => {
          window.removeEventListener('ytpro-attach-result', onRes);
          clearTimeout(to);
          try { resolve(JSON.parse(e.detail)); } catch (_) { resolve({ ok: false }); }
        };
        const to = setTimeout(() => { window.removeEventListener('ytpro-attach-result', onRes); resolve({ ok: false, error: 'timeout' }); }, 3500);
        window.addEventListener('ytpro-attach-result', onRes);
        btn.setAttribute('data-ytpro-target', '1');
        window.dispatchEvent(new CustomEvent('ytpro-attach', { detail: JSON.stringify({ b64, name: file.name, type: file.type }) }));
      });
      if (result.ok) {
        toast('Voice message attached. Click "Add comment" to send it.');
        return true;
      }
      btn.removeAttribute('data-ytpro-target');
    }
    // Fallback. A handled drop is still no proof of an upload, so the recording is always kept.
    if (attachViaDrop(editor, file)) {
      toast('Check that the voice message appeared in the comment. The recording is kept until you delete it.', false, 8000);
    } else {
      toast('Could not attach the voice message. Use "Download" and attach the file manually.', true, 8000);
    }
    return false;
  }

  // --- recorder state ---
  const rec = $('rec');
  let state = 'idle'; // idle | recording | recorded
  let mediaRecorder = null;
  let stream = null;
  let chunks = [];
  let startedAt = 0;
  let tick = null;
  let recorded = null; // { file, seconds }
  let micAnchor = null; // toolbar mic button, if any
  let activeMic = null; // mic button the current recording belongs to
  let starting = false; // waiting for the microphone
  const currentMic = () => (activeMic && activeMic.isConnected ? activeMic : micAnchor);

  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (s) => `${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}`;
  const stamp = () => {
    const d = new Date();
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  };

  function renderRec() {
    rec.textContent = '';
    if (state === 'idle') {
      if (!micAnchor) { // fallback floating button
        const b = mkBtn('', 'primary fab', startRecording, 'Record a voice message (Toolkit for YouTrack)');
        b.innerHTML = ICON.mic;
        rec.append(b);
      }
    } else if (state === 'recording') {
      const dot = document.createElement('span');
      dot.className = 'dot';
      const time = document.createElement('span');
      time.className = 'time';
      time.id = 'time';
      time.textContent = fmt((Date.now() - startedAt) / 1000);
      rec.append(dot, time, mkBtn('Stop', 'primary', stopRecording), mkBtn('Cancel', '', cancelRecording));
    } else if (state === 'recorded') {
      const lab = document.createElement('span');
      lab.className = 'label';
      lab.textContent = `Voice message · ${fmt(recorded.seconds)}`;
      rec.append(
        lab,
        mkBtn('Play', '', previewRecording),
        mkBtn('Attach to comment', 'primary', async (e) => {
          e.currentTarget.disabled = true;
          if (await attachToComment(recorded.file)) resetRecorder();
          else renderRec();
        }),
        mkBtn('Download', '', () => downloadFile(recorded.file)),
        mkBtn('Delete', '', resetRecorder)
      );
    }
    for (const m of document.querySelectorAll('.ytpro-mic-wrap button')) {
      m.classList.toggle('ytpro-rec-on', state === 'recording' && m === currentMic());
    }
    positionRec();
    updateRecorderVisibility();
  }

  function positionRec() {
    const mic = currentMic();
    if (mic && mic.isConnected) {
      const r = mic.getBoundingClientRect();
      rec.style.right = 'auto';
      rec.style.bottom = 'auto';
      const h = rec.offsetHeight || 40;
      rec.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - (rec.offsetWidth || 320) - 8))}px`;
      rec.style.top = `${Math.max(8, r.top - h - 8)}px`;
    } else {
      rec.style.left = 'auto';
      rec.style.top = 'auto';
      rec.style.right = '20px';
      rec.style.bottom = '20px';
    }
  }
  window.addEventListener('scroll', () => state !== 'idle' && positionRec(), true);
  window.addEventListener('resize', positionRec);

  async function startRecording() {
    if (state !== 'idle' || starting) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      toast('The microphone only works on HTTPS pages.', true);
      return;
    }
    starting = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
      toast(
        denied
          ? 'Microphone access was denied. Allow it via the lock icon in the address bar and try again.'
          : `Could not open the microphone: ${err.message || err.name}`,
        true,
        8000
      );
      return;
    } finally {
      starting = false;
    }
    const mime = ['audio/webm;codecs=opus', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
    chunks = [];
    mediaRecorder = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 64000 } : undefined);
    mediaRecorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mediaRecorder.start(1000);
    startedAt = Date.now();
    state = 'recording';
    renderRec();
    tick = setInterval(() => {
      const t = root.getElementById('time');
      if (t) t.textContent = fmt((Date.now() - startedAt) / 1000);
    }, 250);
  }

  function releaseStream() {
    clearInterval(tick);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  function stopRecording() {
    if (!mediaRecorder) return;
    const seconds = (Date.now() - startedAt) / 1000;
    mediaRecorder.onstop = () => {
      releaseStream();
      const blob = new Blob(chunks, { type: 'audio/webm' });
      const file = new File([blob], `${VOICE_PREFIX}${stamp()}.webm`, { type: 'audio/webm' });
      recorded = { file, seconds };
      state = 'recorded';
      renderRec();
    };
    mediaRecorder.stop();
  }

  function cancelRecording() {
    if (mediaRecorder) mediaRecorder.onstop = null;
    try { mediaRecorder && mediaRecorder.stop(); } catch (_) {}
    releaseStream();
    resetRecorder();
  }

  function resetRecorder() {
    recorded = null;
    mediaRecorder = null;
    activeMic = null;
    chunks = [];
    state = 'idle';
    renderRec();
  }

  function previewRecording() {
    const file = recorded.file;
    openModal({ title: file.name, kind: 'audio', getPayload: async () => ({ buffer: await file.arrayBuffer() }) });
  }

  function downloadFile(file) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  // Microphone button inside the comment editor toolbar, right before "Attach files..."
  // Nearest ancestor that holds both an "Attach files" button and an editable field = one comment editor
  function editorContainer(attach) {
    let node = attach.parentElement;
    for (let i = 0; i < 14 && node && node !== document.body; i++, node = node.parentElement) {
      if (node.querySelector('[data-test="wysiwyg-editor-content"],textarea,[contenteditable="true"]')) return node;
    }
    return attach.parentElement;
  }

  function scanToolbars() {
    micAnchor = null;
    // One mic per editor, only next to a visible "Attach files" button
    const chosen = new Map();
    for (const attach of document.querySelectorAll('[data-test="attach-file"]')) {
      if (!isVisible(attach)) continue;
      const c = editorContainer(attach);
      if (!chosen.has(c)) chosen.set(c, attach);
    }
    const keep = new Set();
    for (const [container, attach] of chosen) {
      // Insert next to the whole toolbar item: YouTrack wraps the button in a tooltip <span>
      const parent = attach.parentElement;
      const wrap = attach.closest('[data-test="ring-tooltip"]') || (parent.children.length === 1 ? parent : attach);
      const existing = container.querySelector('.ytpro-mic-wrap');
      if (existing) {
        keep.add(existing);
        micAnchor = micAnchor || existing.querySelector('button');
        continue;
      }
      const w = document.createElement(wrap === attach ? 'span' : wrap.tagName.toLowerCase()); // never nest buttons
      w.className = (wrap === attach ? '' : `${wrap.className || ''} `) + 'ytpro-mic-wrap';
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      b.className = attach.className;
      b.title = 'Record a voice message';
      b.setAttribute('aria-label', 'Record a voice message');
      const srcIcon = attach.querySelector('[data-test="ring-icon"]');
      const iconSpan = document.createElement('span');
      if (srcIcon) iconSpan.className = srcIcon.className;
      iconSpan.innerHTML = ICON.mic;
      b.append(iconSpan);
      b.addEventListener('mousedown', (e) => e.preventDefault()); // keep editor focus
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (state === 'recording') return stopRecording();
        if (starting) return;
        activeMic = b;
        if (state === 'idle') startRecording();
        else positionRec(); // a finished recording moves to this editor
      });
      w.append(b);
      wrap.insertAdjacentElement('beforebegin', w);
      keep.add(w);
      micAnchor = micAnchor || b;
    }
    // Remove duplicates / strays: only the chosen mic of each editor stays
    for (const m of document.querySelectorAll('.ytpro-mic-wrap')) if (!keep.has(m)) m.remove();
    if (micAnchor && !micAnchor.isConnected) micAnchor = null;
  }

  function updateRecorderVisibility() {
    // Floating fallback button only on pages that have no YouTrack-style comment editor at all
    const hasNativeEditor = !!document.querySelector('[data-test="wysiwyg-editor"],[data-test="attach-file"]');
    const inIssue = /\/issue\/|[?&]issue=|\/tickets\//i.test(location.pathname + location.search);
    const show = state !== 'idle' || (!micAnchor && inIssue && !hasNativeEditor);
    rec.classList.toggle('hidden', !show);
    if (show) positionRec();
  }

  /* ---------------------------------------------------------------- *
   *  Observe the (single-page) app
   * ---------------------------------------------------------------- */
  function scan() {
    scanTiles();
    scanLinks();
    const hadMic = micAnchor;
    scanToolbars();
    if (hadMic !== micAnchor && state === 'idle') renderRec();
    updateRecorderVisibility();
  }

  let scanTimer = null;
  const scheduleScan = () => {
    if (scanTimer) return;
    scanTimer = setTimeout(() => { scanTimer = null; scan(); }, 250);
  };
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.target && host.contains(m.target)) continue;
      scheduleScan();
      return;
    }
  }).observe(document.body, { childList: true, subtree: true });

  renderRec();
  scan();
  setInterval(scan, 2000); // safety net for SPA navigation
})();
