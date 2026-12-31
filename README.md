# Chess Analyser 3.0.2

Cross-browser packaging of the **2.3** workflow. A finished Chess.com game offers a review prompt. The extension reads the PGN from Chess.com’s Share dialog, imports it to Lichess, and opens the game board. The Share/PGN fallback remains available.

## Build targets

| Package | Intended browsers | Install for testing |
|---|---|---|
| `builds/firefox` | Firefox | Open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, then choose `manifest.json`. |
| `builds/chromium` | Chrome, Edge, Brave, Opera, Vivaldi | Open the browser’s extensions page, enable developer mode, and use **Load unpacked** on the folder. |
| `builds/safari` | Safari Web Extensions | Package with Apple’s Safari web extension converter or App Store Connect packager, then test in Safari. |

For Chromium use `chrome://extensions`, `edge://extensions`, `brave://extensions`, `opera://extensions`, or `vivaldi://extensions` as appropriate. Some browsers use a different label for loading unpacked extensions.

Safari packaging instructions are at https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari . Safari may ask users to allow access to Chess.com and Lichess. Mobile browser support varies. Chrome and Edge on mobile do not generally support desktop extensions.

## Use

Finish a Chess.com game and click **Import & review on Lichess**. The extension uses the Share dialog’s PGN field. Imports are public on Lichess. Optionally enter a Lichess API token in Settings to request server analysis. Keep the token private.

The import option for server analysis comes from Lichess’s implementation and may change. The extension validates the PGN before import. Without token consent, or if Lichess rejects the token, it opens the board using an anonymous import. Server analysis then requires a token with consent. Chess.com layout changes can affect PGN extraction.

## Rebuild

Python 3.10+ is sufficient. From this folder run

```text
python build.py
```

This creates browser-specific folders and ZIPs in `builds/`. Edit files in `src/` and rebuild. Run the offline adapter tests with

```text
node test.cjs
```

The tests use mocked browser APIs and HTTP responses. Test each actual browser before publishing.
The manifests and offline API adapter tests have been checked. Live Chess.com/Lichess behavior and actual browser installation have not been verified in every browser.
