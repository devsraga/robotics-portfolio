const lapLoop = document.querySelector(".lesson-loop");
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const lapImage = lapLoop.querySelector("img");
const reducedMotionSource = lapLoop.querySelector("source");
const motionButton = lapLoop.querySelector("button");
const animation = lapImage.getAttribute("src");
const still = reducedMotionSource.getAttribute("srcset");
let playing = !motionPreference.matches;

function setLapMotion(nextPlaying) {
  playing = nextPlaying;
  const imagePath = playing ? animation : still;
  reducedMotionSource.srcset = imagePath;
  lapImage.src = imagePath;
  motionButton.textContent = playing ? "Stop animation" : "Play animation";
}

motionButton.textContent = playing ? "Stop animation" : "Play animation";
motionButton.hidden = false;
motionButton.addEventListener("click", () => setLapMotion(!playing));
motionPreference.addEventListener("change", (event) => setLapMotion(!event.matches));
