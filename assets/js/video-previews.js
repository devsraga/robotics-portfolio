for (const preview of document.querySelectorAll(".video-preview[data-video-id]")) {
  preview.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    const player = document.createElement("iframe");
    player.className = "video-player";
    player.title = preview.dataset.videoTitle;
    player.src = `https://www.youtube-nocookie.com/embed/${preview.dataset.videoId}?autoplay=1&playsinline=1&rel=0`;
    player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    player.allowFullscreen = true;
    player.referrerPolicy = "strict-origin-when-cross-origin";
    preview.replaceWith(player);
    player.focus({ preventScroll: true });
  });
}
