type Brush = CanvasRenderingContext2D;
type SnowPoint = { x: number; y: number; nx: number; ny: number; height: number; lip: number };

// Trace the card's actual border. On a corner the snow grows out along the
// normal to the arc, tapering as the surface becomes vertical.
export function snowProfile(width: number, left: number, right: number, seed: number) {
  const points: SnowPoint[] = [];
  function point(x: number, y: number, nx: number, ny: number) {
    const t = x + seed * 97;
    const drift = Math.sin(t / 32) + 0.55 * Math.cos(t / 11) + 0.22 * Math.sin(t / 4);
    const height = left || right ? 8 + 2.6 * drift : 4.5 + 2 * drift + 1.4 * Math.sin(t / 85);
    const lip = 2.4 + Math.cos(t / 7) * 0.65 + Math.sin(t / 19) + 0.5 * Math.sin(t / 3.4);
    points.push({ x, y, nx, ny, height: Math.max(0, height) * ny, lip: lip * ny });
  }

  function corner(radius: number, side: -1 | 1) {
    if (!radius) return;
    for (let i = 0; i <= 16; i++) {
      const angle = (side === -1 ? 16 - i : i) * Math.PI / 32;
      const nx = side * Math.sin(angle);
      const ny = Math.cos(angle);
      const center = side === -1 ? radius : width - radius;
      point(center + radius * nx, radius * (1 - ny), nx, ny);
    }
  }

  corner(left, -1);
  for (let x = left; x < width - right; x += 2) point(x, 0, 0, 1);
  point(width - right, 0, 0, 1);
  corner(right, 1);

  // Leave room for the whole cluster between the curves, even on small cards.
  const icicles = [];
  const span = width - left - right - 36;
  const count = Math.max(1, Math.round(width / 175));
  for (let i = 0; i < count && span > 0; i++) {
    const center = left + 18 + span * (i + 0.5 + 0.38 * Math.sin(seed * 7 + i * 9)) / count;
    const spikes = 2 + (seed + i) % 4;
    for (let j = 0; j < spikes; j++) {
      const variation = Math.sin(seed * 9 + i * 14 + j * 2.4);
      const x = center + (j - (spikes - 1) / 2) * 6 + 1.5 * variation;
      const h = (11 + 6 * variation) * (left || right ? 1 : 1.3);
      icicles.push({ x, h, r: 1.5 + h / 10 });
    }
  }
  return { points, icicles };
}

export function drawBank(ctx: Brush, profile: ReturnType<typeof snowProfile>, depth: number, blade = 0) {
  const { points, icicles } = profile;
  const ice = ctx.createLinearGradient(0, 0, 0, 19);
  ice.addColorStop(0, "#abcde8");
  ice.addColorStop(1, "#95d9ff48");
  for (const { x, h, r } of icicles) {
    ctx.fillStyle = ice;
    ctx.beginPath();
    ctx.moveTo(x - r, 0);
    ctx.quadraticCurveTo(x - 0.7, h * 0.32, x, h);
    ctx.quadraticCurveTo(x + 1, h * 0.3, x + r, 0);
    ctx.fill();
    ctx.fillStyle = "#f5ffffcc";
    ctx.beginPath();
    ctx.moveTo(x - r + 0.7, 1);
    ctx.lineTo(x - 0.3, h * 0.9);
    ctx.lineTo(x, 1);
    ctx.fill();
  }

  const snow = ctx.createLinearGradient(0, -8, 0, 5);
  snow.addColorStop(0, "#ffffff");
  snow.addColorStop(0.55, "#eff9ff");
  snow.addColorStop(0.85, "#c9e0f3");
  snow.addColorStop(1, "#99bfdd");
  ctx.fillStyle = snow;
  ctx.beginPath();
  for (const p of points) {
    const height = 0.8 * p.ny + (p.x < blade ? 0 : p.height * depth);
    ctx.lineTo(p.x + p.nx * height, p.y - p.ny * height);
  }
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    ctx.lineTo(p.x - p.nx * p.lip, p.y + p.ny * p.lip);
  }
  ctx.fill();
}

function puff(ctx: Brush, x: number, y: number, radius: number) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

// The blade reaches the edge at progress 1. The truck brakes, and the
// powder keeps its forward momentum as it breaks up and falls.
export function drawPlow(ctx: Brush, truck: HTMLImageElement, width: number, progress: number, spill: number) {
  const scale = Math.min(0.9, width / 475 + 0.12);
  const blade = width * progress;
  const roll = blade / scale;
  ctx.save();
  const entrance = Math.min(1, roll / 87);
  ctx.translate(blade, 0);
  ctx.scale(scale * entrance, scale * entrance);
  ctx.globalAlpha *= entrance * Math.max(0, 1 - spill * 1.65);
  ctx.translate(-87 - spill * 10, -49 + Math.sin(roll / 5) * 0.4);
  ctx.drawImage(truck, 0, 0, 88, 50);
  ctx.fillStyle = "#ffcb4e66";
  puff(ctx, 40, 4, 5 + 3 * Math.sin(roll / 9));
  ctx.fillStyle = "#ffffff";
  for (const axle of [18, 56]) {
    puff(ctx, axle + 3.8 * Math.cos(roll / 9), 40 + 3.8 * Math.sin(roll / 9), 1.25);
  }
  ctx.restore();

  ctx.save();
  ctx.translate(blade, -1);
  ctx.scale(scale, scale);
  ctx.globalAlpha *= Math.min(1, blade / 28, Math.max(0, 1 - spill * 1.4));
  const size = 0.38 + Math.sqrt(progress) * 0.72;
  for (let i = 0; i < 20; i++) {
    const tilt = i * 2.4;
    const x = (i * 13) % 32;
    const fall = spill + Math.max(0, blade + x * size * scale - width) / 180;
    const dx = x * size + spill * (50 + 44 * Math.cos(tilt));
    const dy = -(26 - x * 0.6) * size * (i / 20) + fall * (320 * fall - 75 * Math.sin(tilt));
    ctx.fillStyle = i < 7 ? "#bedbef" : "#f4fbff";
    puff(ctx, dx, dy, size * (7 - i * 0.18));
  }
  // Small sprays thrown above the leading edge of the blade.
  ctx.globalAlpha *= Math.max(0, 1 - spill * 5);
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 12; i++) {
    const t = (roll / 48 + i * 0.37) % 1;
    puff(ctx, t * (25 + i * 2), -12 * size - (60 + i * 3) * t * (1 - t), 1.6 - t);
  }
  ctx.restore();
}
