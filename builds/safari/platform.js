// Promise-based adapter for Firefox/Safari and Chromium's callback API.
const extensionApi = (() => {
  const native = typeof browser !== "undefined" ? browser : chrome;
  const promises = typeof browser !== "undefined";
  const firefox = typeof navigator !== "undefined" && /Firefox\//.test(navigator.userAgent);
  function call(object, method, ...args) {
    if (promises) {
      try { return Promise.resolve(object[method](...args)); }
      catch (error) { return Promise.reject(error); }
    }
    return new Promise((resolve, reject) => {
      object[method](...args, result => {
        const error = native.runtime.lastError;
        if (error) reject(new Error(error.message));
        else resolve(result);
      });
    });
  }
  return {
    get: keys => call(native.storage.local, "get", keys),
    set: value => call(native.storage.local, "set", value),
    createTab: options => call(native.tabs, "create", options),
    openOptions: () => call(native.tabs, "create", { url: native.runtime.getURL("options.html") }),
    async send(message) {
      const reply = await call(native.runtime, "sendMessage", message);
      if (!reply?.ok) throw new Error(reply?.error || "Extension did not respond.");
      return reply.value;
    },
    listen(handler) {
      native.runtime.onMessage.addListener((message, sender, respond) => {
        let result;
        try { result = handler(message, sender); }
        catch (error) { respond({ ok: false, error: error.message }); return false; }
        if (result === undefined) return false;
        Promise.resolve(result).then(
          value => respond({ ok: true, value }),
          error => respond({ ok: false, error: error.message || String(error) })
        );
        return true;
      });
    },
    async requestTokenConsent() {
      if (!firefox) return true;
      return native.permissions.request({ data_collection: ["authenticationInfo"] });
    },
    async hasTokenConsent() {
      if (!firefox) return true;
      const permissions = await native.permissions.getAll();
      return permissions.data_collection?.includes("authenticationInfo") || false;
    }
  };
})();
