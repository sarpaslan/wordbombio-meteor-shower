"use strict";

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const lerp = (a, b, t) => a + (b - a) * t;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const Stage = (() => {
  const RADIUS = [10, 12, 14, 22];
  const MIN_W = 176;
  const MIN_H = 168;
  const TIGHT = 150;

  const stage = {
    w: MIN_W,
    h: MIN_H,
    scale: 1,
    css: 1,
    top: 0,
    view: { w: 1, h: 1 },
    wallY: 1,
    domeTop: 0,
    domeEdge: 0,
    box: { x: 0, y: 0, w: 1, h: 15 },

    resize(cssW, cssH, inset) {
      const dpr = window.devicePixelRatio || 1;
      const devW = Math.max(1, Math.round(cssW * dpr));
      const devH = Math.max(1, Math.round(cssH * dpr));
      stage.scale = Math.max(1, Math.floor(Math.min(devW / MIN_W, devH / MIN_H)));
      const roomy = Math.min(devW / MIN_W, devH / MIN_H) / stage.scale > 1.2;
      if (roomy && Math.min(devW, devH) / (stage.scale + 1) >= TIGHT) stage.scale++;
      stage.css = stage.scale / dpr;
      stage.view = { w: devW, h: devH };
      stage.w = Math.max(64, Math.ceil(devW / stage.scale));
      stage.h = Math.max(96, Math.ceil(devH / stage.scale));
      const boxW = Math.min(stage.w - 6, 170);
      stage.box = { x: Math.round((stage.w - boxW) / 2), y: stage.h - 17 - Math.ceil(inset / stage.css), w: boxW, h: 15 };
      stage.wallY = stage.box.y - 24;
      stage.domeTop = stage.wallY - clamp(Math.round(stage.h * 0.22), 34, 76);
      stage.domeEdge = stage.wallY - clamp(Math.round(stage.h * 0.1), 18, 34);
    },

    domeY(nx) {
      const c = nx * 2 - 1;
      return stage.domeTop + (stage.domeEdge - stage.domeTop) * c * c;
    },

    radius(kind) {
      return RADIUS[kind] || RADIUS[0];
    },

    point(nx, ny, r) {
      return { x: nx * stage.w, y: lerp(-r * 1.4, stage.domeY(nx) - r * 0.55, ny) };
    },

    rock(rock, now) {
      const r = stage.radius(rock.k);
      const p = clamp((now - rock.t) / rock.d, 0, 1);
      const nx = lerp(rock.x, rock.e, p);
      const at = stage.point(nx, lerp(rock.y, 1, p), r);
      const end = stage.point(rock.e, 1, r);
      const start = stage.point(rock.x, rock.y, r);
      const len = Math.hypot(end.x - start.x, end.y - start.y) || 1;
      return { x: at.x, y: at.y, r, p, dx: (end.x - start.x) / len, dy: (end.y - start.y) / len };
    },

    pan(x) {
      return clamp((x / stage.w) * 2 - 1, -1, 1) * 0.7;
    },
  };

  return stage;
})();
