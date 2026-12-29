import { findPolarityMatches, traceBeaconBeam } from "./optics.js";
import { updateLinkedTanks, updateManometers } from "./manometer.js";
import { cloneLevel, LEVELS } from "../levels/levels.js";
import { renderScene } from "../render/renderer.js";

export class GameEngine {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ui = ui;
    this.levelIndex = 0;
    this.unlockedLevel = this.loadUnlockedLevel();
    this.state = {
      level: cloneLevel(LEVELS[0]),
      selectedPrismId: LEVELS[0].prisms[0]?.id ?? null,
      beamSegments: [],
      polarityLinks: [],
      bridgeProgress: new Map(),
      beaconState: "STANDBY",
      status: "menu",
    };
    this.lastTime = 0;
    this.rafId = null;
    this._lastPressureText = "";
    this._lastPrismText = "";
    this._lastUiKey = "";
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
    const baseBeacon = level.beacon;
    let activeBeacon = baseBeacon;

    // Active sea fog refraction bands modulate beam intensity and drift slightly
    // in challenge chambers, requiring faster block repositioning.
    if (level.fogEnabled && level.refractionChallenge && this.state.status === "playing") {
      const t = performance.now() / 1000;
      const wave = Math.sin(t * 1.45);
      activeBeacon = {
        ...baseBeacon,
        intensity: Math.max(0.75, Math.min(1.28, baseBeacon.intensity + wave * 0.22)),
        angle: baseBeacon.angle + Math.sin(t * 0.9) * 0.06,
      };
    }

    const { segments, absorbedById } = traceBeaconBeam(
      activeBeacon,
      level.prisms,
      level.manometers,
      this.canvas.width,
      this.canvas.height
    );
    this.state.beamSegments = segments;
    const rawLinks = findPolarityMatches(level.prisms);
    const activeKeys = new Set();
    const bridges = rawLinks.map((link) => {
      activeKeys.add(link.key);
      const prev = this.state.bridgeProgress.get(link.key) ?? 0;
      const next = Math.min(1, prev + dt / 1.2);
      this.state.bridgeProgress.set(link.key, next);
      return { ...link, progress: next, stable: next >= 1 };
    });
    for (const key of this.state.bridgeProgress.keys()) {
      if (!activeKeys.has(key)) {
        this.state.bridgeProgress.delete(key);
      }
    }
    this.state.polarityLinks = bridges;
    this.state.stableBridgeCount = bridges.filter((b) => b.stable).length;
    this.state.allBridgesConnected =
      bridges.length > 0 && this.state.stableBridgeCount === bridges.length;

    this.updateReadouts();

    if (this.state.status !== "playing") return;

