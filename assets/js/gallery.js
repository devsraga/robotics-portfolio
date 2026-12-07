const galleryLinks = document.querySelectorAll("[data-gallery-image]");

if (galleryLinks.length && typeof HTMLDialogElement.prototype.showModal === "function") {
  const viewer = document.createElement("dialog");
  viewer.className = "gallery-viewer";
  viewer.setAttribute("aria-labelledby", "gallery-viewer-title");
  viewer.innerHTML = `
    <div class="gallery-viewer-content">
      <div class="gallery-viewer-header">
        <h2 id="gallery-viewer-title">Full-size image</h2>
        <button class="btn btn-light" type="button" autofocus>Close</button>
      </div>
      <figure>
        <img alt="">
        <figcaption></figcaption>
      </figure>
      <a target="_blank" rel="noopener">Open original in a new tab</a>
    </div>`;
  document.body.append(viewer);

  const closeButton = viewer.querySelector("button");
  const image = viewer.querySelector("img");
  const caption = viewer.querySelector("figcaption");
  const original = viewer.querySelector("a");
  let activeLink;

  for (const link of galleryLinks) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

      event.preventDefault();
      activeLink = link;
      image.alt = link.querySelector("img").alt;
      image.src = link.href;
      caption.textContent = link.closest("figure").querySelector("figcaption").innerText;
      original.href = link.href;
      viewer.showModal();
      closeButton.focus();
    });
  }

  closeButton.addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (event) => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener("close", () => {
    image.removeAttribute("src");
    activeLink?.focus({ preventScroll: true });
  });
}

for (const comparison of document.querySelectorAll("[data-forming-views]")) {
  const controls = comparison.querySelector(".forming-controls");
  const [simulation, workpiece] = comparison.querySelectorAll(".forming-comparison figure");

  function updateView() {
    const selectedView = controls.querySelector(":checked").value;
    comparison.dataset.view = selectedView;
    simulation.hidden = selectedView === "workpiece";
    workpiece.hidden = selectedView === "simulation";
  }

  controls.addEventListener("change", updateView);
  updateView();
  controls.hidden = false;
}
