let importing = false;

function importedGameLink(result) {
  if (typeof result?.error === "string") {
    throw new Error("Lichess: " + result.error.slice(0, 200));
  }
  if (typeof result?.id === "string" && /^[A-Za-z0-9]{8}$/.test(result.id)) {
    return "https://lichess.org/" + result.id;
  }
  const candidate = typeof result === "string" ? result : result?.url;
  if (typeof candidate === "string") {
    try {
      const url = new URL(candidate, "https://lichess.org");
      const match = url.pathname.match(/^\/([A-Za-z0-9]{8})(?:\/(?:white|black))?\/?$/);
      if (url.origin === "https://lichess.org" && match) {
        return "https://lichess.org/" + match[1];
      }
    } catch { /* Report the response shape below. */ }
  }
  const keys = result && typeof result === "object" ? Object.keys(result).slice(0, 8).join(", ") : "none";
  throw new Error("Lichess returned no game ID or URL. Response fields: " + keys + ".");
}

async function openReview(pgn) {
  inspectPgn(pgn);
  if (importing) throw new Error("An import is already running.");
  importing = true;
  try {
    const bytes = new TextEncoder().encode(pgn.trim());
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
    const key = "import:" + hash;
    const { links = {}, token: storedToken = "", nextAllowed = 0 } =
      await extensionApi.get(["links", "token", "nextAllowed"]);
    // A token is optional. Never send it without consent, and keep imports usable.
    let token = "";
    if (storedToken) {
      try { if (await extensionApi.hasTokenConsent()) token = storedToken; }
      catch { /* Import anonymously if consent cannot be checked. */ }
    }
    const cached = links[key] || links["verified:" + hash];
    if (cached && (!token || cached.requested || cached.tokenRejected)) {
      await extensionApi.createTab({ url: cached.url, active: true });
      return { reused: true, requested: cached.requested };
    }
    if (Date.now() < nextAllowed) throw new Error("Lichess rate limit. Try again in a minute.");
    const headers = { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    let tokenRejected = false;
    const submit = () => fetch("https://lichess.org/api/import", {
      method: "POST", headers, credentials: "omit",
      body: new URLSearchParams({ pgn: pgn.trim(), ...(token ? { analyse: "true" } : {}) })
    });
    let response = await submit();
    if (response.status === 401 && token) {
      // A rejected optional token must not prevent opening the analysis board.
      token = "";
      tokenRejected = true;
      delete headers.Authorization;
      response = await submit();
    }
    if (response.status === 429) {
      await extensionApi.set({ nextAllowed: Date.now() + 60000 });
      throw new Error("Lichess rate limit. Try again in a minute.");
    }
    if (!response.ok) {
      let detail = "";
      try {
        const error = await response.json();
        if (typeof error.error === "string") detail = " " + error.error.slice(0, 200);
      } catch { /* The response may be an HTML error page. */ }
      throw new Error("Lichess import failed (HTTP " + response.status + ")." + detail);
    }
    let result;
    try { result = await response.json(); }
    catch { throw new Error("Lichess returned a non-JSON response. Try again or check Lichess in a tab."); }
    const gameUrl = importedGameLink(result);
    links[key] = { url: gameUrl, requested: !!token, tokenRejected };
    await extensionApi.createTab({ url: gameUrl, active: true });
    try { await extensionApi.set({ links }); } catch { /* Opening the board takes priority. */ }
    return { requested: !!token };
  } finally { importing = false; }
}

extensionApi.listen((message, sender) => {
  if (message.type !== "openReview") return undefined;
  if (!sender.url || !/^https:\/\/(?:www\.)?chess\.com\//.test(sender.url)) {
    return Promise.reject(new Error("Open a Chess.com game first."));
  }
  return openReview(message.pgn);
});