    const { allBalanced, allLocked, anyDanger, anyBurst } = updateManometers(level.manometers, absorbedById, dt);
    updateLinkedTanks(level.tanks, level.manometers, dt);
    this.state.pressureWarning = anyDanger;
    this.state.equalized = this.isPressureEqualized(level.manometers);
    this.state.beaconState = this.getBeaconState();
    if (anyBurst) {
      this.state.status = "burst";
      this.state.beaconState = "OFFLINE";
      this.syncUI();
    } else if (allLocked && allBalanced && this.state.equalized) {
      this.state.status = "won";
      this.state.beaconState = "IGNITED";
      this.unlockNextLevel();
      this.syncUI();
    } else {
      this.syncUI();
    }
  }

  isPressureEqualized(manometers, tolerance = 0.12) {
    if (!manometers || manometers.length < 2) return true;
    const pressures = manometers.map((m) => m.pressure);
    return Math.max(...pressures) - Math.min(...pressures) <= tolerance;
  }

  getBeaconState() {
    if (this.state.status === "won") return "IGNITED";
    if (this.state.status === "burst") return "OFFLINE";
    if (this.state.pressureWarning) return "WARNING";
    const { manometers, prisms } = this.state.level;
    if (manometers.length > 0 && manometers.every((m) => m.balanced)) return "STABLE";
    const anyLit = prisms.some((p) => p.state === "lit");
    const anyBridge = (this.state.polarityLinks ?? []).length > 0;
    if (anyLit || anyBridge) return "CHARGING";
    return "STANDBY";
  }

  updateReadouts() {
    const primary = this.state.level.manometers[0];
    if (primary && this.ui.pressureReadout) {
      const pct = Math.round((primary.pressure / primary.criticalMax) * 100);
      const bridges = this.state.stableBridgeCount ?? 0;
      const text = bridges > 0 ? `P: ${pct}% · B:${bridges}` : `P: ${pct}%`;
      if (text !== this._lastPressureText) {
        this._lastPressureText = text;
        this.ui.pressureReadout.textContent = text;
      }
    }
    if (this.ui.prismReadout) {
      const text = `Prism: ${this.state.selectedPrismId ?? "none"}`;
      if (text !== this._lastPrismText) {
        this._lastPrismText = text;
        this.ui.prismReadout.textContent = text;
      }
    }
  }

  rotateSelected(deltaRad) {
    if (this.state.status !== "playing") return;
    const prism = this.getSelectedPrism();
    if (prism) {
      prism.angle += deltaRad;
    }
  }

  getSelectedPrism() {
    return this.state.level.prisms.find((p) => p.id === this.state.selectedPrismId) ?? null;
  }

  cycleSelectedPrism() {
    const prisms = this.state.level.prisms;
    if (prisms.length === 0) return;
    const idx = prisms.findIndex((p) => p.id === this.state.selectedPrismId);
    this.state.selectedPrismId = prisms[(idx + 1) % prisms.length].id;
    this.updateReadouts();
  }

  findPrismAt(x, y) {
    for (const prism of this.state.level.prisms) {
      const dist = Math.hypot(x - prism.x, y - prism.y);
      if (dist <= prism.radius + 14) {
        return prism;
      }
    }
    return null;
  }

  selectPrism(id) {
    this.state.selectedPrismId = id;
    this.updateReadouts();
  }

  canPlacePrism(prism, x, y) {
    const pad = prism.radius + 16;
    if (
      x < pad ||
      x > this.canvas.width - pad ||
      y < pad ||
      y > this.canvas.height - pad
    ) {
      return false;
    }

    const minGap = 12;
    const { beacon, prisms, manometers, tanks = [] } = this.state.level;

    // Prevent overlapping the beacon
    if (Math.hypot(x - beacon.x, y - beacon.y) < prism.radius + 26 + minGap) {
      return false;
    }

    // Prevent overlapping other prisms
    for (const other of prisms) {
      if (other.id === prism.id) continue;
      if (Math.hypot(x - other.x, y - other.y) < prism.radius + other.radius + minGap) {
        return false;
      }
    }

    // Prevent overlapping manometer receivers
    for (const m of manometers) {
      if (Math.hypot(x - m.x, y - m.y) < prism.radius + m.receiverRadius + minGap) {
        return false;
      }
    }

    // Prevent overlapping lighthouse supply tanks
    for (const t of tanks) {
      const nearestX = Math.max(t.x - t.w / 2, Math.min(x, t.x + t.w / 2));
      const nearestY = Math.max(t.y - t.h / 2, Math.min(y, t.y + t.h / 2));
      if (Math.hypot(x - nearestX, y - nearestY) < prism.radius + minGap) {
        return false;
      }
    }

    return true;
  }

  moveSelectedTo(x, y) {
    if (this.state.status !== "playing") return false;
    const prism = this.getSelectedPrism();
    if (!prism) return false;

    const pad = prism.radius + 16;
    const clampedX = Math.max(pad, Math.min(this.canvas.width - pad, x));
    const clampedY = Math.max(pad, Math.min(this.canvas.height - pad, y));

    if (this.canPlacePrism(prism, clampedX, clampedY)) {
      prism.x = clampedX;
      prism.y = clampedY;
      return true;
    }
    return false;
  }

  moveSelectedBy(dx, dy) {
    const prism = this.getSelectedPrism();
    if (!prism) return;
    this.moveSelectedTo(prism.x + dx, prism.y + dy);
  }

  aimSelectedAt(x, y) {
    if (this.state.status !== "playing") return;
    const prism = this.getSelectedPrism();
    if (prism) {
      prism.angle = Math.atan2(y - prism.y, x - prism.x);
    }
  }

  selectOrAimAt(x, y) {
    if (this.state.status !== "playing") return;
    const hit = this.findPrismAt(x, y);
    if (hit) {
      this.selectPrism(hit.id);
      return;
    }
    this.aimSelectedAt(x, y);
  }

  resetLevel() {
    const base = LEVELS[this.levelIndex];
    this.state.level = cloneLevel(base);
    this.state.selectedPrismId = base.prisms[0]?.id ?? null;
    this.state.bridgeProgress = new Map();
    this.state.polarityLinks = [];
    this.state.status = "playing";
    this.syncUI();
  }

  nextLevel() {
    this.levelIndex = (this.levelIndex + 1) % LEVELS.length;
    this.resetLevel();
  }

  selectLevel(index) {
    if (index < 0 || index >= LEVELS.length || index > this.unlockedLevel) return;
    this.levelIndex = index;
    this.resetLevel();
  }

  loadUnlockedLevel() {
    try {
      const saved = Number(localStorage.getItem("fresnel_unlocked_level"));
      return Number.isFinite(saved) ? Math.max(0, Math.min(LEVELS.length - 1, saved)) : 0;
    } catch {
      return 0;
    }
  }

  unlockNextLevel() {
    if (this.levelIndex < LEVELS.length - 1 && this.levelIndex + 1 > this.unlockedLevel) {
      this.unlockedLevel = this.levelIndex + 1;
      try {
        localStorage.setItem("fresnel_unlocked_level", String(this.unlockedLevel));
      } catch {
        // ignore storage errors
      }
    }
  }

  syncUI() {
    const uiKey = `${this.levelIndex}|${this.state.status}|${this.state.pressureWarning}|${this.state.beaconState}`;
    if (uiKey === this._lastUiKey) return;
    this._lastUiKey = uiKey;

    const isFinalLevel = this.levelIndex === LEVELS.length - 1;
    this.ui.chamberLabel.textContent = `L${this.levelIndex + 1}/${LEVELS.length} · ${this.state.level.name}`;
    this.ui.nextBtn.hidden = this.state.status !== "won" || isFinalLevel;
    if (this.ui.overlayNextBtn) {
      this.ui.overlayNextBtn.hidden = isFinalLevel;
    }

    this.ui.startOverlay.hidden = this.state.status !== "menu";
    this.ui.winOverlay.hidden = this.state.status !== "won";
    this.ui.burstOverlay.hidden = this.state.status !== "burst";

    this.ui.statusLabel.classList.remove("ok", "danger");
    if (this.state.status === "won") {
      this.ui.statusLabel.textContent = isFinalLevel ? "Master Beacon Ignited!" : "Beacon Ignited!";
      this.ui.statusLabel.classList.add("ok");
      if (this.ui.winTitle && this.ui.winMessage) {
        if (isFinalLevel) {
          this.ui.winTitle.textContent = "Master Beacon Ignited!";
          this.ui.winMessage.textContent =
            "Congratulations! You mastered pressure equalization, opposite-polarity bridges, linked tanks, and sea fog refraction across all 5 chambers.";
        } else if (this.levelIndex === 0) {
          this.ui.winTitle.textContent = "Level 1 Complete!";
          this.ui.winMessage.textContent =
            "Both manometer nodes equalized inside the target pressure band. Chamber I is now unlocked.";
        } else {
          this.ui.winTitle.textContent = "Chamber Locked";
          this.ui.winMessage.textContent =
            "The manometer stabilized inside the target pressure band. Next chamber unlocked!";
        }
      }
    } else if (this.state.status === "burst") {
      this.ui.statusLabel.textContent = "Valve Burst — Retry";
      this.ui.statusLabel.classList.add("danger");
    } else if (this.state.status === "menu") {
      this.ui.statusLabel.textContent = "Ready";
    } else if (this.state.pressureWarning) {
      this.ui.statusLabel.textContent = "⚠ Unstable Pressure";
      this.ui.statusLabel.classList.add("danger");
    } else if (this.state.beaconState === "STABLE") {
      this.ui.statusLabel.textContent = "Balanced — Hold!";
      this.ui.statusLabel.classList.add("ok");
    } else {
      this.ui.statusLabel.textContent = "Align Beam";
    }
  }
}
