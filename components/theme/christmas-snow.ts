import { drawBank, drawPlow, snowProfile } from "./snowbank";

const surfaces = '[data-slot="card"], [data-snow], main section.border-t, main section.border-y, body > footer';
const refillSeconds = 22;
const firstPlowDelaySeconds = 45;
const plowIntervalSeconds = 90;
const plowIntervalVariationSeconds = 30;

function measure(element: HTMLElement, width: number, seed: number) {
  const style = getComputedStyle(element);
  const left = parseFloat(style.borderTopLeftRadius);
  const right = parseFloat(style.borderTopRightRadius);
  return snowProfile(width, left, right, seed);
}

type Bank = {
  element: HTMLElement;
  reveal: Element | null;
  seed: number;
  width: number;
  profile?: ReturnType<typeof snowProfile>;
  cleared: number;
  strip?: { ctx: CanvasRenderingContext2D; scale: number; depth: number };
};

function makeFlakes(width: number, height: number) {
  const count = Math.min(200, Math.round(width * height / 9000));
  return Array.from({ length: count }, () => {
    const near = Math.random();
    return {
      x: Math.random() * width, y: Math.random() * height,
      radius: 0.6 + near ** 2 * 1.5,
      speed: 18 + near * 44,
      opacity: 0.18 + near * 0.44,
    };
  });
}

