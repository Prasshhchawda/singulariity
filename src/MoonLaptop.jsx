import { useEffect, useRef } from "react";

/**
 * MoonLaptop (Minecraft-style pixel art): a laptop on blocky moon ground, a pixel Mars,
 * 10 square stars, and a pixel shooting star every 2 seconds that lasts 1 second.
 * Usage: <MoonLaptop />  (fills the screen; pass style={{ position: "absolute" }} to fit a section)
 */
export default function MoonLaptop({ style, className }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current, cv = canvasRef.current, ctx = cv.getContext("2d");
    let gw, gh, sc, ax, hz, marsR, skyL, gndL, marsTex = null;
    let stars = [], shots = [], T = 0, nextShot = 2, raf = 0, last = performance.now();
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ---------- helpers ----------
    const rng = (a) => () => { a = (a * 16807) % 2147483647; return (a - 1) / 2147483646; };
    const hash = (x, y, z) => {
      let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
    };
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const lerp = (a, b, t) => a + (b - a) * t;
    const vn3 = (x, y, z) => {
      const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
      let fx = x - ix, fy = y - iy, fz = z - iz;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
      const f = (dz) => lerp(
        lerp(hash(ix, iy, iz + dz), hash(ix + 1, iy, iz + dz), fx),
        lerp(hash(ix, iy + 1, iz + dz), hash(ix + 1, iy + 1, iz + dz), fx), fy);
      return lerp(f(0), f(1), fz);
    };
    const fbm3 = (x, y, z, o = 4) => { let s = 0, a = 0.5, f = 1, t = 0; for (let i = 0; i < o; i++) { s += a * vn3(x * f, y * f, z * f); t += a; f *= 2; a *= 0.5; } return s / t; };
    const X = (x) => gw / 2 + (x - ax) * sc; // design (1290x696) -> pixel grid
    const Y = (y) => y * sc;
    const dot = (c, col, x, y, w = 1, h = 1) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const mk = (fn) => { const c = document.createElement("canvas"); c.width = gw; c.height = gh; fn(c.getContext("2d")); return c; };

    // ---------- palettes ----------
    const HILL_D = ["#46433f", "#4b4844", "#504d49", "#3f3d39"];
    const HILL_R = ["#6f6c68", "#77746f", "#807d78", "#66635f"];
    const G_FAR = ["#78746e", "#716d68", "#7e7a74", "#6a6661"];
    const G_MID = ["#5a5650", "#55514c", "#605c56", "#4f4b46"];
    const G_NEAR = ["#3a3733", "#34312d", "#403d38", "#2f2c29"];
    const MARS = [[227, 146, 95], [201, 105, 60], [162, 79, 44], [110, 52, 31], [242, 233, 226]];
    const pick = (pal, x, y) => pal[hash(x, y, 3) < 0.35 ? Math.floor(hash(x >> 2, y >> 2, 5) * pal.length) : Math.floor(hash(x, y, 4) * pal.length)];

    // ---------- sky (plain dark bands, no galaxy) ----------
    const buildSky = (c) => {
      const bands = 10, h = hz + 4;
      for (let i = 0; i < bands; i++) {
        const t = i / (bands - 1);
        dot(c, `rgb(${lerp(2, 14, t) | 0},${lerp(3, 20, t) | 0},${lerp(10, 42, t) | 0})`, 0, Math.floor((i * h) / bands), gw, Math.ceil(h / bands) + 1);
      }
      dot(c, "rgb(14,20,42)", 0, h, gw, gh - h);
    };

    // ---------- moon ground: stepped hills, mottled blocks, craters, cube boulders ----------
    const HILLS = [[390, 43, 330, 0], [200, 15, 220, 0], [700, 16, 110, 0], [1060, 12, 110, 0], [1235, 88, 170, 1]];
    const crater = (c, cx, cy, r) => {
      const ry = Math.max(1, Math.round(r * 0.38));
      for (let dy = -ry - 1; dy <= ry + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) {
        const q = (dx / r) * (dx / r) + (dy / ry) * (dy / ry);
        if (q <= 1) dot(c, q > 0.62 ? (dx < 0 ? "#8a867f" : "#1c1b19") : (hash(cx + dx, cy + dy, 8) < 0.5 ? "#2a2825" : "#302d2a"), cx + dx, cy + dy);
        else if (q <= 1.5 && dx > 0 && dy <= 0) dot(c, "#9b968e", cx + dx, cy + dy);
      }
    };
    const boulder = (c, x, y, w, h) => { // x = left, y = bottom. Lit from the right.
      const top = y - h, th = Math.max(1, Math.round(h * 0.35)), lw = Math.ceil(w / 2);
      dot(c, "#2b2926", x - w, y - 1, w + 1, 2);
      dot(c, "#b0aba3", x, top, w, th);
      dot(c, "#5a5651", x, top + th, lw, h - th);
      dot(c, "#8c8880", x + lw, top + th, w - lw, h - th);
    };
    const buildGround = (c) => {
      const r = rng(5);
      for (let x = 0; x < gw; x++) {
        const u = (x - (x % 3) - gw / 2) / sc + ax;
        let h = 0, rocky = 0;
        for (const b of HILLS) { const t = (u - b[0]) / b[2]; if (Math.abs(t) < 1) { const cc = Math.cos((t * Math.PI) / 2), v = b[1] * cc * cc; if (v > h) { h = v; rocky = b[3]; } } }
        const hh = Math.round((h * sc) / 3) * 3;
        if (hh < 1) continue;
        for (let y = hz - hh; y < hz + 6; y++) {
          const col = y === hz - hh ? (rocky ? "#a29e98" : "#8b8782") : y === hz - hh + 1 ? (rocky ? "#8a8680" : "#6e6b66") : pick(rocky ? HILL_R : HILL_D, x, y);
          dot(c, col, x, y);
        }
      }
      for (let y = hz; y < gh; y++) {
        const d = (y - hz) / (gh - hz), pal = d < 0.28 ? G_FAR : d < 0.62 ? G_MID : G_NEAR;
        for (let x = 0; x < gw; x++) dot(c, pick(pal, x, y), x, y);
      }
      const inLaptop = (x, y) => x > X(540) && x < X(1020) && y > Y(470) && y < Y(610);
      for (let i = 0; i < 16; i++) {
        const cy = Math.floor(hz + 4 + Math.pow(r(), 1.4) * (gh - hz - 10)), cx = Math.floor(r() * gw), d = (cy - hz) / (gh - hz), rad = Math.round(2 + d * 14 * (0.4 + r()));
        if (!inLaptop(cx, cy)) crater(c, cx, cy, rad);
      }
      for (let i = 0; i < 60; i++) {
        const y = Math.floor(hz + 3 + Math.pow(r(), 1.5) * (gh - hz - 4)), x = Math.floor(r() * gw), d = (y - hz) / (gh - hz);
        const w = 2 + Math.floor(d * 10 * (0.4 + r())), h = Math.max(2, Math.round(w * (0.6 + r() * 0.3)));
        if (!inLaptop(x, y)) boulder(c, x, y, w, h);
      }
      boulder(c, 2, gh - 1, 22, 15); boulder(c, Math.floor(gw * 0.37), gh - 1, 16, 11); boulder(c, Math.floor(gw * 0.9), gh - 2, 9, 7);
    };

    // ---------- Mars: blocky palette-quantised sphere ----------
    const TW = 128, TH = 64;
    const buildMars = () => {
      marsTex = new Uint8Array(TW * TH);
      for (let j = 0; j < TH; j++) {
        const lat = (j / TH - 0.5) * Math.PI, cl = Math.cos(lat), y = Math.sin(lat);
        for (let i = 0; i < TW; i++) {
          const lon = (i / TW) * 6.2832, x = cl * Math.cos(lon), z = cl * Math.sin(lon);
          const a = fbm3(x * 2.2 + 5, y * 2.2 + 5, z * 2.2 + 5, 4), b = fbm3(x * 7, y * 7, z * 7, 3);
          let dark = sm(0.45, 0.62, a) + Math.exp(-Math.pow((lat + 0.12) / 0.05, 2)) * Math.exp(-Math.pow((lon - 3.3) / 0.6, 2)) * 0.8;
          const lvl = Math.min(1, dark) * 2.2 + (b - 0.5) * 0.9;
          marsTex[j * TW + i] = sm(1.12, 1.3, Math.abs(lat) + (b - 0.5) * 0.2) > 0.5 ? 4 : lvl < 0.55 ? 0 : lvl < 1.15 ? 1 : lvl < 1.7 ? 2 : 3;
        }
      }
    };
    const drawMars = () => {
      const cx = Math.round(X(990)), cy = Math.round(Y(132)), R = marsR, spin = T * 0.05, tilt = 0.44, ct = Math.cos(tilt), sn = Math.sin(tilt);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const nx = i / (R + 0.3), ny = j / (R + 0.3), q = nx * nx + ny * ny;
        if (q > 1) continue;
        const nz = Math.sqrt(1 - q), ux = nx * ct + ny * sn, uy = -nx * sn + ny * ct;
        const lat = Math.asin(Math.max(-1, Math.min(1, -uy)));
        let lon = (Math.atan2(nz, ux) + spin) % 6.2832; if (lon < 0) lon += 6.2832;
        const idx = marsTex[Math.min(TH - 1, Math.max(0, Math.floor((lat / Math.PI + 0.5) * TH))) * TW + Math.min(TW - 1, Math.floor((lon / 6.2832) * TW))];
        const lam = -0.55 * nx - 0.45 * ny + 0.7 * nz, sh = lam > 0.78 ? 1 : lam > 0.52 ? 0.8 : lam > 0.28 ? 0.6 : lam > 0.08 ? 0.4 : 0.28;
        const m = MARS[idx];
        dot(ctx, `rgb(${(m[0] * sh) | 0},${(m[1] * sh) | 0},${(m[2] * sh) | 0})`, cx + i, cy + j);
      }
    };

    // ---------- laptop (pixel quads, perspective like the reference photo) ----------
    const M = (p) => [X(p[0]), Y(p[1])];
    const quadPx = (pts, f) => {
      const q = pts.map(M); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      q.forEach((a) => { x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); });
      for (let iy = Math.floor(y0); iy <= Math.ceil(y1); iy++) for (let ix = Math.floor(x0); ix <= Math.ceil(x1); ix++) {
        const cx = ix + 0.5, cy = iy + 0.5; let pos = 0, neg = 0;
        for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], c = (b[0] - a[0]) * (cy - a[1]) - (b[1] - a[1]) * (cx - a[0]); if (c > 0) pos++; else neg++; }
        if (pos && neg) continue;
        dot(ctx, typeof f === "function" ? f(ix, iy) : f, ix, iy);
      }
    };
    const P = (q, u, v) => {
      const [a, b, c, d] = q, t1x = a[0] + (b[0] - a[0]) * u, t1y = a[1] + (b[1] - a[1]) * u, b1x = d[0] + (c[0] - d[0]) * u, b1y = d[1] + (c[1] - d[1]) * u;
      return [t1x + (b1x - t1x) * v, t1y + (b1y - t1y) * v];
    };
    const quadAt = (q, u0, v0, u1, v1) => [P(q, u0, v0), P(q, u1, v0), P(q, u1, v1), P(q, u0, v1)];
    const SCR = [[777, 336], [1002, 326], [969, 522], [755, 497]];
    const DECK = [[758, 498], [966, 524], [824, 580], [580, 542]];

    const display = (ix, iy) => {
      const dx = (ix + 0.5 - gw / 2) / sc + ax, dy = (iy + 0.5) / sc, delta = (292 - Math.hypot(dx - 1010, dy - 692)) * sc;
      if (delta < -3) { const h = hash(ix, iy, 9); return h < 0.03 ? (Math.sin(T * 2 + h * 300) > 0 ? "#ffffff" : "#6b7390") : "#070b16"; }
      if (delta < 0) return "#1b3a6b";
      if (delta < 1.6) return Math.sin(T * 1.6) > 0 ? "#a8e0ff" : "#8fd0f5";
      if (delta < 5) return "#4c9be8";
      if (delta < 5 + 30 * sc && hash((ix + Math.floor(T * 2)) >> 1, iy >> 1, 11) > 0.9) return "#cfe9ff";
      return delta < 14 ? "#2a6fc4" : "#1a4a96";
    };

    const drawLaptop = () => {
      // screen glow on the ground (dithered, Minecraft light steps)
      const gx = X(880), gy = Y(575), rx = 360 * sc, ry = 120 * sc;
      ctx.globalAlpha = 0.14;
      for (let iy = Math.floor(gy - ry); iy <= gy + ry; iy++) for (let ix = Math.floor(gx - rx); ix <= gx + rx; ix++) {
        const q = ((ix - gx) / rx) ** 2 + ((iy - gy) / ry) ** 2;
        if (iy > hz && (q < 0.3 || (q < 1 && (ix + iy) % 2 === 0))) dot(ctx, "#7fb8ff", ix, iy);
      }
      ctx.globalAlpha = 1;
      quadPx([[430, 575], [740, 540], [960, 556], [840, 596], [600, 600]], "#2e2c29");
      quadPx([[580, 542], [824, 580], [824, 588], [580, 549]], "#5b5f66");
      quadPx([[824, 580], [966, 524], [966, 530], [824, 588]], "#7a7f87");
      quadPx(DECK, (ix) => (ix > X(780) ? "#b0b5bc" : "#9ea3ab"));
      quadPx(quadAt(DECK, 0.07, 0.08, 0.93, 0.58), (ix, iy) => ((ix & 1) === 0 && (iy & 1) === 0 ? "#3a3d44" : "#1b1c20"));
      quadPx(quadAt(DECK, 0.3, 0.68, 0.7, 0.96), "#8a8f97");
      quadPx(SCR, "#17181c");
      quadPx(quadAt(SCR, 0.022, 0.03, 0.978, 0.965), display);
    };

    // ---------- shooting stars ----------
    const spawn = () => {
      const left = Math.random() < 0.75, ang = 0.2 + Math.random() * 0.2, sp = (450 + Math.random() * 250) * sc, d = left ? -1 : 1;
      shots.push({ x: X(left ? 800 + Math.random() * 450 : 100 + Math.random() * 400), y: Y(20 + Math.random() * 80), vx: Math.cos(ang) * sp * d, vy: Math.sin(ang) * sp, age: 0, life: 1, len: 14 + Math.random() * 12 });
    };
    const drawShots = (dt) => {
      nextShot -= dt;
      if (nextShot <= 0 && !reduce) { spawn(); nextShot = 2; } // one every 2 seconds
      for (let i = shots.length - 1; i >= 0; i--) {
        const h = shots[i]; h.age += dt; h.x += h.vx * dt; h.y += h.vy * dt;
        if (h.age > h.life || h.y > hz - 3) { shots.splice(i, 1); continue; }
        const f = Math.min(1, h.age * 8) * Math.min(1, (h.life - h.age) * 4), sp = Math.hypot(h.vx, h.vy), ux = h.vx / sp, uy = h.vy / sp;
        ctx.globalAlpha = f;
        for (let j = 0; j < h.len; j++) {
          const t = j / h.len, col = j < 2 ? "#ffffff" : t < 0.25 ? "#e8ecff" : t < 0.5 ? "#9aa6d6" : t < 0.8 ? "#5b6598" : "#2e3558";
          dot(ctx, col, Math.round(h.x - ux * j), Math.round(h.y - uy * j), j < 2 ? 2 : 1, j < 2 ? 2 : 1);
        }
        ctx.globalAlpha = 1;
      }
    };

    // ---------- setup / loop ----------
    const setup = () => {
      const W = wrap.clientWidth, H = wrap.clientHeight, p = Math.max(4, Math.round(H / 150));
      gw = Math.ceil(W / p); gh = Math.ceil(H / p); cv.width = gw; cv.height = gh;
      cv.style.width = gw * p + "px"; cv.style.height = gh * p + "px";
      cv.style.left = Math.floor((W - gw * p) / 2) + "px"; cv.style.top = Math.floor((H - gh * p) / 2) + "px";
      ctx.imageSmoothingEnabled = false;
      sc = gh / 696; ax = gw / sc < 1100 ? 790 : 645; hz = Math.round(440 * sc); marsR = Math.max(6, Math.round(62 * sc));
      skyL = mk(buildSky); gndL = mk(buildGround);
      if (!marsTex) buildMars();
      const r = rng(3), yTop = 3, yBot = hz - 12; stars = [];
      for (let i = 0; i < 10; i++) { // exactly 10 stars, scattered: 5 columns x 2 rows
        const col = i % 5, row = (i / 5) | 0;
        let sx = Math.floor(((col + 0.15 + r() * 0.7) * gw) / 5);
        const sy = Math.floor(yTop + ((row + 0.15 + r() * 0.7) * (yBot - yTop)) / 2);
        if (Math.hypot(sx - X(990), sy - Y(132)) < marsR + 10) sx = Math.floor(X(990) - marsR - 14);
        stars.push({ x: sx, y: sy, p: r() * 6.28, f: 0.8 + r() * 1.6 });
      }
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
      ctx.drawImage(skyL, 0, 0);
      for (const st of stars) {
        const a = 0.5 + 0.5 * Math.sin(T * st.f + st.p);
        if (a > 0.66) { dot(ctx, "#8d95b5", st.x - 1, st.y); dot(ctx, "#8d95b5", st.x + 1, st.y); dot(ctx, "#8d95b5", st.x, st.y - 1); dot(ctx, "#8d95b5", st.x, st.y + 1); dot(ctx, "#ffffff", st.x, st.y); }
        else dot(ctx, a > 0.25 ? "#c4cbe0" : "#59607a", st.x, st.y);
      }
      drawShots(dt); drawMars();
      ctx.drawImage(gndL, 0, 0);
      drawLaptop();
      raf = requestAnimationFrame(frame);
    };

    window.addEventListener("resize", setup);
    setup();
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", setup); };
  }, []);

  return (
    <div ref={wrapRef} className={className} style={{ position: "fixed", inset: 0, overflow: "hidden", background: "#02030a", ...style }}>
      <canvas ref={canvasRef} style={{ position: "absolute", imageRendering: "pixelated" }} />
    </div>
  );
}
