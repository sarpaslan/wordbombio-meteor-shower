"use strict";

const Pix = (() => {
  const HEX = ["#0d1518", "#13262b", "#1c3b3d", "#2e5f58", "#63a184", "#b4e6b0", "#f7efda", "#c9bb9a", "#f6c04d", "#ee7b3b", "#cf3f3c", "#632537", "#4a4046", "#8b7b74", "#f09ab0", "#7ccbe6"];
  const C = { ink: 0, night: 1, deep: 2, moss: 3, sage: 4, mint: 5, cream: 6, sand: 7, amber: 8, orange: 9, red: 10, wine: 11, rock: 12, stone: 13, pink: 14, sky: 15 };
  const NONE = 255;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const DIM = [0, 0, 1, 2, 3, 4, 7, 13, 9, 10, 11, 0, 0, 12, 10, 4];
  const LIT = [1, 2, 3, 4, 5, 6, 6, 6, 6, 8, 9, 10, 13, 7, 6, 5];
  const RGB = HEX.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  const LITTLE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  const BASE = Uint32Array.from(RGB, ([r, g, b]) => (LITTLE ? (255 << 24) | (b << 16) | (g << 8) | r : (r << 24) | (g << 16) | (b << 8) | 255) >>> 0);
  const lut = Uint32Array.from(BASE);

  let ctx = null;
  let low = null;
  let zoom = 1;
  let image = null;
  let out = null;
  let screen = { w: 1, h: 1, data: new Uint8Array(1) };
  let t = screen;
  let camX = 0;
  let camY = 0;
  let left = 0;
  let top = 0;
  let right = 1;
  let bottom = 1;

  function open() {
    left = 0;
    top = 0;
    right = t.w;
    bottom = t.h;
  }

  function dot(x, y, c) {
    if (x >= left && x < right && y >= top && y < bottom) t.data[y * t.w + x] = c;
  }

  function span(x0, x1, y, c, level) {
    if (y < top || y >= bottom) return;
    if (x0 < left) x0 = left;
    if (x1 >= right) x1 = right - 1;
    if (x0 > x1) return;
    const at = y * t.w;
    if (level >= 16) {
      t.data.fill(c, at + x0, at + x1 + 1);
      return;
    }
    const row = (y & 3) * 4;
    for (let x = x0; x <= x1; x++) if (BAYER[row + (x & 3)] < level) t.data[at + x] = c;
  }

  const pix = {
    C,
    NONE,
    RGB,
    DIM,
    LIT,

    get w() {
      return t.w;
    },

    get h() {
      return t.h;
    },

    attach(canvas) {
      ctx = canvas.getContext("2d", { alpha: false });
      low = document.createElement("canvas").getContext("2d");
    },

    size(w, h, scale, viewW, viewH) {
      screen = { w, h, data: new Uint8Array(w * h) };
      t = screen;
      open();
      zoom = scale;
      ctx.canvas.width = viewW;
      ctx.canvas.height = viewH;
      low.canvas.width = w;
      low.canvas.height = h;
      image = low.createImageData(w, h);
      out = new Uint32Array(image.data.buffer);
    },

    layer(w, h) {
      return { w, h, data: new Uint8Array(w * h).fill(NONE) };
    },

    sprite(rows) {
      const w = Math.max(...rows.map((row) => row.length));
      const s = pix.layer(w, rows.length);
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) if (row[x] !== ".") s.data[y * w + x] = parseInt(row[x], 16);
      });
      return s;
    },

    into(layer, draw) {
      const saved = [t, camX, camY, left, top, right, bottom];
      t = layer;
      camX = 0;
      camY = 0;
      open();
      draw();
      [t, camX, camY, left, top, right, bottom] = saved;
    },

    cam(x, y) {
      camX = x;
      camY = y;
    },

    clip(x, y, w, h) {
      left = Math.max(0, x + camX);
      top = Math.max(0, y + camY);
      right = Math.min(t.w, x + camX + w);
      bottom = Math.min(t.h, y + camY + h);
    },

    unclip: open,

    copy(layer) {
      t.data.set(layer.data);
    },

    px(x, y, c) {
      dot(Math.round(x) + camX, Math.round(y) + camY, c);
    },

    rect(x, y, w, h, c, level = 16) {
      const x0 = Math.round(x) + camX;
      const y0 = Math.round(y) + camY;
      for (let row = 0; row < h; row++) span(x0, x0 + w - 1, y0 + row, c, level);
    },

    line(x0, y0, x1, y1, c) {
      x0 = Math.round(x0) + camX;
      y0 = Math.round(y0) + camY;
      x1 = Math.round(x1) + camX;
      y1 = Math.round(y1) + camY;
      const dx = Math.abs(x1 - x0);
      const dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (let guard = 0; guard < 4096; guard++) {
        dot(x0, y0, c);
        if (x0 === x1 && y0 === y1) return;
        const e2 = err * 2;
        if (e2 >= dy) {
          err += dy;
          x0 += sx;
        }
        if (e2 <= dx) {
          err += dx;
          y0 += sy;
        }
      }
    },

    disc(cx, cy, r, c, level = 16) {
      pix.band(cx, cy, -1, r, c, level);
    },

    band(cx, cy, inner, outer, c, level = 16) {
      if (outer < 0) return;
      cx = Math.round(cx) + camX;
      cy = Math.round(cy) + camY;
      const far = outer * outer + outer * 0.7;
      const near = inner * inner + inner * 0.7;
      const reach = Math.ceil(outer);
      for (let dy = -reach; dy <= reach; dy++) {
        const d = far - dy * dy;
        if (d < 0) continue;
        const half = Math.floor(Math.sqrt(d));
        const hole = inner < 0 || near - dy * dy < 0 ? -1 : Math.floor(Math.sqrt(near - dy * dy));
        if (hole < 0) span(cx - half, cx + half, cy + dy, c, level);
        else if (hole < half) {
          span(cx - half, cx - hole - 1, cy + dy, c, level);
          span(cx + hole + 1, cx + half, cy + dy, c, level);
        }
      }
    },

    oval(cx, cy, rx, ry, c) {
      const steps = Math.ceil(Math.max(rx, ry) * 7) + 8;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        dot(Math.round(cx + Math.cos(a) * rx) + camX, Math.round(cy + Math.sin(a) * ry) + camY, c);
      }
    },

    blit(s, x, y, { flip = false, tint = -1, map = null } = {}) {
      const x0 = Math.round(x) + camX;
      const y0 = Math.round(y) + camY;
      for (let sy = 0; sy < s.h; sy++) {
        const ty = y0 + sy;
        if (ty < top || ty >= bottom) continue;
        const from = sy * s.w;
        const to = ty * t.w;
        for (let sx = 0; sx < s.w; sx++) {
          const v = s.data[from + (flip ? s.w - 1 - sx : sx)];
          const tx = x0 + sx;
          if (v === NONE || tx < left || tx >= right) continue;
          t.data[to + tx] = tint >= 0 ? tint : map ? map[v] : v;
        }
      }
    },

    bits(g, x, y, c) {
      const x0 = Math.round(x) + camX;
      const y0 = Math.round(y) + camY;
      for (let gy = 0; gy < g.h; gy++) {
        const ty = y0 + gy;
        if (ty < top || ty >= bottom) continue;
        const from = gy * g.w;
        const to = ty * t.w;
        for (let gx = 0; gx < g.w; gx++) {
          const tx = x0 + gx;
          if (g.bits[from + gx] && tx >= left && tx < right) t.data[to + tx] = c;
        }
      }
    },

    swap(map) {
      for (let i = 0; i < BASE.length; i++) lut[i] = BASE[map ? map[i] : i];
    },

    show() {
      const data = screen.data;
      for (let i = 0; i < data.length; i++) out[i] = lut[data[i]];
      low.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(low.canvas, 0, 0, screen.w * zoom, screen.h * zoom);
    },
  };

  return pix;
})();
