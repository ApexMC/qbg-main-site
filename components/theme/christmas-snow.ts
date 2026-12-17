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
};

function makeFlakes(width: number, height: number) {
  const count = Math.min(240, Math.round(width * height / 7500));
  return Array.from({ length: count }, () => {
    const near = Math.random();
    return {
      x: Math.random() * width, y: Math.random() * height,
      radius: 0.6 + near ** 2 * 1.5,
      speed: 19 + near * 50,
      opacity: 0.2 + near * 0.48,
    };
  });
}

function snowfall(
  ctx: CanvasRenderingContext2D, flakes: ReturnType<typeof makeFlakes>,
  width: number, height: number, seconds: number,
) {
  ctx.fillStyle = "#f1f9ff";
  ctx.strokeStyle = "#f1f9ff";
  const wind = 30 * Math.sin(seconds * 0.4);
  for (const flake of flakes) {
    const drift = 19 * Math.sin(seconds * 0.93 + flake.y) + wind;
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

export function startSnow(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const truck = new Image();
  truck.src = "/snowplow.svg";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let flakes: ReturnType<typeof makeFlakes> = [];
  let banks: Bank[] = [];
  let pass: { bank: Bank; start: number; duration: number } | undefined;
  let nextPass = firstPlowDelaySeconds;
  let seconds = 0;
  let lastFrame = 0;
  let lastScroll = 0;
  let frame = 0;

  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
  }

  function collect() {
    // Keep the accumulation on existing cards when a form or route changes.
    const existing = new Map(banks.map((bank) => [bank.element, bank]));
    banks = Array.from(document.querySelectorAll<HTMLElement>(surfaces), (element, index) =>
      existing.get(element) ?? {
        element, seed: index + 1, width: 0, cleared: -refillSeconds / 2,
        reveal: element.closest("[data-reveal], .qbg-rise"),
      },
    );
    schedule();
  }

  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    flakes = makeFlakes(width, height);
    for (const bank of banks) bank.width = 0;
    schedule();
  };

  const paint = (now: number) => {
    frame = 0;
    if (document.hidden) return;
    const moving = !reduced.matches;
    if (moving) {
      schedule();
      // Slow flakes only need about 30 fps. Keep the plow and scrolling smooth.
      if (!pass && scrollY === lastScroll && now - lastFrame < 30) return;
      seconds += Math.min((now - lastFrame) / 1000, 0.1);
    }
    lastFrame = now;
    lastScroll = scrollY;
    ctx.clearRect(0, 0, width, height);
    if (moving) snowfall(ctx, flakes, width, height, seconds);

    const visible = [];
    for (const bank of banks) {
      const rect = bank.element.getBoundingClientRect();
      if (rect.width < 150 || rect.top > height + 60 || rect.bottom < 0) continue;
      if (bank.element.dataset.snow === "playing") {
        ctx.clearRect(rect.left, rect.top, rect.width, rect.height);
        continue;
      }
      if (rect.top < -100) continue;
      if (!bank.profile || rect.width !== bank.width) {
        bank.width = rect.width;
        bank.profile = measure(bank.element, rect.width, bank.seed);
      }
      const opacity = bank.reveal ? Number(getComputedStyle(bank.reveal).opacity) : 1;
      if (opacity) visible.push({ bank, rect, opacity, profile: bank.profile });
    }

    if (pass && (!moving || !visible.some(({ bank }) => bank === pass?.bank))) {
      pass = undefined;
    }
    if (moving && !pass && seconds >= nextPass && truck.naturalWidth) {
      const candidates = visible.filter(({ rect, opacity }) =>
        opacity === 1 && rect.top > 125 && rect.top < height - 8,
      );
      // Choose the least recently cleared visible edge. Only one plow runs at a time.
      candidates.sort((a, b) => a.bank.cleared - b.bank.cleared);
      const bank = candidates[0]?.bank;
      if (bank && seconds - bank.cleared > 12) {
        pass = { bank, start: seconds, duration: Math.min(8, 2.6 + bank.width / 190) };
        nextPass = seconds + plowIntervalSeconds + Math.random() * plowIntervalVariationSeconds;
      }
    }

    for (const { bank, rect, opacity, profile } of visible) {
      ctx.save();
      ctx.translate(rect.left, rect.top);
      ctx.globalAlpha = opacity;
      const depth = moving ? Math.min(1, (seconds - bank.cleared) / refillSeconds) : 1;
      if (pass?.bank === bank) {
        const elapsed = seconds - pass.start;
        const progress = Math.min(1, elapsed / pass.duration);
        const spill = Math.max(0, elapsed - pass.duration);
        drawBank(ctx, profile, depth, bank.width * progress);
        drawPlow(ctx, truck, bank.width, progress, spill);
        if (spill > 0.75) {
          bank.cleared = seconds;
          pass = undefined;
        }
      } else {
        drawBank(ctx, profile, depth);
      }
      ctx.restore();
    }
  };

  const mutations = new MutationObserver(collect);
  mutations.observe(document.body, { childList: true, subtree: true });
  // Static snow also needs to follow layout shifts and cards lifting on hover.
  const layout = new ResizeObserver(schedule);
  layout.observe(document.body);
  document.addEventListener("transitionend", schedule);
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
    document.removeEventListener("transitionend", schedule);
    window.removeEventListener("resize", resize);
    window.removeEventListener("scroll", schedule);
    document.removeEventListener("visibilitychange", schedule);
    reduced.removeEventListener("change", schedule);
    canvas.width = canvas.height = 0;
  };
}
