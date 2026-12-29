const EPSILON = 1e-4;
const MAX_BOUNCES = 8;

function rayCircleIntersection(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  let disc = b * b - 4 * c;
  if (disc < 0) return null;

  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / 2;
  const t2 = (-b + disc) / 2;
  if (t1 > EPSILON) return t1;
  if (t2 > EPSILON) return t2;
  return null;
}

function rayBoundsDistance(ox, oy, dx, dy, width, height) {
  let minT = Infinity;
  if (dx > EPSILON) minT = Math.min(minT, (width - ox) / dx);
  if (dx < -EPSILON) minT = Math.min(minT, -ox / dx);
  if (dy > EPSILON) minT = Math.min(minT, (height - oy) / dy);
  if (dy < -EPSILON) minT = Math.min(minT, -oy / dy);
  return minT === Infinity ? 1200 : minT;
}

/**
 * Traces the beacon light beam through rotatable Fresnel prisms
 * until it hits a manometer receiver or leaves the chamber.
 */
export function traceBeaconBeam(beacon, prisms, manometers, width, height) {
  const segments = [];
  const absorbedById = new Map();
  for (const m of manometers) {
    absorbedById.set(m.id, 0);
  }

  let ox = beacon.x;
  let oy = beacon.y;
  let dx = Math.cos(beacon.angle);
  let dy = Math.sin(beacon.angle);
  let intensity = beacon.intensity ?? 1.0;
  let lastHitId = null;

  for (let bounce = 0; bounce < MAX_BOUNCES; bounce += 1) {
    let closestT = rayBoundsDistance(ox, oy, dx, dy, width, height);
    let hitType = "bounds";
    let hitObj = null;

    for (const prism of prisms) {
      if (prism.id === lastHitId) continue;
      const t = rayCircleIntersection(ox, oy, dx, dy, prism.x, prism.y, prism.radius);
      if (t !== null && t < closestT) {
        closestT = t;
        hitType = "prism";
        hitObj = prism;
      }
    }

    for (const m of manometers) {
      const t = rayCircleIntersection(ox, oy, dx, dy, m.x, m.y, m.receiverRadius);
      if (t !== null && t < closestT) {
        closestT = t;
        hitType = "manometer";
        hitObj = m;
      }
    }

    const ex = ox + dx * closestT;
    const ey = oy + dy * closestT;
    segments.push({ x1: ox, y1: oy, x2: ex, y2: ey, intensity, color: beacon.color });

    if (hitType === "manometer" && hitObj) {
      absorbedById.set(hitObj.id, absorbedById.get(hitObj.id) + intensity);
      break;
    }

    if (hitType === "prism" && hitObj) {
      lastHitId = hitObj.id;
      ox = hitObj.x;
      oy = hitObj.y;
      dx = Math.cos(hitObj.angle);
      dy = Math.sin(hitObj.angle);
      intensity = Math.min(2.0, intensity * (hitObj.gain ?? 1.0));
      continue;
    }

    break;
  }

  return { segments, absorbedById };
}
