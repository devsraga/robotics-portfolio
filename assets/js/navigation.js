function removeFacebookClickId() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("fbclid")) return;

  // Preserve the exact spelling and encoding of the other query parameters.
  url.search = url.search.slice(1).split("&")
    .filter((field) => !new URLSearchParams("?" + field).has("fbclid"))
    .join("&");

  try {
    window.history.replaceState(window.history.state, "", url);
  } catch {
    // Navigation should still work if an embedded browser blocks history changes.
  }
}

removeFacebookClickId();

const menuButton = document.querySelector(".nav-toggle");
const navLinks = document.querySelector("#site-links");
const compactNav = window.matchMedia("(max-width: 1150px)");

function setMenuOpen(open) {
  menuButton.setAttribute("aria-expanded", String(open));
  navLinks.hidden = compactNav.matches && !open;
}

function updateNavigation() {
  menuButton.hidden = !compactNav.matches;
  setMenuOpen(false);
}

menuButton.addEventListener("click", () => {
  setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
});

navLinks.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!compactNav.matches || !link) return;

  const destination = document.getElementById(link.hash.slice(1));
  setMenuOpen(false);
  if (destination) {
    destination.setAttribute("tabindex", "-1");
    destination.focus({ preventScroll: true });
  }
});

menuButton.closest("nav").addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    setMenuOpen(false);
    menuButton.focus();
  }
});

compactNav.addEventListener("change", updateNavigation);
updateNavigation();

// Use document order because the navigation groups sections by purpose.
const locationLinks = new Map(
  Array.from(document.querySelectorAll(".nav-links a, .section-index a"), (link) => [
    link.hash.slice(1),
    link,
  ]),
);
const trackedSections = Array.from(document.querySelectorAll("main > section[id]")).filter(
  (section) => locationLinks.has(section.id),
);
let currentLink;
let locationFrame = 0;

function updateCurrentSection() {
  locationFrame = 0;
  const scrollOffset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
  const readingLine = Number.isFinite(scrollOffset) ? scrollOffset + 2 : 0;
  let nextLink;

  for (const section of trackedSections) {
    if (section.getBoundingClientRect().top > readingLine) break;
    nextLink = locationLinks.get(section.id);
  }

  // The final section may be too short to reach the reading line.
  const atPageEnd =
    window.scrollY > 0 &&
    window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;

  if (atPageEnd && trackedSections.length) {
    nextLink = locationLinks.get(trackedSections.at(-1).id);
  }

  if (nextLink === currentLink) return;
  currentLink?.removeAttribute("aria-current");
  nextLink?.setAttribute("aria-current", "location");
  currentLink = nextLink;
}

function scheduleCurrentSection() {
  if (!locationFrame) locationFrame = window.requestAnimationFrame(updateCurrentSection);
}

window.addEventListener("scroll", scheduleCurrentSection, { passive: true });
window.addEventListener("resize", scheduleCurrentSection);
window.addEventListener("hashchange", scheduleCurrentSection);
window.addEventListener("pageshow", scheduleCurrentSection);
scheduleCurrentSection();
