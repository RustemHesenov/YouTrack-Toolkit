# Privacy Policy — Toolkit for YouTrack

Last updated: 6 December 2026

Toolkit for YouTrack is an open-source browser extension. It processes website content (such as attachment files) and voice messages in your browser to provide its features. Its developer never receives, sells or shares this data. The extension has no servers, analytics, telemetry or advertising.

The use of user data by this extension complies with the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.

## What the extension handles, and where it goes

- **Attachments.** When you preview a file, the extension loads it from your YouTrack site with your existing session and renders it inside the browser. The file is not sent anywhere else.
- **Voice recordings.** The microphone is used only after you click the microphone button, and Chrome asks for your permission. The recording stays in memory. It is uploaded only to your YouTrack site, and only when you choose to attach it. It is saved to your computer only when you click *Download*. It is discarded when you delete it or leave the page.
- **Settings.** The list of additional YouTrack addresses that you enable is stored in Chrome's local extension storage on your device. You can remove them in the extension popup, and uninstalling the extension deletes the list.

Links that you click inside a document preview open the linked website, as they would in any document viewer.

## Permissions

- `storage` — remember the sites you enabled.
- `scripting` — activate the extension on a site right after you enable it.
- `activeTab` — let the popup see which site you are on.
- Access to `*.youtrack.cloud` and `*.myjetbrains.com` — run on YouTrack.
- Optional access to other sites — requested only when you click *Enable on this site*, and only for that site.

## Changes and contact

Changes to this policy are published in this repository. Questions can be raised as an [issue](https://github.com/RustemHesenov/YouTrack-Toolkit/issues).

Toolkit for YouTrack is not affiliated with, endorsed by or sponsored by JetBrains.
