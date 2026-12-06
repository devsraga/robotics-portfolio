const menuButton = document.querySelector(".nav-toggle");
const navLinks = document.querySelector("#site-links");
const compactNav = window.matchMedia("(max-width: 960px)");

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
