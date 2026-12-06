(() => {
  const storageKey = "portfolio-theme";
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  let preference = "system";

  function normalizePreference(value) {
    return value === "light" || value === "dark" ? value : "system";
  }

  function applyTheme() {
    document.documentElement.dataset.theme =
      preference === "system" ? (systemTheme.matches ? "dark" : "light") : preference;
  }

  try {
    preference = normalizePreference(localStorage.getItem(storageKey));
  } catch {
    // The selector still works when browser settings block storage.
  }

  applyTheme();
  systemTheme.addEventListener("change", applyTheme);

  document.addEventListener("DOMContentLoaded", () => {
    const selector = document.querySelector(".theme-select");
    selector.value = preference;
    selector.hidden = false;

    selector.addEventListener("change", () => {
      preference = normalizePreference(selector.value);
      applyTheme();

      try {
        localStorage.setItem(storageKey, preference);
      } catch {
        // Keep the chosen theme for this page even if it cannot be saved.
      }
    });

    window.addEventListener("storage", (event) => {
      if (event.storageArea !== localStorage || (event.key !== storageKey && event.key !== null)) return;
      preference = normalizePreference(event.newValue);
      selector.value = preference;
      applyTheme();
    });
  });
})();
