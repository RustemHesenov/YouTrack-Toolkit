<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="Toolkit for YouTrack logo">

# Toolkit for YouTrack

**Preview attachments and leave voice comments right inside YouTrack.**

An open-source (MIT) Chrome extension (Manifest V3) for [YouTrack](https://www.jetbrains.com/youtrack/). No accounts, no servers, no tracking.

[**Chrome Web Store**]() · [Screenshots](#screenshots) · [Installation](#installation) · [Report a bug](../../issues) · [Changelog](#changelog)

</div>

---

## Screenshots

Click an image to see it full size.

### Attachment preview

<table>
<tr>
<td width="50%" align="center" valign="top">
<a href="docs/screenshots/01-attachment-preview-button.png"><img src="docs/screenshots/01-attachment-preview-button.png" alt="Preview button next to an attachment link" width="100%"></a><br>
<sub>Preview button next to an attachment link</sub>
</td>
<td width="50%" align="center" valign="top">
<a href="docs/screenshots/02-attachment-pdf-preview.png"><img src="docs/screenshots/02-attachment-pdf-preview.png" alt="PDF preview with page counter and zoom" width="100%"></a><br>
<sub>PDF preview with page counter and zoom</sub>
</td>
</tr>
</table>

### Voice messages

<table>
<tr>
<td width="50%" align="center" valign="top">
<a href="docs/screenshots/03-voice-mic-button.png"><img src="docs/screenshots/03-voice-mic-button.png" alt="1. Click the microphone in the comment toolbar" width="100%"></a><br>
<sub>1. Click the microphone in the comment toolbar</sub>
</td>
<td width="50%" align="center" valign="top">
<a href="docs/screenshots/04-voice-recording.png"><img src="docs/screenshots/04-voice-recording.png" alt="2. Record, then press Stop" width="100%"></a><br>
<sub>2. Record, then press Stop</sub>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<a href="docs/screenshots/05-voice-attach.png"><img src="docs/screenshots/05-voice-attach.png" alt="3. Play it back and attach it to the comment" width="100%"></a><br>
<sub>3. Play it back and attach it to the comment</sub>
</td>
<td width="50%" align="center" valign="top">
<a href="docs/screenshots/06-voice-comment.png"><img src="docs/screenshots/06-voice-comment.png" alt="4. Play the posted voice message" width="100%"></a><br>
<sub>4. Play the posted voice message</sub>
</td>
</tr>
<tr>
<td colspan="2" align="center">
<a href="docs/screenshots/07-voice-player.png"><img src="docs/screenshots/07-voice-player.png" alt="5. Listen at 1×, 1.5× or 2× speed" width="50%"></a><br>
<sub>5. Listen at 1×, 1.5× or 2× speed</sub>
</td>
</tr>
</table>

## Features

### Attachment preview
- A **Preview** button appears on attachment tiles and next to attachment links; clicking the file opens the preview too.
- **Word documents (`.docx`)** are shown as a readable page, including embedded images.
- **Old Word documents (`.doc`)** are shown as text only, without formatting or images.
- **PDF files** are rendered page by page, with a page counter and zoom (30 % – 400 %).
- **Audio files** (`mp3`, `m4a`, `wav`, `ogg`, `oga`, `opus`, `aac`, and the extension's own `voice-*.webm` recordings) play with **1× / 1.5× / 2×** speed.
- **Ctrl / Cmd / Shift / Alt + click** skips the preview and does what YouTrack normally does.

### Voice messages in comments
- A **microphone button** is added to the comment toolbar, next to *Attach files*.
- Press **Stop** to finish, then **Play**, **Attach to comment**, **Download** or **Delete** the recording.
- The recording is attached through YouTrack's own attach flow. Nothing is sent until you press *Add comment*.
- If attaching cannot be confirmed, the recording is kept so you can download it.
- Recordings are Opus in WebM at 64 kbps, named `voice-<timestamp>.webm`.

### Self-hosted YouTrack
`*.youtrack.cloud` and `*.myjetbrains.com` work out of the box. On any other YouTrack address, open the extension popup and click **Enable on this site**. Chrome asks for permission for that site only, and you can remove it from the same popup.

## Installation

1. Download or clone this repository.
2. Open `chrome://extensions` and switch on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.

Requires **Chrome 111 or newer**.

## Usage

| I want to… | Do this |
| --- | --- |
| Read a Word or PDF attachment | Click the file or its **Preview** button |
| Open the file the normal way | Ctrl / Cmd / Shift / Alt + click |
| Close the preview | **Esc** or the ✕ button |
| Save an attachment | **Download** in the preview header |
| Leave a voice comment | Microphone button → **Stop** → **Attach to comment** → **Add comment** |
| Use it on my own YouTrack domain | Extension icon → **Enable on this site** |

Recording works only on HTTPS pages, and Chrome asks for microphone permission the first time.

## Privacy

**Your data stays between your browser and your YouTrack.** Full text: [Privacy Policy](PRIVACY.md).

- No analytics, telemetry, ads, remote code or external servers.
- Attachments are fetched from your YouTrack with your existing session and rendered locally inside an extension page.
- `.docx` previews show only images embedded in the file; remote images are not loaded.
- A voice recording is held in memory only, until you attach or delete it or leave the page.
- The only stored data is the list of extra sites you enabled, in Chrome's local extension storage.

### Permissions

| Permission | Reason |
| --- | --- |
| `storage` | Remember the sites you enabled |
| `scripting` | Activate the extension on a site right after you enable it |
| `activeTab` | Let the popup see which site you are on |
| `*.youtrack.cloud`, `*.myjetbrains.com` | Run on YouTrack Cloud |
| Optional `https://` and `http://` sites | Requested only when you click **Enable on this site**, only for that site |

## Development

Plain JavaScript: no bundler, no build step, no dependencies to install.

```
manifest.json    Extension manifest (MV3)
background.js    Service worker: registers content scripts for added sites
content.js       Preview buttons, preview window, voice recorder
inject.js        Page-world helper that hands the recording to YouTrack's attach flow
popup.html/js    Toolbar popup: enable and remove sites
viewer.html/js   Viewer page for .docx, .doc, .pdf and audio
viewer.css       Viewer styles
doc.js           Text reader for old .doc files
lib/             pdf.js (official legacy build) and mammoth.js, unmodified
icons/           Extension icons
docs/            Screenshots used in this README
```

After editing a file, reload the extension on `chrome://extensions` and refresh the YouTrack tab.

To build a store package, zip the contents of the project folder without `.git`, `docs`, `.DS_Store` and `__MACOSX`.

## Changelog

- **1.4.0** — Text preview for old `.doc` files. Fixed the microphone button placement and the *View text* button on attachment cards. Removed the subtitle in the popup.
- **1.3.0** — Renamed to *Toolkit for YouTrack*. PDF preview works on older Chrome versions again. Ordinary links that merely mention a file name are no longer intercepted. A voice message is no longer discarded when attaching cannot be confirmed, and goes to the editor whose mic you used. Fixed in-document links in `.docx`, a double microphone request and the popup status.
- **1.2.2** — Icon uses the real YouTrack logo shape with a small play badge.
- **1.2.1** — Fixed a duplicate mic button; new YouTrack-style icon.
- **1.2.0** — Clicking a `.docx`, `.pdf` or audio file (link or tile) opens the preview directly. Modifier-click keeps the default behaviour; Download moved into the preview header.
- **1.1.0** — English UI, native YouTrack look (Ring UI), preview button on attachment tiles, mic button in the comment toolbar, attaching via YouTrack's native flow.
- **1.0.0** — Initial release: `.docx` and `.pdf` preview, audio playback, voice message recorder.

## Contributing

Bug reports and pull requests are welcome. In a bug report, include your Chrome version, whether you use YouTrack Cloud or self-hosted, and the file type involved. For larger changes, open an [issue](../../issues) first.

## Third-party software

- [PDF.js](https://github.com/mozilla/pdf.js) — Apache License 2.0
- [mammoth.js](https://github.com/mwilliamson/mammoth.js) — BSD 2-Clause License
- Fonts, character maps and decoders bundled with PDF.js — see the license files in `lib/`

## License

[MIT](LICENSE) © Rustem Hesenov

---

<sub>Toolkit for YouTrack is an independent project and is **not affiliated with, endorsed by or sponsored by JetBrains**. YouTrack and JetBrains are trademarks of JetBrains s.r.o.</sub>
