const publicationControls = document.querySelector("#publication-controls");
const publicationType = document.querySelector("#publication-type");
const publicationYear = document.querySelector("#publication-year");
const publicationSearch = document.querySelector("#publication-search");
const publicationCount = document.querySelector("#publication-count");
const publications = [...document.querySelectorAll("#publication-list [data-publication-type]")];

function searchKey(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const publicationTerms = new Map(publications.map((item) => [
  item, searchKey(item.querySelector("h3").textContent + " " + item.querySelector(".publication-authors").textContent),
]));

for (const year of [...new Set(publications.map((item) => item.dataset.publicationYear))].sort((a, b) => b - a)) {
  publicationYear.add(new Option(year, year));
}

function filterPublications() {
  const terms = searchKey(publicationSearch.value).split(" ");
  let visibleCount = 0;

  for (const publication of publications) {
    const matchesType = publicationType.value === "all" || publication.dataset.publicationType === publicationType.value;
    const matchesYear = publicationYear.value === "all" || publication.dataset.publicationYear === publicationYear.value;
    const matchesSearch = terms.every((term) => publicationTerms.get(publication).includes(term));
    publication.hidden = !(matchesType && matchesYear && matchesSearch);
    if (!publication.hidden) visibleCount += 1;
  }
  publicationCount.textContent = `Showing ${visibleCount} of ${publications.length} publications`;
}

function revealPublication(id) {
  const destination = publications.find((publication) => publication.id === id);
  if (!destination?.hidden) return;
  publicationType.value = "all";
  publicationYear.value = "all";
  publicationSearch.value = "";
  filterPublications();
}

publicationType.addEventListener("change", filterPublications);
publicationYear.addEventListener("change", filterPublications);
publicationSearch.addEventListener("input", filterPublications);
for (const link of document.querySelectorAll(".paper-highlights a")) {
  link.addEventListener("click", () => revealPublication(link.hash.slice(1)));
}
window.addEventListener("hashchange", () => revealPublication(location.hash.slice(1)));
filterPublications();
revealPublication(location.hash.slice(1));
publicationControls.hidden = false;

for (const button of document.querySelectorAll("[data-copy]")) {
  button.hidden = false;
  button.addEventListener("click", async () => {
    const field = document.getElementById(button.dataset.copy);
    const status = button.closest(".citation-fields").querySelector(".copy-status");

    try {
      await navigator.clipboard.writeText(field.value);
      status.textContent = `${button.dataset.copyLabel} copied.`;
    } catch {
      field.focus();
      field.select();
      status.textContent = "Text selected. Use your browser’s Copy command.";
    }
  });
}
