<div align="center">

# Toolkit for YouTrack

**A growing, open-source toolkit of small quality-of-life upgrades for YouTrack.**

Preview attachments without downloading them, leave voice comments — and more to come. A lightweight, open-source (MIT) Chrome extension (Manifest V3) for [YouTrack](https://www.jetbrains.com/youtrack/): no accounts, no servers, no tracking.

[**Install**](#installation) · [Report a bug](../../issues) · [Changelog](#changelog)

</div>

<!--
  Add screenshots here once you have them, e.g.:
  <p align="center"><img src="docs/preview.png" width="720" alt="Document preview inside YouTrack"></p>
-->

---

## Why

YouTrack is powerful, but daily work is full of small frictions. Reviewing an issue often means opening a spec in a `.docx` or `.pdf` — and every time you have to download the file, find it in your Downloads folder and open it in another app. And when a quick voice explanation would beat three paragraphs of typing, there is no way to record one.

Toolkit for YouTrack removes these frictions one by one, right inside the page and in YouTrack's own look and feel. Each feature is small, focused and works on its own; the toolkit grows over time (see the [roadmap](#roadmap)).

## Features

### 📄 Instant attachment preview
- A **Preview** button appears on attachment tiles, and attachment links open the preview directly.
- **Word documents (`.docx`)** are rendered as a readable page, including embedded images.
- **PDF files** render page by page with smooth lazy loading, a page counter and zoom (30 % – 400 %).
- **Audio files** (`mp3`, `m4a`, `wav`, `ogg`, `oga`, `opus`, `aac`, `webm`) play in a built-in player with **1× / 1.5× / 2×** speed.
- Press **Esc** to close. A **Download** button is always in the preview header.
- Need the original behaviour? **Ctrl / Cmd / Shift / Alt + click** skips the preview and does what YouTrack normally does.

### 🎙️ Voice messages in comments
- A **microphone button** is added to the comment toolbar, right before *Attach files*.
- Click it, talk, press **Stop**. Then **Play** it back, **Attach to comment**, **Download** it, or **Delete** it and start over.
- The recording is attached through YouTrack's **own attach flow**, so it behaves like any other attachment. You still press *Add comment* yourself — nothing is sent automatically.
- Recordings are compact (Opus in WebM, 64 kbps) and named `voice-<timestamp>.webm`. Colleagues with the extension can play them with one click, with seeking and speed control.

### 🏠 Works with self-hosted YouTrack
`*.youtrack.cloud` and `*.myjetbrains.com` work out of the box. For a self-hosted or custom-domain instance, open the extension popup on that site and click **Enable on this site**. Chrome will ask for permission for that one site only, and you can remove it any time from the same popup.

## Roadmap

More features are planned, and the list below will grow. Have an idea or a pet peeve with YouTrack? [Open an issue](../../issues) — good suggestions shape what comes next.

- [x] `.docx` / `.pdf` / audio attachment preview
- [x] Voice messages in comments
- [ ] _Your next idea here — add planned features as you decide on them_

## Installation

### From source
1. Download or clone this repository.
2. Open `chrome://extensions` and switch on **Developer mode**.
3. Click **Load unpacked** and select the project folder (the one containing `manifest.json`).

Requires **Chrome 111 or newer**. Other Chromium-based browsers (Edge, Brave, …) should work but are not officially tested.

## Usage

| I want to… | Do this |
| --- | --- |
| Read a Word / PDF attachment | Click the file (or its **Preview** button) |
| Open the file the normal way | Ctrl / Cmd / Shift / Alt + click |
| Close the preview | **Esc** or the ✕ button |
| Save the file | **Download** in the preview header |
| Leave a voice comment | Click the 🎙️ button in the comment toolbar → **Stop** → **Attach to comment** → **Add comment** |
| Use it on my own YouTrack domain | Extension icon → **Enable on this site** |

> **Microphone note:** browsers allow recording only on secure (HTTPS) pages, and the first time Chrome will ask you for microphone permission.

## Privacy

Short version: **your data never leaves your browser and your YouTrack.**

- Open source: every line is in this repository, so you can check these claims yourself.
- No analytics, telemetry, ads or remote code. No external servers of any kind.
- Attachments are fetched from *your* YouTrack with your existing session, then rendered locally inside an extension page.
- In `.docx` previews, external (remote) images are not loaded — only images embedded in the file are shown.
- Voice recordings stay in memory until you attach, download or delete them.
- The only thing stored is the list of extra sites you enabled, in Chrome's local extension storage.

### Why these permissions?

| Permission | Reason |
| --- | --- |
| `storage` | Remember the self-hosted sites you enabled. |
| `scripting` | Activate the extension on a self-hosted site right after you enable it. |
| `activeTab` | Let the popup see which site you are on. |
| `*.youtrack.cloud`, `*.myjetbrains.com` | Run on YouTrack Cloud / InCloud. |
| Optional: any `https://` / `http://` site | Requested **only** when you click *Enable on this site*, **only** for that site. |

## Development

Plain JavaScript — no bundler, no build step, no dependencies to install.

```
manifest.json    Extension manifest (MV3)
background.js    Service worker: registers content scripts for self-hosted sites
content.js       Preview buttons, modal, voice recorder UI
inject.js        Page-world helper that hands the recording to YouTrack's attach flow
popup.html/js    Toolbar popup: enable / remove sites
viewer.html/js   Viewer page (extension iframe) for .docx / .pdf / audio
viewer.css       Viewer styles
lib/             pdf.js (official legacy build) and mammoth.js, bundled unmodified
icons/           Extension icons
```

Edit a file, then press the reload icon on `chrome://extensions` and refresh your YouTrack tab.

To build a store package, zip the contents of the project folder (without `.git`, `.DS_Store` and `__MACOSX`).

## Changelog

- **1.3.0** — Renamed to *Toolkit for YouTrack*. PDF preview works on older Chrome versions again. Ordinary links that merely mention a file name are no longer intercepted. A voice message is no longer discarded when attaching cannot be confirmed, and goes to the editor whose mic you used. Fixed in-document links in `.docx`, a double microphone request and the popup status. `youtrack.etsn.az` is no longer enabled by default (use *Enable on this site*).
- **1.2.2** — Icon uses the real YouTrack logo shape with a small play badge.
- **1.2.1** — Fixed a duplicate mic button; new YouTrack-style icon.
- **1.2.0** — Clicking a `.docx` / `.pdf` / audio file (link or tile) opens the preview directly. Modifier-click keeps the default behaviour; Download moved into the preview header.
- **1.1.0** — English UI, native YouTrack look (Ring UI), preview button on attachment tiles, mic button in the comment toolbar, attaching via YouTrack's native flow.
- **1.0.0** — Initial release: `.docx` / `.pdf` preview, audio playback, voice message recorder.

## Contributing

Bug reports, feature ideas and pull requests are welcome. For bugs, please include your Chrome version, whether you use YouTrack Cloud or self-hosted, and the file type involved. Open an [issue](../../issues) first for larger changes.

## Third-party software

- [PDF.js](https://github.com/mozilla/pdf.js) — Apache License 2.0
- [mammoth.js](https://github.com/mwilliamson/mammoth.js) — BSD 2-Clause License
- Foxit and Liberation fonts bundled with PDF.js — see the license files in `lib/`

## License

[MIT](LICENSE) © Rustem Hesenov

---

<sub>Toolkit for YouTrack is an independent project and is **not affiliated with, endorsed by or sponsored by JetBrains**. YouTrack and JetBrains are trademarks of JetBrains s.r.o.</sub>
