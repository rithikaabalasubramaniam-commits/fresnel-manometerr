/**
 * Updates each manometer using the first-order optical pressure model:
 *   dP/dt = kIn * intensity - kLeak * P
 */
export function updateManometers(manometers, absorbedById, dt) {
  let allLocked = manometers.length > 0;
  let anyBurst = false;

  for (const m of manometers) {
    const intensity = absorbedById.get(m.id) ?? 0;
    const dP = m.kIn * intensity - m.kLeak * m.pressure;
    m.pressure = Math.max(0, m.pressure + dP * dt);
    m.lit = intensity > 0.01;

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