function snowfall(
  ctx: CanvasRenderingContext2D, flakes: ReturnType<typeof makeFlakes>,
  width: number, height: number, seconds: number,
) {
  ctx.fillStyle = "#f1f9ff";
  ctx.strokeStyle = "#f1f9ff";
  const wind = 18 * Math.sin(seconds * 0.4);
  for (const flake of flakes) {
    const drift = 12 * Math.sin(seconds * 0.93 + flake.y) + wind;
    const x = (flake.x + seconds * flake.speed * 0.25 + drift + 60) % (width + 20) - 10;
    const y = (flake.y + seconds * flake.speed) % (height + 16) - 8;
    ctx.globalAlpha = flake.opacity;
    ctx.beginPath();
    if (flake.radius > 2) {
      // Only the closest flakes resolve into individual crystals.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(flake.x + seconds * 0.48);
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -5);
        ctx.moveTo(-1.5, -4);
        ctx.lineTo(0, -2.5);
        ctx.lineTo(1.5, -4);
      }
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.arc(x, y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function paintBank(
  layer: HTMLElement, bank: Bank, profile: ReturnType<typeof snowProfile>,
  x: number, y: number, opacity: number, depth: number, scale: number,
  plow?: { truck: HTMLImageElement; progress: number; spill: number },
) {
  if (!bank.strip) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    layer.append(canvas);
    bank.strip = { ctx, scale: 0, depth: -1 };
  }
  const strip = bank.strip;
  const { ctx } = strip;
  const { canvas } = ctx;
  // Reserve extra room for the truck and its powder only during a pass.
  const side = plow ? 112 : 4;
  const above = plow ? 56 : 16;
  const width = Math.ceil((bank.width + side * 2) * scale);
  const height = Math.ceil((plow ? 340 : 40) * scale);
  const left = `${Math.round((x - side) * scale) / scale}px`;
  const top = `${Math.round((y - above) * scale) / scale}px`;
  if (canvas.style.left !== left) canvas.style.left = left;
  if (canvas.style.top !== top) canvas.style.top = top;
  if (canvas.style.opacity !== String(opacity)) canvas.style.opacity = String(opacity);

  const resized = canvas.width !== width || canvas.height !== height || strip.scale !== scale;
  if (resized) {
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${width / scale}px`;
    canvas.style.height = `${canvas.height / scale}px`;
    ctx.setTransform(scale, 0, 0, scale, side * scale, above * scale);
    strip.scale = scale;
  }
  if (!resized && strip.depth === depth && !plow) return;
  ctx.clearRect(-side, -above, width / scale, canvas.height / scale);
  drawBank(ctx, profile, depth, plow ? bank.width * plow.progress : 0);
  if (plow) drawPlow(ctx, plow.truck, bank.width, plow.progress, plow.spill);
  strip.depth = depth;
}

function removeStrip(bank: Bank) {
  bank.strip?.ctx.canvas.remove();
  bank.strip = undefined;
}

export function startSnow(canvas: HTMLCanvasElement, bankLayer: HTMLElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const truck = new Image();
  truck.src = "/snowplow.svg";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let scale = 0;
  let flakes: ReturnType<typeof makeFlakes> = [];
  let banks: Bank[] = [];
  let pass: { bank: Bank; start: number; duration: number } | undefined;
  let nextPass = firstPlowDelaySeconds;
  let seconds = 0;
  let lastFrame: number | undefined;
  let frame = 0;

  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
  }

  function collect() {
    // Keep the accumulation on existing cards when a form or route changes.
    const existing = new Map(banks.map((bank) => [bank.element, bank]));
    banks = Array.from(document.querySelectorAll<HTMLElement>(surfaces), (element, index) => {
      const bank = existing.get(element);
      existing.delete(element);
      return bank ?? {
        element, seed: index + 1, width: 0, cleared: -refillSeconds / 2,
        reveal: element.closest("[data-reveal], .qbg-rise"),
      };
    });
    for (const bank of existing.values()) removeStrip(bank);
    schedule();
  }

  const resize = () => {
    const nextWidth = canvas.clientWidth;
    const nextHeight = canvas.clientHeight;
    const nextScale = Math.min(window.devicePixelRatio, 2);
    // Safari can fire resize as its toolbar moves, even with a stable snow layer.
    if (nextWidth === width && nextHeight === height && nextScale === scale) return;
    if (nextWidth !== width || nextHeight !== height) flakes = makeFlakes(nextWidth, nextHeight);
    width = nextWidth;
    height = nextHeight;
    scale = nextScale;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    for (const bank of banks) bank.profile = undefined;
    schedule();
  };

  const paint = (now: number) => {
    frame = 0;
    if (document.hidden) return;
    const moving = !reduced.matches;
    if (moving) {
      schedule();
      const elapsed = now - (lastFrame ?? now);
      if (!pass && lastFrame !== undefined && elapsed < 32) return;
      seconds += Math.min(elapsed / 1000, 0.1);
    }
    lastFrame = now;
    ctx.clearRect(0, 0, width, height);
    if (moving) snowfall(ctx, flakes, width, height, seconds);

    // The strips scroll with the document, so native scrolling can move them
    // together with their cards even between animation frames.
    const origin = bankLayer.getBoundingClientRect();
    const nearby = [];
    const unused = [];
    for (const bank of banks) {
      const rect = bank.element.getBoundingClientRect();
      const playing = bank.element.dataset.snow === "playing";
      if (playing && rect.top < height && rect.bottom > 0) {
        ctx.clearRect(rect.left, rect.top, rect.width, rect.height);
      }
      // Draw ahead of the viewport so newly visible edges already have snow.
      if (playing || rect.width < 150 || rect.top > height * 2 || rect.top < -height) {
        if (bank.strip) unused.push(bank);
        continue;
      }
      if (!bank.profile || rect.width !== bank.width) {
        bank.width = rect.width;
        bank.profile = measure(bank.element, rect.width, bank.seed);
        if (bank.strip) bank.strip.depth = -1;
      }
      const opacity = bank.reveal ? Number(getComputedStyle(bank.reveal).opacity) : 1;
      if (opacity) nearby.push({ bank, rect, opacity, profile: bank.profile });
      else if (bank.strip) unused.push(bank);
    }
    for (const bank of unused) removeStrip(bank);

    if (pass && (!moving || !nearby.some(({ bank, rect }) =>
      bank === pass?.bank && rect.top > -100 && rect.top < height + 60,
    ))) {
      pass = undefined;
    }
    if (moving && !pass && seconds >= nextPass && truck.naturalWidth) {
      const candidates = nearby.filter(({ rect, opacity }) =>
        opacity === 1 && rect.top > 125 && rect.top < window.innerHeight - 8,
      );
      // Choose the least recently cleared visible edge. Only one plow runs at a time.
      candidates.sort((a, b) => a.bank.cleared - b.bank.cleared);
      const bank = candidates[0]?.bank;
      if (bank && seconds - bank.cleared > 12) {
        pass = { bank, start: seconds, duration: Math.min(8, 2.6 + bank.width / 190) };
        nextPass = seconds + plowIntervalSeconds + Math.random() * plowIntervalVariationSeconds;
      }
    }

    for (const { bank, rect, opacity, profile } of nearby) {
      // A step grows the profile by less than half a pixel and avoids repainting every frame.
      const depth = moving ? Math.min(1, Math.floor((seconds - bank.cleared) / refillSeconds * 40) / 40) : 1;
      const x = rect.left - origin.left;
      const y = rect.top - origin.top;
      if (pass?.bank === bank) {
        const elapsed = seconds - pass.start;
        const progress = Math.min(1, elapsed / pass.duration);
        const spill = Math.max(0, elapsed - pass.duration);
        paintBank(bankLayer, bank, profile, x, y, opacity, depth, scale, { truck, progress, spill });
        if (spill > 0.75) {
          bank.cleared = seconds;
          pass = undefined;
        }
      } else {
        paintBank(bankLayer, bank, profile, x, y, opacity, depth, scale);
      }
    }
  };

  const mutations = new MutationObserver((records) => {
    if (records.some(({ target }) => !bankLayer.contains(target))) collect();
  });
  mutations.observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ["data-snow"],
  });
  // Static snow also needs to follow layout shifts and cards lifting on hover.
  const layout = new ResizeObserver(schedule);
  layout.observe(document.body);
  document.addEventListener("transitionend", schedule);
  const viewport = new ResizeObserver(resize);
  viewport.observe(canvas);
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", schedule, { passive: true });
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", schedule);
  resize();
  collect();

  return () => {
    cancelAnimationFrame(frame);
    mutations.disconnect();
    layout.disconnect();
    viewport.disconnect();
    document.removeEventListener("transitionend", schedule);
    window.removeEventListener("resize", resize);
    window.removeEventListener("scroll", schedule);
    document.removeEventListener("visibilitychange", schedule);
    reduced.removeEventListener("change", schedule);
    for (const bank of banks) removeStrip(bank);
    canvas.width = canvas.height = 0;
  };
}
