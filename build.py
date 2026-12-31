"""Build browser-specific MV3 folders and ZIPs using only Python's standard library."""
from pathlib import Path
import json
import shutil
import zipfile

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
OUT = ROOT / "builds"
VERSION = "3.0.2"
COMMON = [
    "platform.js", "pgn.js", "background.js", "content.js",
    "options.html", "options.js", "popup.html", "popup.js", "ui.css",
    "icons/icon-16.png", "icons/icon-32.png", "icons/icon-48.png",
    "icons/icon-128.png", "icons/icon-256.png",
]


def manifest(target):
    data = {
        "manifest_version": 3,
        "name": "Chess Analyser",
        "version": VERSION,
        "description": "Review a finished Chess.com game on Lichess.",
        "permissions": ["storage"],
        "host_permissions": ["https://lichess.org/*"],
        "icons": {str(n): f"icons/icon-{n}.png" for n in (16, 32, 48, 128, 256)},
        "action": {"default_title": "Chess Analyser", "default_popup": "popup.html"},
        "options_ui": {"page": "options.html", "open_in_tab": True},
        "content_scripts": [{
            "matches": ["https://www.chess.com/*", "https://chess.com/*"],
            "js": ["platform.js", "pgn.js", "content.js"],
            "run_at": "document_idle",
        }],
    }
    if target == "chromium":
        data["background"] = {"service_worker": "worker.js"}
        data["minimum_chrome_version"] = "109"
    else:
        data["background"] = {"scripts": ["platform.js", "pgn.js", "background.js"]}
    if target == "firefox":
        data["browser_specific_settings"] = {
            "gecko": {
                "id": "chess-review-prompt@local.example",
                "strict_min_version": "142.0",
                "data_collection_permissions": {
                    "required": ["websiteContent"],
                    "optional": ["authenticationInfo"],
                },
            },
            "gecko_android": {"strict_min_version": "142.0"},
        }
    return data


def main():
    OUT.mkdir(exist_ok=True)
    for target in ("firefox", "chromium", "safari"):
        folder = OUT / target
        folder.mkdir(exist_ok=True)
        files = COMMON + (["worker.js"] if target == "chromium" else [])
        for name in files:
            destination = folder / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(SRC / name, destination)
        (folder / "manifest.json").write_text(
            json.dumps(manifest(target), indent=2) + "\n", encoding="utf-8"
        )
        with zipfile.ZipFile(OUT / f"chess-analyser-{target}.zip", "w",
                             zipfile.ZIP_DEFLATED) as archive:
            for name in files + ["manifest.json"]:
                archive.write(folder / name, name)
        print(f"Built {target}")


if __name__ == "__main__":
    main()
