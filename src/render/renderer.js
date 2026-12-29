const STARS = [
  [80, 48, 1.3], [160, 92, 1.0], [250, 42, 1.5], [340, 110, 0.9],
  [460, 56, 1.2], [590, 84, 1.1], [700, 38, 1.4], [820, 74, 1.0],
  [900, 120, 1.2], [120, 145, 0.8], [640, 132, 0.9], [770, 148, 1.0],
];

export function renderScene(ctx, state, width, height) {
  const time = performance.now() / 1000;
  const beaconState = state.beaconState ?? "STANDBY";

  ctx.clearRect(0, 0, width, height);
  drawCoastalBackground(ctx, width, height);
  drawGrid(ctx, width, height);
  drawRefractionBands(ctx, width, height, time, beaconState);
  drawPipes(ctx, state.level);
  drawTanks(ctx, state.level.tanks ?? []);
  drawPolarityLinks(ctx, state.polarityLinks ?? []);
  drawBeams(ctx, state.beamSegments);
  drawBeacon(ctx, state.level.beacon, beaconState);

  for (const prism of state.level.prisms) {
    drawPrism(ctx, prism, prism.id === state.selectedPrismId);
  }

  for (const m of state.level.manometers) {
    drawManometer(ctx, m);
  }

  if (state.level.fogEnabled !== false) {
    drawSeaFog(ctx, width, height, time, beaconState);
  }
}

function drawCoastalBackground(ctx, width, height) {
  const horizonY = height * 0.64;

  // Twilight coastal sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, "#05101b");
  sky.addColorStop(0.55, "#0d263b");
  sky.addColorStop(1, "#18394f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizonY);

  // Subtle stars
  ctx.fillStyle = "rgba(232, 244, 255, 0.55)";
  for (const [x, y, r] of STARS) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint lighthouse horizon glow
  const glow = ctx.createRadialGradient(135, horizonY - 96, 6, 135, horizonY - 96, 220);
  glow.addColorStop(0, "rgba(255, 206, 117, 0.24)");
  glow.addColorStop(1, "rgba(255, 206, 117, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Ocean surface
  const sea = ctx.createLinearGradient(0, horizonY, 0, height);
  sea.addColorStop(0, "#0d2c40");
  sea.addColorStop(1, "#040d15");
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Moonlit wave ripples
  ctx.strokeStyle = "rgba(130, 198, 232, 0.14)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i += 1) {
    const wy = horizonY + 18 + i * 28;
    const wx = 80 + i * 35;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + 140 + (i % 2) * 50, wy);
    ctx.stroke();
  }

  // Distant cliff & headland silhouette
  ctx.fillStyle = "#081722";
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 16);
  ctx.lineTo(0, horizonY - 38);
  ctx.lineTo(95, horizonY - 46);
  ctx.lineTo(175, horizonY - 32);
  ctx.lineTo(245, horizonY + 16);
  ctx.closePath();
  ctx.fill();

  // Lighthouse tower silhouette
  ctx.fillStyle = "#0b1c29";
  ctx.beginPath();
  ctx.moveTo(120, horizonY - 42);
  ctx.lineTo(127, horizonY - 102);
  ctx.lineTo(143, horizonY - 102);
  ctx.lineTo(150, horizonY - 42);
  ctx.closePath();
  ctx.fill();

  // Lantern room & cap
  ctx.fillStyle = "rgba(255, 204, 112, 0.72)";
  ctx.fillRect(128, horizonY - 112, 14, 10);
  ctx.fillStyle = "#08141e";
  ctx.beginPath();
  ctx.moveTo(125, horizonY - 112);
  ctx.lineTo(135, horizonY - 122);
  ctx.lineTo(145, horizonY - 112);
  ctx.closePath();
  ctx.fill();

  // Distant rocky islet on the right
  ctx.fillStyle = "#07141f";
  ctx.beginPath();
  ctx.moveTo(740, horizonY + 6);
  ctx.quadraticCurveTo(835, horizonY - 34, 960, horizonY - 8);
  ctx.lineTo(960, horizonY + 6);
  ctx.closePath();
  ctx.fill();
}

