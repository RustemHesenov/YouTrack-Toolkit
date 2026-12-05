# Chrome Web Store listing

Copy each block into the matching field of the developer dashboard.

## Store listing

**Title** (taken from the manifest)

```
Toolkit for YouTrack
```

**Summary** (taken from the manifest)

```
Open-source toolkit for YouTrack: preview Word and PDF attachments and add voice messages to comments.
```

**Description**

```
Preview attachments and leave voice comments right inside YouTrack.

ATTACHMENT PREVIEW
• Open PDF files without downloading them, with page counter and zoom
• Read Word documents (.docx) in the browser, including embedded images
• Read old Word documents (.doc) as text
• Play audio attachments at 1×, 1.5× or 2× speed
• Ctrl / Cmd / Shift / Alt + click keeps the normal YouTrack behaviour

VOICE MESSAGES
• Record from a microphone button in the comment toolbar
• Listen before attaching, then attach, download or delete
• Nothing is posted until you press "Add comment"

WHERE IT WORKS
YouTrack Cloud (*.youtrack.cloud) and *.myjetbrains.com work immediately. For a YouTrack on another address, open the extension popup on that site and click "Enable on this site".

PRIVACY
No accounts, no servers, no tracking. Files are rendered locally in your browser. Voice recordings go only to your own YouTrack, when you attach them.

Open source (MIT): https://github.com/RustemHesenov/YouTrack-Toolkit

Toolkit for YouTrack is an independent project and is not affiliated with, endorsed by or sponsored by JetBrains. YouTrack and JetBrains are trademarks of JetBrains s.r.o.
```

- **Category:** Productivity → Workflow & Planning
- **Language:** English
- **Store icon:** `icons/icon128.png`
- **Screenshots:** the five `screenshot-*.png` files in this folder (1280×800)
- **Small promo tile:** `promo-small-440x280.png`
- **Marquee promo tile:** `promo-marquee-1400x560.png`
- **Homepage URL:** `https://github.com/RustemHesenov/YouTrack-Toolkit`
- **Support URL:** `https://github.com/RustemHesenov/YouTrack-Toolkit/issues`

## Privacy practices

**Single purpose**

```
Improve working with issues in YouTrack: preview attached files and record voice messages for comments.
```

**storage**

```
Stores the list of additional YouTrack addresses that the user enabled in the popup.
```

**scripting**

```
Registers the content scripts for a YouTrack address that the user enabled, and runs them in the current tab right away.
```

**activeTab**

```
Lets the popup read the address of the current tab, to show whether the extension is enabled there and to offer to enable it.
```

**Host permissions**

```
*.youtrack.cloud and *.myjetbrains.com are YouTrack hosting domains: the extension adds preview and microphone buttons to these pages and loads the attachment the user chooses to preview. Self-hosted YouTrack can be on any address, so other hosts are optional permissions, requested only for the single site where the user clicks "Enable on this site".
```

- **Remote code:** No, I am not using remote code. (All libraries are inside the package.)
- **Data usage:** tick **Website content** (attachment files and audio are processed) and **Personal communications** (voice messages). Leave the other types unchecked. Then tick the three certification statements. Google asks for disclosure even when data stays on the user's device. This is your declaration: read the dashboard's own definitions before you confirm.
- **Privacy policy URL:** `https://github.com/RustemHesenov/YouTrack-Toolkit/blob/main/PRIVACY.md` (works after `PRIVACY.md` is pushed)

## Test instructions (for the reviewer)

```
Requires a YouTrack instance (any *.youtrack.cloud site).
1. Open an issue that has a PDF or DOCX attachment and click the file: the preview opens.
2. Click into the comment field: a microphone button appears next to "Attach files". Record, press Stop, then "Attach to comment".
```

If the reviewer needs an account, create a separate demo user and enter its details in the dashboard only. Do not put them in this repository.
