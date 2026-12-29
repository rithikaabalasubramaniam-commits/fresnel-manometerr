import { traceBeaconBeam } from "./optics.js";
import { updateManometers } from "./manometer.js";
import { cloneLevel, LEVELS } from "../levels/levels.js";
import { renderScene } from "../render/renderer.js";

export class GameEngine {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ui = ui;
    this.levelIndex = 0;
    this.state = {
      level: cloneLevel(LEVELS[0]),
      selectedPrismId: LEVELS[0].prisms[0]?.id ?? null,
      beamSegments: [],
      status: "menu",
    };
    this.lastTime = 0;
    this.rafId = null;
  }

  start() {
    this.syncUI();
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      renderScene(this.ctx, this.state, this.canvas.width, this.canvas.height);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  beginPlay() {
    if (this.state.status === "menu") {
      this.state.status = "playing";
      this.syncUI();
    }
  }

  update(dt) {
    const { level } = this.state;
    const { segments, absorbedById } = traceBeaconBeam(
      level.beacon,
      level.prisms,
      level.manometers,
      this.canvas.width,
      this.canvas.height
    );
    this.state.beamSegments = segments;

    this.updateReadouts();

    if (this.state.status !== "playing") return;

    const { allLocked, anyBurst } = updateManometers(level.manometers, absorbedById, dt);
    if (anyBurst) {
      this.state.status = "burst";
      this.syncUI();
    } else if (allLocked) {
      this.state.status = "won";
      this.syncUI();
    }
  }

  updateReadouts() {
    const primary = this.state.level.manometers[0];
    if (primary && this.ui.pressureReadout) {
      const pct = Math.round((primary.pressure / primary.criticalMax) * 100);
      this.ui.pressureReadout.textContent = `P: ${pct}%`;
    }
    if (this.ui.prismReadout) {
      this.ui.prismReadout.textContent = `Prism: ${this.state.selectedPrismId ?? "none"}`;
    }
  }

  rotateSelected(deltaRad) {
    if (this.state.status !== "playing") return;
    const prism = this.state.level.prisms.find((p) => p.id === this.state.selectedPrismId);
    if (prism) {
      prism.angle += deltaRad;
    }
  }

  selectOrAimAt(x, y) {
    if (this.state.status !== "playing") return;
    for (const prism of this.state.level.prisms) {
      const dist = Math.hypot(x - prism.x, y - prism.y);
      if (dist <= prism.radius + 14) {
        this.state.selectedPrismId = prism.id;
        return;
      }
    }
    const prism = this.state.level.prisms.find((p) => p.id === this.state.selectedPrismId);
    if (prism) {
      prism.angle = Math.atan2(y - prism.y, x - prism.x);
    }
  }

  resetLevel() {
    const base = LEVELS[this.levelIndex];
    this.state.level = cloneLevel(base);
    this.state.selectedPrismId = base.prisms[0]?.id ?? null;
    this.state.status = "playing";
    this.syncUI();
  }

  nextLevel() {
    this.levelIndex = (this.levelIndex + 1) % LEVELS.length;
    this.resetLevel();
  }

  syncUI() {
    this.ui.chamberLabel.textContent = this.state.level.name;
    this.ui.nextBtn.hidden = this.state.status !== "won";

    this.ui.startOverlay.hidden = this.state.status !== "menu";
    this.ui.winOverlay.hidden = this.state.status !== "won";
    this.ui.burstOverlay.hidden = this.state.status !== "burst";

    this.ui.statusLabel.classList.remove("ok", "danger");
    if (this.state.status === "won") {
      this.ui.statusLabel.textContent = "Beacon Ignited!";
      this.ui.statusLabel.classList.add("ok");
    } else if (this.state.status === "burst") {
      this.ui.statusLabel.textContent = "Valve Burst";
      this.ui.statusLabel.classList.add("danger");
    } else if (this.state.status === "menu") {
      this.ui.statusLabel.textContent = "Ready";
    } else {
      this.ui.statusLabel.textContent = "Align Beam";
    }
  }
}
