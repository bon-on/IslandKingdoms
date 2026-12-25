const sea = document.querySelector("#sea");
let diorama;
if (window.THREE && typeof makeModel === "function") {
  try {
    const surface = document.createElement("canvas");
    diorama = createDiorama(surface);
    surface.id = "island3d";
    sea.before(surface);
  } catch (error) {
    console.warn("Using canvas map", error);
  }
}
const ctx = sea.getContext("2d");
let scale = 1,
  panX = 0,
  panY = 0,
  hover = -1;
let mapPoints = [],
  unit = 0;
const tau = Math.PI * 2;
function resize() {
  const ratio = Math.min(devicePixelRatio, 2);
  sea.width = innerWidth * ratio;
  sea.height = innerHeight * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  panX = panY = 0;
}
addEventListener("resize", resize);
resize();

function hex(x, y, w) {
  const path = new Path2D();
  for (let i = 0; i < 6; i++) {
    const angle = (tau * i) / 6;
    path.lineTo(
      x + (Math.sin(angle) * w) / Math.sqrt(3),
      y + Math.cos(angle) * w * 0.435,
    );
  }
  path.closePath();
  return path;
}
function oval(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, tau);
  ctx.fill();
}
function drawWorld(s, t, choice, castleHint) {
  if (diorama) return diorama.draw(s, t, choice, castleHint);
  const W = innerWidth,
    H = innerHeight;
  const top = document.querySelector("header").offsetHeight;
  const bottom = document.querySelector("footer").offsetHeight + 24;
  const compact = W <= 610;
  const centerX = W * 0.5 + panX,
    centerY = (H + top - bottom) / 2 + panY + (compact ? 30 : 8);
  const reach = Math.max(
    3,
    ...s.tiles.map((t) => Math.hypot(t.q + t.r / 2, t.r * 0.87)),
  );
  unit =
    (Math.min(
      W / (compact ? 7.35 : 8.9),
      (H - top - bottom) / (compact ? 6.2 : 5.4),
    ) /
      Math.max(1, (reach + 1) / 4)) *
    scale;
  mapPoints = s.tiles
    .map((tile, i) => ({
      x: centerX + unit * (tile.q + tile.r / 2),
      y: centerY + unit * tile.r * 0.6525,
      i,
      tile,
    }))
    .sort((a, b) => a.y - b.y);
  const water = ctx.createLinearGradient(0, 0, 0, H);
  water.addColorStop(0, "#14688e");
  water.addColorStop(0.5, "#249fbb");
  water.addColorStop(1, "#136f9b");
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 165; i++) {
    const x = ((i * 319.3 + t * 4) % (W + 36)) - 18,
      y = (i * i * 13.69 + i * 79) % H;
    oval(
      x,
      y,
      3 + (i % 12),
      1,
      "rgba(186,249,251," + (0.14 + 0.11 * Math.sin(i + t)) + ")",
    );
    if (i % 4 === 0) oval(x + 9, y + 4, 5, 1, "#c2fafa40");
  }
  for (const [fx, fy, size] of [
    [0.085, 0.63, 0.75],
    [0.89, 0.34, 0.83],
    [0.81, 0.8, 0.46],
    [0.24, 0.19, 0.47],
  ]) {
    const x = W * fx + panX * 0.35,
      y = H * fy + panY * 0.35,
      w = unit * size;
    oval(x, y + 5, w * 0.71, w * 0.37, "#70eceb88");
    oval(x, y, w * 0.61, w * 0.31, "#ffdb8b");
    oval(x, y - 2, w * 0.53, w * 0.27, "#92c658");
    drawArt(ctx, "forest", x, y, w * 0.88, t);
  }
  // A merchant ship patrols the outer channel between voyages.
  const voyageProgress = s.voyage
    ? 1 - s.voyage.left / (s.voyage.duration || Sim.routes[s.voyage.key].time)
    : 0;
  const travel = s.voyage ? Math.sin(Math.PI * voyageProgress) : 0;
  const shipX = compact
    ? W * (0.22 + 0.55 * travel)
    : W * (0.105 + 0.025 * travel);
  const shipY = compact ? centerY - unit * 3.05 : H * (0.45 + 0.31 * travel);
  drawArt(ctx, "ship", shipX + Math.sin(t * 0.14) * 10, shipY, unit * 0.69, t);
  for (const [extra, drop, color] of [
    [0.54, 0.12, "#48d5d57a"],
    [0.34, 0.14, "#6eebd8ba"],
    [0.19, 0.16, "#d4fff2"],
    [0.125, 0.16, "#dab070"],
    [0.1, 0.12, "#ffe1a0"],
    [0.01, 0.09, "#92673c"],
    [0.01, 0.055, "#b98a4c"],
  ]) {
    ctx.fillStyle = color;
    for (const p of mapPoints)
      ctx.fill(hex(p.x, p.y + unit * drop, unit * (1 + extra)));
  }
  for (const { x, y, i, tile } of mapPoints) {
    const shape = hex(x, y, unit * 1.005);
    ctx.fillStyle =
      tile.terrain === "rock"
        ? "#b0b786"
        : tile.terrain === "forest"
          ? "#6aa94d"
          : ["#9ec959", "#aed369", "#a5ce61", "#9ac450"][i % 4];
    ctx.fill(shape);
    ctx.strokeStyle = "#547c384f";
    ctx.lineWidth = 1.25;
    ctx.stroke(shape);
    for (let j = 0; j < 7; j++) {
      const dx = Math.sin(i * 32 + j * 37) * unit * 0.31,
        dy = Math.cos(i * 12 + j * 19) * unit * 0.2;
      oval(
        x + dx,
        y + dy,
        unit * 0.023,
        unit * 0.012,
        j % 2 ? "#557c383d" : "#fffaa369",
      );
    }
    const why = choice ? Sim.reason(s, i, choice) : "x";
    const valid = !why;
    // Amber: right spot, but short on resources (matches the 3D diorama).
    const short = why.startsWith("Need more");
    const glow = castleHint && !choice && s.tiles[i].building === "hall" && Math.sin(t * 5) > 0;
    if (valid || short || glow || i === hover) {
      ctx.fillStyle = valid || glow ? "#ffe86955" : short ? "#f0a24a55" : "#ffffff27";
      ctx.fill(shape);
      ctx.strokeStyle = valid ? "#fff9ab" : short ? "#ffd29a" : "#fffbe2";
      ctx.lineWidth = 2;
      ctx.stroke(hex(x, y, unit * 0.94));
    }
  }
  for (const { x, y, i, tile } of mapPoints) {
    const kind =
      tile.building || (tile.terrain === "grass" ? null : tile.terrain);
    if (kind && !tile.work) drawArt(ctx, kind, x, y, unit, t);
    else if (tile.work) {
      // Building sites are drawn faint until finished.
      if (!tile.building) ctx.globalAlpha = 0.45;
      drawArt(ctx, tile.building || tile.work.kind, x, y, unit, t);
      ctx.globalAlpha = 1;
    }
    if (choice && i === hover && !Sim.reason(s, i, choice)) {
      ctx.globalAlpha = 0.7;
      drawArt(ctx, choice, x, y, unit, t);
      ctx.globalAlpha = 1;
    }
  }
  // Drawn last so the row in front cannot cover them.
  for (const { x, y, tile } of mapPoints) {
    // One gold dot per upgrade.
    const upgrades = tile.building ? Sim.levelOf(tile) - 1 : 0;
    for (let n = 0; n < upgrades; n++) {
      const dotX = x + (n - (upgrades - 1) / 2) * unit * 0.13;
      oval(dotX, y + unit * 0.3, unit * 0.055, unit * 0.055, "#6d4030");
      oval(dotX, y + unit * 0.3, unit * 0.04, unit * 0.04, "#ffc52e");
    }
  }
  const home = mapPoints.find((p) => p.tile.building === "hall");
  const jobs = mapPoints.filter((p) => p.tile.building && p !== home);
  for (let i = 0; i < Math.min(18, s.pop); i++) {
    const target =
      jobs[i % jobs.length] || mapPoints[(i * 5 + 3) % mapPoints.length];
    const k = 0.5 + 0.5 * Math.sin(t * 0.54 + i * 3.6);
    const x = home.x + (target.x - home.x) * k + unit * 0.16;
    const y =
      home.y +
      (target.y - home.y) * k +
      unit * 0.17 +
      Math.sin(t * 10 + i) * 1.4;
    const r = unit * 0.033;
    oval(x, y + r, r * 1.6, r * 0.6, "#25412f55");
    oval(x, y, r, r * 1.4, ["#b74325", "#214778", "#e59426"][i % 3]);
    oval(x, y - r * 1.6, r, r, "#ffdc9d");
    oval(x, y - r * 2, r * 1.1, r * 0.55, "#553922");
  }
}
// Where tile i is on screen.
function tilePoint(i) {
  return diorama ? diorama.point(i) : mapPoints.find((p) => p.i === i);
}
function pick(x, y) {
  if (diorama) return diorama.hit(x, y);
  const p = mapPoints.find(
    (p) =>
      Math.abs(x - p.x) < unit * 0.5 &&
      Math.abs(y - p.y) < unit * 0.435 - Math.abs(x - p.x) * 0.435,
  );
  return p ? p.i : -1;
}
