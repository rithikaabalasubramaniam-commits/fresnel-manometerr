import { GameEngine } from "./core/engine.js";
import { LEVELS } from "./levels/levels.js";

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
  winTitle: document.getElementById("win-title"),
  winMessage: document.getElementById("win-message"),
  burstOverlay: document.getElementById("burst-overlay"),
  startBtn: document.getElementById("start-btn"),
  replayBtn: document.getElementById("replay-btn"),
  overlayNextBtn: document.getElementById("overlay-next-btn"),
  retryBtn: document.getElementById("retry-btn"),
  levelsBtn: document.getElementById("levels-btn"),
  levelSelectOverlay: document.getElementById("level-select-overlay"),
  levelGrid: document.getElementById("level-grid"),
  closeLevelsBtn: document.getElementById("close-levels-btn"),
};

const engine = new GameEngine(canvas, ui);
engine.start();

let dragMode = null; // "move" | "aim" | null
let dragOffsetX = 0;
let dragOffsetY = 0;

function toCanvasCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

canvas.addEventListener("pointerdown", (event) => {
  const { x, y } = toCanvasCoords(event);
  const hit = engine.findPrismAt(x, y);

  if (hit && !event.shiftKey) {
    engine.selectPrism(hit.id);
    dragMode = "move";
    dragOffsetX = hit.x - x;
    dragOffsetY = hit.y - y;
    canvas.setPointerCapture?.(event.pointerId);
  } else {
    dragMode = "aim";
    engine.aimSelectedAt(x, y);
  }
});

canvas.addEventListener("pointermove", (event) => {
  if (!dragMode) return;
  const { x, y } = toCanvasCoords(event);
  if (dragMode === "move") {
    engine.moveSelectedTo(x + dragOffsetX, y + dragOffsetY);
  } else {
    engine.aimSelectedAt(x, y);
  }
});

window.addEventListener("pointerup", () => {
  dragMode = null;
});

canvas.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    const delta = event.deltaY > 0 ? 0.06 : -0.06;
    engine.rotateSelected(delta);
  },
  { passive: false }
);

window.addEventListener("keydown", (event) => {
  const rotateStep = 0.06;
  const moveStep = event.shiftKey ? 20 : 10;
  const key = event.key.toLowerCase();

  if (key === "q" || event.key === "ArrowLeft") {
    engine.rotateSelected(-rotateStep);
  } else if (key === "e" || event.key === "ArrowRight") {
    engine.rotateSelected(rotateStep);
  } else if (key === "w") {
    engine.moveSelectedBy(0, -moveStep);
  } else if (key === "s") {
    engine.moveSelectedBy(0, moveStep);
  } else if (key === "a") {
    engine.moveSelectedBy(-moveStep, 0);
  } else if (key === "d") {
    engine.moveSelectedBy(moveStep, 0);
  } else if (event.key === "Tab") {
    event.preventDefault();
    engine.cycleSelectedPrism();
  } else if (key === "r") {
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

function renderLevelGrid() {
  ui.levelGrid.innerHTML = "";
  LEVELS.forEach((level, index) => {
    const unlocked = index <= engine.unlockedLevel;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level-card";
    btn.disabled = !unlocked;
    btn.style.opacity = unlocked ? "1" : "0.45";
    btn.style.cursor = unlocked ? "pointer" : "not-allowed";
    btn.innerHTML = `<strong>L${index + 1}: ${level.name}${unlocked ? "" : " 🔒"}</strong><span>${unlocked ? level.objective ?? "" : "Complete previous chamber to unlock."}</span>`;
    if (unlocked) {
      btn.addEventListener("click", () => {
        ui.levelSelectOverlay.hidden = true;
        engine.selectLevel(index);
        canvas.focus();
      });
    }
    ui.levelGrid.appendChild(btn);
  });
}

renderLevelGrid();
ui.levelsBtn.addEventListener("click", () => {
  renderLevelGrid();
  ui.levelSelectOverlay.hidden = false;
});
ui.closeLevelsBtn.addEventListener("click", () => {
  ui.levelSelectOverlay.hidden = true;
});
