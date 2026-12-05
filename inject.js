/* Toolkit for YouTrack — page-world helper (open source, MIT).
 * YouTrack's "Attach files" button creates a detached <input type="file"> and calls .click() on it.
 * When a voice message is pending, we answer that click with our file instead of opening the file dialog.
 * (Must run in the page's own JS world, so it is registered with "world": "MAIN".)
 */
(() => {
  if (window.__ytproMain) return;
  window.__ytproMain = true;

  let pending = null;
  let timer = null;
  const origClick = HTMLInputElement.prototype.click;

  const report = (ok, error) =>
    window.dispatchEvent(new CustomEvent('ytpro-attach-result', { detail: JSON.stringify({ ok, error }) }));

  HTMLInputElement.prototype.click = function () {
    if (pending && this.type === 'file') {
      const file = pending;
      pending = null;
      clearTimeout(timer);
      const dt = new DataTransfer();
      dt.items.add(file);
      this.files = dt.files;
      this.dispatchEvent(new Event('input', { bubbles: true }));
      this.dispatchEvent(new Event('change', { bubbles: true }));
      report(true);
      return;
    }
    return origClick.apply(this, arguments);
  };

  window.addEventListener('ytpro-attach', (e) => {
    try {
      const { b64, name, type } = JSON.parse(e.detail);
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      pending = new File([bytes], name, { type });
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (pending) { pending = null; report(false, 'timeout'); }
      }, 3000);
      const btn = document.querySelector('[data-ytpro-target="1"]');
      if (!btn) throw new Error('attach button not found');
      btn.removeAttribute('data-ytpro-target');
      btn.click();
    } catch (err) {
      pending = null;
      report(false, String(err && err.message || err));
    }
  });
})();
