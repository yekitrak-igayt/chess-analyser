const endSelectors = [
  '[data-cy="game-over-modal-shell-buttons"]',
  ".game-over-modal-shell-buttons", ".game-over-buttons-component",
  ".game-over-modal-content", ".game-over-message-component"
].join(",");
const shareSelectors = [
  '[data-cy="sidebar-share-icon"]',
  '[data-cy="analysis-secondary-controls-menu-open-share"]',
  'button[aria-label="Share"]', "#shareMenuButton",
  "button.share-button-component"
].join(",");
const pgnTabSelectors = '#tab-pgn, [data-cy="pgn-tab-button"]';
const textareaSelectors = [
  ".share-menu-tab-pgn-textarea", "#live_ShareMenuPgnContentTextareaId",
  "#chessboard_ShareMenuPgnContentTextareaId", "textarea[name=pgn]", 'textarea[aria-label="PGN"]',
  ".share-menu-content textarea", ".share-menu-tab-pgn-component textarea"
].join(",");
let card = null;
let dismissed = false;
let busy = false;
let keepCard = false;
let noEndSince = 0;
let pageUrl = location.href;

function visible(element) {
  return !!element && element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility !== "hidden";
}
function findVisible(selectors) {
  return Array.from(document.querySelectorAll(selectors)).find(visible);
}
function readField(field) {
  const input = field.querySelector?.("textarea") || field;
  return (typeof input.value === "string" ? input.value : input.textContent || "").trim();
}
function findPgnField() {
  return Array.from(document.querySelectorAll(textareaSelectors))
    .find(field => visible(field) && /^\s*\[Event\s+"/m.test(readField(field)));
}
function addShareImportButton() {
  const field = findPgnField();
  if (!field || document.getElementById("crp-share-import")) return;
  const button = document.createElement("button");
  button.id = "crp-share-import";
  button.type = "button";
  button.textContent = "Import PGN to Lichess";
  Object.assign(button.style, {
    display: "block", width: "100%", padding: "10px", margin: "8px 0",
    background: "#81b64c", color: "#17230d", border: "0", borderRadius: "6px",
    font: "bold 15px system-ui", cursor: "pointer"
  });
  button.addEventListener("click", async event => {
    event.preventDefault();
    event.stopPropagation();
    button.disabled = true;
    button.textContent = "Importing…";
    try {
      const current = findPgnField();
      if (!current) throw new Error("Open Share → PGN first.");
      const pgn = readField(current);
      inspectPgn(pgn);
      await extensionApi.send({ type: "openReview", pgn });
      button.textContent = "Opened on Lichess";
    } catch (error) {
      button.textContent = error.message || "Import failed. Try again.";
    } finally { button.disabled = false; }
  });
  field.insertAdjacentElement("afterend", button);
}
function waitFor(test, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const until = Date.now() + timeout;
    function check() {
      const value = test();
      if (value) return resolve(value);
      if (Date.now() >= until) return reject(new Error("Chess.com’s PGN dialog was not found."));
      setTimeout(check, 100);
    }
    check();
  });
}
async function getPgn() {
  let opened = false;
  try {
    let field = findPgnField();
    if (!field) {
      if (!findVisible(pgnTabSelectors)) {
        let share = findVisible(shareSelectors);
        if (!share) {
          const more = findVisible(".game-controls-secondary-more > button, .game-controls-secondary-button > button");
          if (more) { more.click(); share = await waitFor(() => findVisible(shareSelectors)); }
        }
        if (!share) share = document.querySelector(shareSelectors);
        if (!share) throw new Error("Open Chess.com Share → PGN, then try again.");
        share.click();
        opened = true;
      }
      const tab = await waitFor(() => findVisible(pgnTabSelectors));
      tab.click();
      field = await waitFor(() => {
        return findPgnField();
      });
    }
    const pgn = readField(field);
    inspectPgn(pgn);
    return pgn;
  } finally {
    if (opened) {
      const close = findVisible('#live_ShareMenuGlobalDialogCloseButton, #chessboard_ShareMenuGlobalDialogCloseButton, [data-cy="modal-close-button"], .share-menu-content .cc-close-button-component');
      if (close) close.click();
    }
  }
}
function showCard() {
  if (card || dismissed) return;
  card = document.createElement("div");
  const shadow = card.attachShadow({ mode: "open" });
  shadow.innerHTML = `
    <style>
      :host { position:fixed; right:22px; bottom:22px; z-index:2147483646; }
      section { width:280px; box-sizing:border-box; padding:18px; border-radius:14px;
        background:#262522; color:#fff; box-shadow:0 8px 28px #0007; font:15px/1.4 system-ui,sans-serif; }
      strong { font-size:18px; } p { margin:7px 0 14px; }
      button { font:inherit; cursor:pointer; border:0; border-radius:7px; }
      .go { background:#81b64c; color:#17230d; padding:10px 14px; width:100%; font-weight:700; }
      .close { float:right; background:transparent; color:#ddd; padding:0 3px; font-size:20px; }
      .error { font-size:13px; color:#ffcdab; margin:9px 0 0; }
      .paste-toggle { background:transparent; color:#ddd; padding:8px 0 0; font-size:12px; }
      textarea { box-sizing:border-box; width:100%; height:100px; margin-top:8px; }
    </style>
    <section role="dialog" aria-label="Review finished game">
      <button class="close" aria-label="Dismiss">×</button>
      <strong>Review your game?</strong>
      <p>Open this finished game on Lichess.</p>
      <button class="go">Import &amp; review on Lichess</button>
      <button class="paste-toggle">Paste full PGN instead</button>
      <textarea class="manual" hidden placeholder="Paste the full PGN from Share → PGN"></textarea>
      <div class="error" role="status"></div>
    </section>`;
  shadow.querySelector(".close").onclick = () => {
    if (busy) return;
    dismissed = true; keepCard = false; card.remove(); card = null;
  };
  shadow.querySelector(".paste-toggle").onclick = () => {
    const field = shadow.querySelector(".manual");
    field.hidden = !field.hidden;
    if (!field.hidden) field.focus();
  };
  shadow.querySelector(".go").onclick = async () => {
    if (busy) return;
    busy = true;
    keepCard = true;
    const button = shadow.querySelector(".go");
    const status = shadow.querySelector(".error");
    button.disabled = true; button.textContent = "Importing…"; status.textContent = "";
    try {
      const manual = shadow.querySelector(".manual");
      const pgn = !manual.hidden && manual.value.trim() ? manual.value.trim() : await getPgn();
      inspectPgn(pgn);
      await extensionApi.send({ type: "openReview", pgn });
      dismissed = true; keepCard = false; card.remove(); card = null;
    } catch (error) {
      status.textContent = error.message || "Import failed. Please try again.";
      button.disabled = false; button.textContent = "Import & review on Lichess";
    } finally { busy = false; }
  };
  document.documentElement.appendChild(card);
}
function scan() {
  addShareImportButton();
  if (location.href !== pageUrl) {
    pageUrl = location.href; dismissed = false; noEndSince = 0; keepCard = false;
    if (card && !busy) { card.remove(); card = null; }
  }
  if (findVisible(endSelectors)) {
    noEndSince = 0;
    showCard();
  } else {
    if (!noEndSince) noEndSince = Date.now();
    // A new game can start without a navigation.
    if (Date.now() - noEndSince > 5000 && !busy && !keepCard) {
      dismissed = false;
      if (card) { card.remove(); card = null; }
    }
  }
}
let scheduled = false;
new MutationObserver(() => {
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => { scheduled = false; scan(); }, 250);
}).observe(document.documentElement, { childList: true, subtree: true, attributes: true,
  attributeFilter: ["class", "aria-hidden", "style"] });
setInterval(scan, 1500);
scan();
