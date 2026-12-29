export const LEVELS = [
  {
    id: 1,
    name: "Chamber I",
    beacon: { x: 110, y: 270, angle: 0, intensity: 1.0, polarity: "positive", color: "#ffbe55" },
    tanks: [
      { id: "t1", label: "OIL", x: 110, y: 405, w: 68, h: 96, fill: 0.72, color: "#e0b462" },
      { id: "t2", label: "AIR", x: 845, y: 405, w: 68, h: 96, fill: 0.54, color: "#57e2ff" },
    ],
    prisms: [
      { id: "p1", x: 430, y: 270, radius: 28, angle: -0.58, gain: 1.15, polarity: "positive", state: "idle" },
      { id: "p2", x: 430, y: 120, radius: 26, angle: 0.3, gain: 1.12, polarity: "negative", state: "idle" },
    ],
    manometers: [
      {
        id: "m1",
        label: "A",
        x: 755,
        y: 180,
        receiverRadius: 24,
        kIn: 0.34,
        kLeak: 0.42,
        targetMin: 0.62,
        targetMax: 0.96,
        criticalMax: 1.2,
        holdTime: 2.2,
        pressure: 0,
        lockProgress: 0,
        state: "low",
        lit: false,
      },
    ],
  },
  {
    id: 2,
    name: "Chamber II",
    beacon: { x: 110, y: 390, angle: 0, intensity: 1.0, polarity: "negative", color: "#57e2ff" },
    tanks: [
      { id: "t1", label: "OIL", x: 110, y: 170, w: 68, h: 96, fill: 0.66, color: "#e0b462" },
      { id: "t2", label: "RES", x: 640, y: 420, w: 68, h: 92, fill: 0.45, color: "#5be49b" },
      { id: "t3", label: "AIR", x: 845, y: 420, w: 68, h: 92, fill: 0.62, color: "#57e2ff" },
    ],
    prisms: [
      { id: "p1", x: 345, y: 390, radius: 28, angle: -1.15, gain: 1.1, polarity: "positive", state: "idle" },
      { id: "p2", x: 465, y: 165, radius: 28, angle: 0.48, gain: 1.12, polarity: "negative", state: "idle" },
    ],
    manometers: [
      {
        id: "m1",
        label: "B",
        x: 775,
        y: 235,
        receiverRadius: 24,
        kIn: 0.32,
        kLeak: 0.4,
        targetMin: 0.66,
        targetMax: 1.02,
        criticalMax: 1.22,
        holdTime: 2.5,
        pressure: 0,
        lockProgress: 0,
        state: "low",
        lit: false,
      },
    ],
  },
];

export function cloneLevel(level) {
  return {
    ...level,
    beacon: { ...level.beacon },
    tanks: (level.tanks ?? []).map((t) => ({ ...t })),
    prisms: level.prisms.map((p) => ({ ...p })),
    manometers: level.manometers.map((m) => ({ ...m })),
  };
}
