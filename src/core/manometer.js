/**
 * Updates each U-tube manometer using the first-order optical pressure model:
 *   dP/dt = kIn * intensity - kLeak * P
 * Also computes normalized fluid heights for the two connected columns:
 *   leftLevel  (drops as pressure rises)
 *   rightLevel (rises as pressure rises)
 */
export function updateManometers(manometers, absorbedById, dt) {
  let allLocked = manometers.length > 0;
  let anyBurst = false;

  for (const m of manometers) {
    const intensity = absorbedById.get(m.id) ?? 0;
    const dP = m.kIn * intensity - m.kLeak * m.pressure;
    m.pressure = Math.max(0, m.pressure + dP * dt);
    m.lit = intensity > 0.01;

    // Two-column differential levels (equilibrium = 0.5 / 0.5)
    const ratio = Math.min(1, m.pressure / m.criticalMax);
    const delta = ratio * 0.42;
    m.leftLevel = Math.max(0.08, 0.5 - delta);
    m.rightLevel = Math.min(0.92, 0.5 + delta);

    if (m.pressure >= m.criticalMax) {
      m.state = "burst";
      m.lockProgress = 0;
      anyBurst = true;
      allLocked = false;
      continue;
    }

    const inBand = m.pressure >= m.targetMin && m.pressure <= m.targetMax;
    if (inBand) {
      m.state = "balanced";
      m.lockProgress = Math.min(1, m.lockProgress + dt / m.holdTime);
    } else {
      m.state = m.pressure > m.targetMax ? "high" : "low";
      m.lockProgress = Math.max(0, m.lockProgress - (dt / m.holdTime) * 0.65);
    }

    if (m.lockProgress < 1) {
      allLocked = false;
    }
  }

  return { allLocked, anyBurst };
}

/**
 * Updates linked pressure tanks so their fill levels and statuses
 * dynamically track the primary manometer's pressure condition.
 */
export function updateLinkedTanks(tanks, manometers, dt) {
  if (!tanks || tanks.length === 0 || !manometers || manometers.length === 0) return;

  const primary = manometers[0];
  const ratio = Math.max(0.05, Math.min(1, primary.pressure / primary.criticalMax));

  for (const tank of tanks) {
    const targetFill =
      tank.label === "OIL"
        ? Math.max(0.15, 0.85 - ratio * 0.45) // fuel drains as pressure rises
        : ratio; // AIR / RES tanks fill with manometer pressure

    const rate = 2.4 * dt;
    tank.fill += (targetFill - tank.fill) * Math.min(1, rate);
    tank.state = primary.state;
  }
}
