// Start at swing-up when the recording first comes into view.
// Leave subsequent pauses and seeks under the viewer's control.
(() => {
  const video = document.querySelector('video[data-balance]');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches) return;
  const start = () => {
    if (!motion.matches && !video.played.length) {
      video.muted = true;
      video.play().catch(() => {
        // Browser autoplay policies may require the native play button.
      });
    }
  };
  motion.addEventListener('change', () => {
    if (motion.matches) video.pause();
  });
  if (!('IntersectionObserver' in window)) return start();
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < 0.2) return;
    observer.disconnect();
    start();
  }, { threshold: 0.2 });
  observer.observe(video);
})();