function drawGrid(ctx, width, height) {
  ctx.strokeStyle = "rgba(180, 215, 235, 0.06)";
  ctx.lineWidth = 1;
  const step = 40;
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
}

function drawBeams(ctx, segments) {
  for (const seg of segments) {
    ctx.save();
    ctx.strokeStyle = seg.color;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 10 + seg.intensity * 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();

    ctx.globalAlpha = 0.96;
    ctx.lineWidth = 2.5 + seg.intensity * 1.5;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBeacon(ctx, beacon, beaconState = "STANDBY") {
  const stateColors = {
    IGNITED: "#5be49b",
    STABLE: "#5be49b",
    CHARGING: "#ffbe55",
    WARNING: "#ff6b6b",
    OFFLINE: "#ff6b6b",
    STANDBY: "#8ea6b8",
  };
  const accent = stateColors[beaconState] ?? beacon.color;

  ctx.save();
  ctx.translate(beacon.x, beacon.y);

  // Volumetric lighthouse lens sweep cone when active
  if (beaconState === "IGNITED" || beaconState === "STABLE" || beaconState === "CHARGING") {
    ctx.save();
    ctx.rotate(beacon.angle);
    const cone = ctx.createLinearGradient(0, 0, 140, 0);
    cone.addColorStop(0, beaconState === "IGNITED" ? "rgba(91, 228, 155, 0.34)" : "rgba(255, 190, 85, 0.22)");
    cone.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(14, -10);
    ctx.lineTo(140, -52);
    ctx.lineTo(140, 52);
    ctx.lineTo(14, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Stepped Fresnel lens outer rings
  ctx.fillStyle = "#172a3a";
  ctx.strokeStyle = "#e0b462";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Inner lantern core
  ctx.rotate(beacon.angle);
  ctx.fillStyle = beaconState === "OFFLINE" ? "#3b2428" : accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = beaconState === "IGNITED" ? 28 : 16;
  ctx.beginPath();
  ctx.arc(8, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Operating state badge below the beacon
  ctx.save();
  ctx.translate(beacon.x, beacon.y + 42);
  ctx.fillStyle = "rgba(8, 22, 33, 0.9)";
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-38, -9, 76, 18, 9);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = "700 9px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(beaconState, 0, 0);
  ctx.restore();
}

function drawPrism(ctx, prism, isSelected) {
  const isPos = (prism.polarity ?? "positive") === "positive";
  const polarityColor = isPos ? "#ffbe55" : "#57e2ff";
  const isLit = prism.state === "lit";

  ctx.save();
  ctx.translate(prism.x, prism.y);

  // Active glow when lit by beacon beam
  if (isLit) {
    const aura = ctx.createRadialGradient(0, 0, prism.radius * 0.3, 0, 0, prism.radius + 20);
    aura.addColorStop(0, isPos ? "rgba(255, 190, 85, 0.38)" : "rgba(87, 226, 255, 0.38)");
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, prism.radius + 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass gimbal ring (highlighted when selected)
  ctx.strokeStyle = isSelected ? "#ffffff" : polarityColor;
  ctx.globalAlpha = isSelected ? 0.95 : isLit ? 0.85 : 0.45;
  ctx.lineWidth = isSelected ? 3 : 2;
  ctx.beginPath();
  ctx.arc(0, 0, prism.radius + 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.rotate(prism.angle);

  // Stepped Fresnel glass rings
  ctx.fillStyle = isPos
    ? isLit ? "rgba(255, 190, 85, 0.28)" : "rgba(255, 190, 85, 0.1)"
    : isLit ? "rgba(87, 226, 255, 0.28)" : "rgba(87, 226, 255, 0.1)";
  ctx.strokeStyle = polarityColor;
  ctx.lineWidth = isLit ? 2.2 : 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, prism.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, prism.radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  // Exit direction pointer
  ctx.strokeStyle = polarityColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(prism.radius + 14, 0);
  ctx.stroke();

  ctx.fillStyle = polarityColor;
  ctx.beginPath();
  ctx.moveTo(prism.radius + 20, 0);
  ctx.lineTo(prism.radius + 10, -6);
  ctx.lineTo(prism.radius + 10, 6);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Upright polarity badge & block state label
  ctx.save();
  ctx.translate(prism.x, prism.y);
  ctx.fillStyle = "#ecf4f8";
  ctx.font = "700 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(isPos ? "+" : "−", 0, 1);

  const stateText = isSelected ? `${prism.state.toUpperCase()} · SEL` : prism.state.toUpperCase();
  ctx.font = "600 10px system-ui, sans-serif";
  ctx.fillStyle = isLit ? polarityColor : "#93afc4";
  ctx.fillText(stateText, 0, prism.radius + 19);
  ctx.restore();
}

function drawManometer(ctx, m) {
  ctx.save();
  ctx.translate(m.x, m.y);

  // Receiver lens
  ctx.fillStyle = m.lit ? "rgba(91, 228, 155, 0.28)" : "rgba(255, 255, 255, 0.08)";
  ctx.strokeStyle =
    m.state === "burst" ? "#ff6b6b" : m.state === "balanced" ? "#5be49b" : "#e0b462";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, m.receiverRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ecf4f8";
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(m.label, 0, 0);

  // U-tube geometry (two connected vertical columns + curved bottom bend)
  const colW = 16;
  const colH = 104;
  const gap = 22;
  const leftX = 38;
  const rightX = leftX + colW + gap;
  const topY = -58;
  const bottomY = topY + colH;
  const bendCenterX = leftX + colW + gap / 2;
  const outerR = colW + gap / 2;
  const innerR = gap / 2;

  const fluidColor =
    m.state === "burst" ? "#ff6b6b" : m.state === "balanced" ? "#5be49b" : "#ffbe55";

  const leftLevel = m.leftLevel ?? 0.5;
  const rightLevel = m.rightLevel ?? 0.5;
  const leftFillY = topY + colH * (1 - leftLevel);
  const rightFillY = topY + colH * (1 - rightLevel);

  // Dark glass interior
  ctx.fillStyle = "rgba(8, 22, 33, 0.92)";
  ctx.beginPath();
  ctx.moveTo(leftX, topY);
  ctx.lineTo(leftX, bottomY);
  ctx.arc(bendCenterX, bottomY, outerR, Math.PI, 0, true);
  ctx.lineTo(rightX + colW, topY);
  ctx.lineTo(rightX, topY);
  ctx.lineTo(rightX, bottomY);
  ctx.arc(bendCenterX, bottomY, innerR, 0, Math.PI, false);
  ctx.lineTo(leftX + colW, topY);
  ctx.closePath();
  ctx.fill();

  // Continuous fluid inside both columns and bottom U-bend
  ctx.fillStyle = fluidColor;
  ctx.beginPath();
  ctx.moveTo(leftX + 2, leftFillY);
  ctx.lineTo(leftX + 2, bottomY);
  ctx.arc(bendCenterX, bottomY, outerR - 2, Math.PI, 0, true);
  ctx.lineTo(rightX + colW - 2, rightFillY);
  ctx.lineTo(rightX + 2, rightFillY);
  ctx.lineTo(rightX + 2, bottomY);
  ctx.arc(bendCenterX, bottomY, innerR + 2, 0, Math.PI, false);
  ctx.lineTo(leftX + colW - 2, leftFillY);
  ctx.closePath();
  ctx.fill();

  // Target green pressure band on right column
  const maxScale = m.criticalMax;
  const bandMinLvl = 0.5 + (m.targetMin / maxScale) * 0.42;
  const bandMaxLvl = 0.5 + (m.targetMax / maxScale) * 0.42;
  const bandTop = topY + colH * (1 - bandMaxLvl);
  const bandBottom = topY + colH * (1 - bandMinLvl);
  ctx.fillStyle = "rgba(91, 228, 155, 0.32)";
  ctx.strokeStyle = "#5be49b";
  ctx.lineWidth = 1.5;
  ctx.fillRect(rightX, bandTop, colW, bandBottom - bandTop);
  ctx.strokeRect(rightX, bandTop, colW, bandBottom - bandTop);

  // Glass brass outline
  ctx.strokeStyle = "rgba(224, 180, 98, 0.78)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, topY);
  ctx.lineTo(leftX, bottomY);
  ctx.arc(bendCenterX, bottomY, outerR, Math.PI, 0, true);
  ctx.lineTo(rightX + colW, topY);
  ctx.moveTo(leftX + colW, topY);
  ctx.lineTo(leftX + colW, bottomY);
  ctx.arc(bendCenterX, bottomY, innerR, Math.PI, 0, true);
  ctx.lineTo(rightX, topY);
  ctx.stroke();

  // Subtle brass scale ticks between columns
  ctx.strokeStyle = "rgba(224, 180, 98, 0.45)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const ty = topY + (colH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(leftX + colW + 4, ty);
    ctx.lineTo(rightX - 4, ty);
    ctx.stroke();
  }

  // Pressure % readout & lock progress bar
  const barW = colW * 2 + gap;
  const barY = bottomY + outerR + 8;
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  ctx.fillRect(leftX, barY, barW, 5);
  ctx.fillStyle = "#5be49b";
  ctx.fillRect(leftX, barY, barW * m.lockProgress, 5);

  const pct = Math.round((m.pressure / m.criticalMax) * 100);
  ctx.fillStyle = m.state === "warning" || m.state === "burst" ? "#ff6b6b" : "#ecf4f8";
  ctx.font = "600 11px system-ui, sans-serif";
  ctx.fillText(`ΔP ${pct}%`, bendCenterX, barY + 15);

  if (m.state === "warning" || m.reliefActive) {
    ctx.fillStyle = "rgba(255, 107, 107, 0.22)";
    ctx.beginPath();
    ctx.arc(0, 0, m.receiverRadius + 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ff6b6b";
    ctx.font = "700 10px system-ui, sans-serif";
    ctx.fillText(
      m.state === "warning" ? "⚠ UNSTABLE" : "RELIEF VALVE",
      bendCenterX,
      topY - 12
    );
  }

  ctx.restore();
}

function drawPipes(ctx, level) {
  const tanks = level.tanks ?? [];
  const primaryManometer = level.manometers[0];
  const pipeColor =
    primaryManometer?.state === "burst"
      ? "rgba(255, 107, 107, 0.72)"
      : primaryManometer?.state === "balanced"
        ? "rgba(91, 228, 155, 0.68)"
        : primaryManometer?.lit
          ? "rgba(255, 190, 85, 0.62)"
          : "rgba(184, 146, 78, 0.38)";

  ctx.save();
  ctx.strokeStyle = pipeColor;
  ctx.lineWidth = primaryManometer?.lit ? 6 : 5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const tank of tanks) {
    const target = tank.label === "OIL" ? level.beacon : primaryManometer;
    if (!target) continue;
    ctx.beginPath();
    ctx.moveTo(tank.x, tank.y - tank.h / 2);
    ctx.lineTo(tank.x, target.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTanks(ctx, tanks) {
  for (const tank of tanks) {
    const left = tank.x - tank.w / 2;
    const top = tank.y - tank.h / 2;
    const borderColor =
      tank.state === "burst"
        ? "#ff6b6b"
        : tank.state === "balanced"
          ? "#5be49b"
          : "rgba(224, 180, 98, 0.72)";

    ctx.save();
    // Brass tank body
    ctx.fillStyle = "rgba(9, 23, 35, 0.9)";
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(left, top, tank.w, tank.h, 10);
    ctx.fill();
    ctx.stroke();

    // Inner fluid fill
    const pad = 6;
    const innerH = tank.h - pad * 2;
    const fillH = innerH * Math.max(0, Math.min(1, tank.fill));
    ctx.fillStyle = tank.state === "burst" ? "#ff6b6b" : tank.color;
    ctx.globalAlpha = 0.62;
    ctx.beginPath();
    ctx.roundRect(left + pad, top + pad + (innerH - fillH), tank.w - pad * 2, fillH, 5);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Label & live pressure percentage
    ctx.fillStyle = "#ecf4f8";
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tank.label, tank.x, tank.y - 7);
    ctx.font = "600 10px system-ui, sans-serif";
    ctx.fillStyle = "#dcebf3";
    ctx.fillText(`${Math.round(tank.fill * 100)}%`, tank.x, tank.y + 9);

    ctx.restore();
  }
}

function drawPolarityLinks(ctx, links) {
  for (const { a, b, progress = 1, stable = false } of links) {
    const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    grad.addColorStop(0, a.polarity === "positive" ? "#ffbe55" : "#57e2ff");
    grad.addColorStop(0.5, "#5be49b");
    grad.addColorStop(1, b.polarity === "positive" ? "#ffbe55" : "#57e2ff");

    ctx.save();
    if (stable) {
      // Solid glowing stable bridge beam
      ctx.strokeStyle = "#5be49b";
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Connector anchor nodes
      ctx.fillStyle = "#5be49b";
      for (const pt of [a, b]) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Midpoint bridge status badge
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const label = stable ? "STABLE BRIDGE" : `LINKING ${Math.round(progress * 100)}%`;
    const badgeW = stable ? 96 : 86;

    ctx.fillStyle = "rgba(8, 22, 33, 0.94)";
    ctx.strokeStyle = stable ? "#5be49b" : "#e0b462";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(mx - badgeW / 2, my - 10, badgeW, 20, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = stable ? "#5be49b" : "#ffbe55";
    ctx.font = "700 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, mx, my);
    ctx.restore();
  }
}

function drawRefractionBands(ctx, width, height, time, beaconState) {
  const boost = beaconState === "IGNITED" ? 1.5 : beaconState === "STABLE" ? 1.25 : 0.85;
  ctx.save();
  ctx.globalCompositeOperation = "screen";

  const bands = [
    { offset: 0.22, color: "rgba(87, 226, 255, 0.055)", w: 90, speed: 18 },
    { offset: 0.52, color: "rgba(255, 190, 85, 0.045)", w: 120, speed: -14 },
    { offset: 0.78, color: "rgba(91, 228, 155, 0.04)", w: 80, speed: 11 },
  ];

  for (const b of bands) {
    const cx = ((width * b.offset + time * b.speed) % (width + 260) + (width + 260)) % (width + 260) - 130;
    const grad = ctx.createLinearGradient(cx - b.w, 0, cx + b.w, height);
    grad.addColorStop(0, "rgba(0, 0, 0, 0)");
    grad.addColorStop(0.5, b.color);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = grad;
    ctx.globalAlpha = Math.min(1, boost);
    ctx.beginPath();
    ctx.moveTo(cx - b.w, 0);
    ctx.lineTo(cx + b.w, 0);
    ctx.lineTo(cx + b.w - 140, height);
    ctx.lineTo(cx - b.w - 140, height);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawSeaFog(ctx, width, height, time, beaconState) {
  // Fog thins out when the beacon stabilizes or ignites
  const density =
    beaconState === "IGNITED"
      ? 0.22
      : beaconState === "STABLE"
        ? 0.36
        : beaconState === "WARNING"
          ? 0.62
          : 0.5;

  ctx.save();
  // Horizon sea fog veil
  const haze = ctx.createLinearGradient(0, height * 0.45, 0, height);
  haze.addColorStop(0, "rgba(180, 214, 232, 0)");
  haze.addColorStop(0.55, `rgba(162, 200, 220, ${0.1 * density})`);
  haze.addColorStop(1, `rgba(130, 172, 198, ${0.24 * density})`);
  ctx.fillStyle = haze;
  ctx.fillRect(0, height * 0.45, width, height * 0.55);

  // Drifting fog obstacle banks
  const banks = [
    { baseX: 180, y: 155, rx: 145, ry: 42, speed: 14 },
    { baseX: 540, y: 310, rx: 175, ry: 48, speed: -11 },
    { baseX: 740, y: 425, rx: 190, ry: 52, speed: 9 },
    { baseX: 310, y: 465, rx: 165, ry: 44, speed: -8 },
  ];

  for (const bank of banks) {
    const x =
      ((bank.baseX + time * bank.speed) % (width + bank.rx * 2) + (width + bank.rx * 2)) %
        (width + bank.rx * 2) -
      bank.rx;
    const grad = ctx.createRadialGradient(x, bank.y, 12, x, bank.y, bank.rx);
    grad.addColorStop(0, `rgba(188, 220, 236, ${0.22 * density})`);
    grad.addColorStop(0.6, `rgba(148, 188, 210, ${0.1 * density})`);
    grad.addColorStop(1, "rgba(148, 188, 210, 0)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, bank.y, bank.rx, bank.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
