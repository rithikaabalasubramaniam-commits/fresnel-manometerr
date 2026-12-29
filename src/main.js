import { GameEngine } from "./core/engine.js";

const canvas = document.getElementById("game-canvas");
const ui = {
  chamberLabel: document.getElementById("chamber-label"),
  pressureReadout: document.getElementById("pressure-readout"),
  prismReadout: document.getElementById("prism-readout"),
  statusLabel: document.getElementById("status-label"),
  resetBtn: document.getElementById("reset-btn"),
  nextBtn: document.getElementById("next-btn"),
  startOverlay: document.getElementById("start-overlay"),
  winOverlay: document.getElementById("win-overlay"),
  burstOverlay: document.getElementById("burst-overlay"),
  startBtn: document.getElementById("start-btn"),
  replayBtn: document.getElementById("replay-btn"),
  overlayNextBtn: document.getElementById("overlay-next-btn"),
  retryBtn: document.getElementById("retry-btn"),
};

const engine = new GameEngine(canvas, ui);
engine.start();

let dragging = false;

function toCanvasCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

canvas.addEventListener("pointerdown", (event) => {
  dragging = true;
  const { x, y } = toCanvasCoords(event);
  engine.selectOrAimAt(x, y);
});

canvas.addEventListener("pointermove", (event) => {
  if (!dragging) return;
  const { x, y } = toCanvasCoords(event);
  engine.selectOrAimAt(x, y);
});

window.addEventListener("pointerup", () => {
  dragging = false;
});

window.addEventListener("keydown", (event) => {
  const step = 0.06;
  if (event.key === "q" || event.key === "Q" || event.key === "ArrowLeft") {
    engine.rotateSelected(-step);
  } else if (event.key === "e" || event.key === "E" || event.key === "ArrowRight") {
    engine.rotateSelected(step);
  } else if (event.key === "r" || event.key === "R") {
    engine.resetLevel();
  }
});

ui.startBtn.addEventListener("click", () => {
  engine.beginPlay();
  canvas.focus();
});
ui.resetBtn.addEventListener("click", () => engine.resetLevel());
ui.replayBtn.addEventListener("click", () => engine.resetLevel());
ui.retryBtn.addEventListener("click", () => engine.resetLevel());
ui.nextBtn.addEventListener("click", () => engine.nextLevel());
ui.overlayNextBtn.addEventListener("click", () => engine.nextLevel());
