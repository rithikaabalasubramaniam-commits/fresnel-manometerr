export const LEVELS = [
  {
    id: 1,
    name: "Chamber I",
    beacon: { x: 110, y: 270, angle: 0, intensity: 1.0, color: "#ffbe55" },
    prisms: [
      { id: "p1", x: 430, y: 270, radius: 28, angle: -0.65, gain: 1.15 },
    ],
    manometers: [
      {
        id: "m1",
        label: "A",
        x: 760,
        y: 165,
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
    beacon: { x: 100, y: 400, angle: 0, intensity: 1.0, color: "#57e2ff" },
    prisms: [
      { id: "p1", x: 340, y: 400, radius: 28, angle: -1.15, gain: 1.1 },
      { id: "p2", x: 455, y: 155, radius: 28, angle: 0.55, gain: 1.12 },
    ],
    manometers: [
      {
        id: "m1",
        label: "B",
        x: 790,
        y: 255,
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
    prisms: level.prisms.map((p) => ({ ...p })),
    manometers: level.manometers.map((m) => ({ ...m })),
  };
}
