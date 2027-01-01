const field = document.querySelector("#token");
const status = document.querySelector("#status");
extensionApi.get("token").then(data => { field.value = data.token || ""; });
document.querySelector("#form").addEventListener("submit", async event => {
  event.preventDefault();
  try {
    const token = field.value.trim();
    if (token && !(await extensionApi.requestTokenConsent())) {
      throw new Error("Token consent was declined.");
    }
    const previous = await extensionApi.get(["token", "links"]);
    if (previous.token !== token) {
      const links = previous.links || {};
      for (const link of Object.values(links)) {
        if (link && typeof link === "object") link.tokenRejected = false;
      }
      await extensionApi.set({ token, links });
    } else {
      await extensionApi.set({ token });
    }
    status.textContent = "Saved.";
  } catch (error) { status.textContent = error.message; }
});
