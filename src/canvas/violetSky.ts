// AI modified: cache the fine aurora curtains at viewport size; animation only moves the resulting layer.
function paintAurora(width: number, height: number) {
  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  const brush = layer.getContext('2d');
  if (!brush) return layer;
  for (let x = 0; x < width; x++) {
    const u = x / width;
    const swell = Math.sin(u * 7 - 0.7) * 0.08 + Math.sin(u * 15 + 0.6) * 0.023;
    const edge = height * (0.3 + swell - 0.16 * u);
    const reach = height * (0.15 + 0.09 * Math.sin(u * 9) ** 2);
    const veil = brush.createLinearGradient(0, edge - reach, 0, edge + height * 0.025);
    const strength =
      (0.18 + 0.13 * Math.sin(u * 8 + 0.5) ** 2) *
      (0.84 + 0.16 * Math.sin(u * 110 + Math.sin(u * 27) * 3));
    const hue = Math.round(270 - 96 * u);
    veil.addColorStop(0, 'transparent');
    veil.addColorStop(0.56, 'hsla(' + hue + ',68%,68%,' + strength * 0.36 + ')');
    veil.addColorStop(0.81, 'hsla(' + hue + ',78%,76%,' + strength + ')');
    veil.addColorStop(1, 'transparent');
    brush.fillStyle = veil;
    brush.fillRect(x, edge - reach, 1, reach + height * 0.025);
  }
  return layer;
}
export interface VioletSkyOptions {
  dark: boolean;
  editing: boolean;
}

export interface VioletSkyController {
  update(options: VioletSkyOptions): void;
  stop(): void;
}

export function startVioletSky(
  canvas: HTMLCanvasElement,
  options: VioletSkyOptions,
): VioletSkyController {
  const context = canvas.getContext('2d');
  if (!context) return { update() {}, stop() {} };
  const stars = Array.from({ length: 45 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.8,
    size: 0.25 + Math.random() * 0.65,
    phase: Math.random() * 6,
  }));
  const mist = [
    [0.08, 0.28, 0.42, '191,173,243'],
    [0.39, 0.66, 0.29, '239,222,255'],
    [0.7, 0.22, 0.34, '248,220,210'],
    [0.86, 0.57, 0.32, '161,186,238'],
    [0.57, 0.42, 0.26, '255,247,228'],
  ] as const;
  let aurora: HTMLCanvasElement | undefined;
  let target = options;
  let nightMix = Number(options.dark);
  let editAlpha = options.editing ? 0.48 : 1;
  let frame = 0,
    last = 0,
    slowFrames = 0;
  let nextMeteor = performance.now() + 4000 + Math.random() * 4000,
    meteorX = 0.8,
    meteorY = 0.15;
  // AI modified: reverse from the visible blend and keep the same stars and aurora throughout.
  function draw(now: number) {
    if (!context) return;
    const elapsed = now - last;
    const targetAlpha = target.editing ? 0.48 : 1;
    const isTransitioning = nightMix !== Number(target.dark) || editAlpha !== targetAlpha;
    const frameInterval = isTransitioning ? 16 : 40;
    if (last && !isTransitioning && elapsed > 170) slowFrames++;
    else if (elapsed >= frameInterval) slowFrames = 0;
    if (slowFrames >= 5) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    if (elapsed >= frameInterval || !last) {
      const dt = last ? Math.min(elapsed, 100) : 0;
      last = now;
      const w = Math.ceil(canvas.clientWidth / 2),
        h = Math.ceil(canvas.clientHeight / 2);
      if (w !== canvas.width || h !== canvas.height) {
        canvas.width = w;
        canvas.height = h;
      }
      if (!w || !h) {
        frame = requestAnimationFrame(draw);
        return;
      }
      context.clearRect(0, 0, w, h);
      nightMix = target.dark ? Math.min(1, nightMix + dt / 620) : Math.max(0, nightMix - dt / 620);
      const editStep = (0.52 * dt) / 280;
      editAlpha = target.editing
        ? Math.max(targetAlpha, editAlpha - editStep)
        : Math.min(targetAlpha, editAlpha + editStep);
      const mix = nightMix * nightMix * (3 - 2 * nightMix);
      const t = now / 42000;
      if (1 - mix > 0.005) {
        context.globalAlpha = editAlpha * (1 - mix);
        for (const [left, top, radius, rgb] of mist) {
          const x = w * (left + 0.045 * Math.sin(t + top)),
            y = h * (top + 0.035 * Math.cos(t + left)),
            r = Math.max(1, w * radius);
          const glow = context.createRadialGradient(x, y, 0, x, y, r);
          glow.addColorStop(0, 'rgba(' + rgb + ',.42)');
          glow.addColorStop(1, 'rgba(' + rgb + ',0)');
          context.fillStyle = glow;
          context.fillRect(x - r, y - r, r * 2, r * 2);
        }
      }
      if (mix > 0.005) {
        context.globalAlpha = editAlpha * mix;
        context.globalCompositeOperation = 'screen';
        if (!aurora || aurora.width !== w || aurora.height !== h) aurora = paintAurora(w, h);
        context.drawImage(
          aurora,
          -w * 0.025 + w * 0.015 * Math.sin(t),
          h * 0.018 * (Math.cos(t) - 1),
          w * 1.05,
          h * 1.04,
        );

        for (let i = 0; i < 2; i++) {
          context.save();
          context.translate(w * (0.27 + i * 0.38), h * (0.23 + i * 0.16));
          context.rotate(-0.24 + Math.sin(t + i) * 0.07);
          context.scale(w * 0.63, h * 0.12);
          const band = context.createRadialGradient(0, 0, 0, 0, 0, 1);
          band.addColorStop(0, i ? 'rgba(125,211,218,.11)' : 'rgba(176,138,250,.22)');
          band.addColorStop(1, 'transparent');
          context.fillStyle = band;
          context.fillRect(-1, -1, 2, 2);
          context.restore();
        }
        for (const star of stars) {
          context.fillStyle =
            'rgba(247,242,255,' + (0.48 + 0.25 * Math.sin(t * 4 + star.phase)) + ')';
          context.beginPath();
          context.arc(star.x * w, star.y * h, star.size, 0, 2 * Math.PI);
          context.fill();
        }
        const travel = (now - nextMeteor) / 1200;
        if (!target.editing && mix > 0.6 && travel >= 0 && travel < 1) {
          const x = w * (meteorX - travel * 0.15),
            y = h * (meteorY + travel * 0.14);
          const tail = context.createLinearGradient(x, y, x + w * 0.06, y - h * 0.056);
          tail.addColorStop(0, 'rgba(235,222,255,' + Math.sin(travel * Math.PI) * 0.85 + ')');
          tail.addColorStop(1, 'transparent');
          context.strokeStyle = tail;
          context.lineWidth = 0.8;
          context.beginPath();
          context.moveTo(x, y);
          context.lineTo(x + w * 0.06, y - h * 0.056);
          context.stroke();
        } else if (travel >= 1) {
          nextMeteor = now + 4000 + Math.random() * 4000;
          meteorX = 0.25 + Math.random() * 0.7;
          meteorY = 0.07 + Math.random() * 0.28;
        }
        context.globalCompositeOperation = 'source-over';
      }
      context.globalAlpha = 1;
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return {
    update(next) {
      target = next;
    },
    stop() {
      cancelAnimationFrame(frame);
      context.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
