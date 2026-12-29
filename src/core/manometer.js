/**
 * Checks whether a manometer's pressure is within its target balanced band.
 */
export function isPressureBalanced(m) {
  return m.pressure >= m.targetMin && m.pressure <= m.targetMax && m.pressure < m.criticalMax;
}

/**
 * Equalizes pressure across connected U-tube manometers toward their shared mean
 * when more than one manometer exists in the chamber.
 */
export function equalizePressure(manometers, dt, rate = 0.6) {
  if (!manometers || manometers.length < 2) return;

  const avg = manometers.reduce((sum, m) => sum + m.pressure, 0) / manometers.length;
  for (const m of manometers) {
    if (m.state === "burst") continue;
    const transfer = (avg - m.pressure) * rate * dt;
    m.pressure = Math.max(0, m.pressure + transfer);
  }
}

/**
 * Updates each U-tube manometer using the first-order optical pressure model:
 *   dP/dt = kIn * intensity - kLeak * P
 * Smoothly equalizes the two connected column levels (leftLevel, rightLevel)
 * and checks whether pressure is balanced inside the target band.
 */
export function updateManometers(manometers, absorbedById, dt) {
  let allLocked = manometers.length > 0;
  let allBalanced = manometers.length > 0;
  let anyDanger = false;
  let anyBurst = false;

  for (const m of manometers) {
    const intensity = absorbedById.get(m.id) ?? 0;
    let dP = m.kIn * intensity - m.kLeak * m.pressure;

    // Automatic safety relief valve bleeds excess pressure above targetMax
    // to help prevent sudden pressure blowouts while unstable.
    if (m.pressure > m.targetMax) {
      dP -= (m.pressure - m.targetMax) * 0.55;
    }

    m.pressure = Math.max(0, m.pressure + dP * dt);
    m.lit = intensity > 0.01;
  }

  // Equalize pressure across connected manometers in the chamber
  equalizePressure(manometers, dt);

  for (const m of manometers) {
    // Target two-column differential levels (equilibrium = 0.5 / 0.5)
    const ratio = Math.min(1, m.pressure / m.criticalMax);
    const delta = ratio * 0.42;
    const targetLeft = Math.max(0.08, 0.5 - delta);
    const targetRight = Math.min(0.92, 0.5 + delta);

    // Smoothly equalize U-tube fluid columns toward target levels
    const currentLeft = m.leftLevel ?? 0.5;
    const currentRight = m.rightLevel ?? 0.5;
    const lerp = Math.min(1, dt * 6);
    m.leftLevel = currentLeft + (targetLeft - currentLeft) * lerp;
    m.rightLevel = currentRight + (targetRight - currentRight) * lerp;

    const targetMid = (m.targetMin + m.targetMax) / 2;
    const warningThreshold = m.targetMax + (m.criticalMax - m.targetMax) * 0.35;
    m.balanceError = m.pressure - targetMid;
    m.reliefActive = m.pressure > m.targetMax && m.pressure < m.criticalMax;

    if (m.pressure >= m.criticalMax) {
      m.state = "burst";
      m.balanced = false;
      m.danger = true;
      m.lockProgress = 0;
      anyDanger = true;
      anyBurst = true;
      allBalanced = false;
      allLocked = false;
      continue;
    }

    const balanced = isPressureBalanced(m);
    m.balanced = balanced;
    m.danger = m.pressure >= warningThreshold;

    if (m.danger) {
      m.state = "warning";
      m.lockProgress = Math.max(0, m.lockProgress - (dt / m.holdTime) * 1.1);
      anyDanger = true;
      allBalanced = false;
    } else if (balanced) {
      m.state = "balanced";
      m.lockProgress = Math.min(1, m.lockProgress + dt / m.holdTime);
    } else {
      m.state = m.pressure > m.targetMax ? "high" : "low";
      m.lockProgress = Math.max(0, m.lockProgress - (dt / m.holdTime) * 0.65);
      allBalanced = false;
    }

    if (m.lockProgress < 1) {
      allLocked = false;
    }
  }

  return { allBalanced, allLocked, anyDanger, anyBurst };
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
        : ratio; // AIR / AUX / RES tanks fill with manometer pressure

    const rate = 2.4 * dt;
    tank.fill += (targetFill - tank.fill) * Math.min(1, rate);

    // Tank safety relief vent: prevent pressure blowouts in linked tanks
    if (tank.fill > 0.92) {
      tank.fill = 0.92;
      tank.reliefActive = true;
    } else {
      tank.reliefActive = false;
    }

    tank.state = primary.state === "burst" ? "warning" : primary.state;
  }
}
