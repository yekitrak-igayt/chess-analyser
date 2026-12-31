// Offline integration tests for the two WebExtension API styles.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const pgn = '[Event "Test"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 1-0';

async function test(style, consent = true, rejectToken = false, agent = null) {
  const storage = { token: "test-token" };
  const tabs = [];
  const requests = [];
  let listener;
  const raw = {
    storage: { local: {
      get(keys) {
        if (typeof keys === "string") return { [keys]: storage[keys] };
        return Object.fromEntries(keys.map(k => [k, storage[k]]));
      },
      set(value) { Object.assign(storage, value); }
    }},
    tabs: { create(value) { tabs.push(value); return value; } },
    permissions: { getAll() { return { data_collection: consent ? ["authenticationInfo"] : [] }; },
      request() { return true; } },
    runtime: { onMessage: { addListener(fn) { listener = fn; } }, openOptionsPage() {},
      sendMessage(message) {
        return new Promise(resolve => listener(message, { url: "https://www.chess.com/game/live/123" }, resolve));
      } }
  };
  function wrap(obj) {
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      if (key === "onMessage" || typeof value !== "function" && typeof value !== "object") result[key] = value;
      else if (typeof value === "function") result[key] = (...args) => {
        const callback = args.pop();
        Promise.resolve(value.apply(obj, args)).then(callback);
      };
      else result[key] = wrap(value);
    }
    return result;
  }
  const api = style === "browser" ? raw : wrap(raw);
  const context = vm.createContext({
    [style]: api, navigator: { userAgent: agent || (style === "browser" ? "Firefox/142" : "Chrome/120") },
    URL, URLSearchParams, TextEncoder, crypto: require("node:crypto").webcrypto,
    setTimeout: fn => setTimeout(fn, 0),
    async fetch(url, options) {
      requests.push({ url, options: { ...options, headers: { ...options.headers } } });
      if (rejectToken && options.headers.Authorization) return { ok: false, status: 401 };
      return { ok: true, status: 200, async json() { return { id: "abcdefgh" }; },
        async text() { return pgn; } };
    }
  });
  for (const file of ["platform.js", "pgn.js", "background.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "src", file), "utf8"), context);
  }
  context.pgn = pgn;
  const first = await vm.runInContext('extensionApi.send({ type: "openReview", pgn })', context);
  const requested = consent && !rejectToken;
  assert.equal(first.requested, requested);
  const second = await vm.runInContext('extensionApi.send({ type: "openReview", pgn })', context);
  assert.equal(second.reused, true);
  assert.equal(requests.length, rejectToken ? 2 : 1);
  assert.equal(tabs.length, 2);
  assert.equal(requests.at(-1).options.body.get("analyse"), requested ? "true" : null);
  if (!consent) assert.equal(requests[0].options.headers.Authorization, undefined);
  await assert.rejects(vm.runInContext('extensionApi.send({ type: "openReview", pgn: "FEN" })', context));
}
Promise.all([test("browser"), test("chrome"), test("browser", false),
  test("browser", true, true), test("browser", true, false, "Safari/605")])
  .then(() => console.log("Firefox, Chromium and Safari API simulations passed."))
  .catch(error => { console.error(error); process.exitCode = 1; });
