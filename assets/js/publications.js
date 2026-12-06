const publicationControls = document.querySelector("#publication-controls");
const publicationType = document.querySelector("#publication-type");
const publicationCount = document.querySelector("#publication-count");
const publications = document.querySelectorAll("#publication-list [data-publication-type]");

function filterPublications() {
  const type = publicationType.value;
  let visibleCount = 0;

  for (const publication of publications) {
    const matches = type === "all" || publication.dataset.publicationType === type;
    publication.hidden = !matches;
    if (matches) visibleCount += 1;
  }

  publicationCount.textContent = `Showing ${visibleCount} of ${publications.length} publications`;
}

publicationType.addEventListener("change", filterPublications);
filterPublications();
publicationControls.hidden = false;
