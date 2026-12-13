"use strict";

const Fx = (() => {
  const C = Pix.C;
  const MAX = 900;
  const SHAKE_MAX = 7;
  const parts = [];
  const beams = [];
  const rings = [];
  const bursts = [];
  let trauma = 0;
  let shakeX = 0;
  let shakeY = 0;
  let steady = false;
  let glare = 0;

  function add(p) {
    if (parts.length < MAX) parts.push(p);
  }

  function spray(n, make) {
    for (let i = 0; i < n; i++) add(make(Math.random() * Math.PI * 2, Math.random()));
  }

  const cool = (c, t) => (t > 0.75 ? C.cream : t > 0.3 ? c : Pix.DIM[c]);

  const fx = {
    sparks(x, y, n, color, speed = 80, life = 0.6, up = 0) {
      spray(n, (a, r) => ({
        kind: "spark",
        x,
        y,
        vx: Math.cos(a) * speed * (0.3 + r),
        vy: Math.sin(a) * speed * (0.3 + r) - up,
        life: life * (0.5 + Math.random() * 0.7),
        max: 0,
        size: Math.random() < 0.25 ? 2 : 1,
        color,
        drag: 2.2,
        grav: 95,
      }));
    },

    ember(x, y, vx, vy, color) {
      add({ kind: "ember", x, y, vx, vy, life: 0.35 + Math.random() * 0.45, max: 0, size: 1, color, drag: 1.5, grav: -6 });
    },

    debris(x, y, n, r) {
      spray(n, (a, s) => ({
        kind: "chunk",
        x: x + Math.cos(a) * r * 0.4,
        y: y + Math.sin(a) * r * 0.4,
        vx: Math.cos(a) * (24 + s * 66),
        vy: Math.sin(a) * (24 + s * 66) - 22,
        life: 0.55 + Math.random() * 0.45,
        max: 0,
        size: r > 16 && Math.random() < 0.4 ? 4 : Math.random() < 0.5 ? 3 : 2,
        color: C.rock,
        drag: 0.6,
        grav: 130,
      }));
    },

    smoke(x, y, n, r) {
      spray(n, (a, s) => ({
        kind: "puff",
        x: x + Math.cos(a) * r * s * 0.6,
        y: y + Math.sin(a) * r * s * 0.6,
        vx: Math.cos(a) * 8 * s,
        vy: Math.sin(a) * 8 * s - 5,
        life: 0.7 + Math.random() * 0.5,
        max: 0,
        size: r * (0.25 + Math.random() * 0.2),
        grow: r * 0.45,
        color: C.rock,
        drag: 1.2,
        grav: -3,
      }));
    },

    shards(points, color) {
      for (const pt of points) {
        add({ kind: "shard", x: pt.x, y: pt.y, vx: (Math.random() - 0.5) * 44, vy: -10 - Math.random() * 34, life: 1.1 + Math.random() * 0.9, max: 0, size: Math.random() < 0.5 ? 2 : 1, color, drag: 0.4, grav: 110 });
      }
    },

    rise(x, y, n, color) {
      for (let i = 0; i < n; i++) {
        add({ kind: "glint", x: x + (Math.random() - 0.5) * 12, y: y - Math.random() * 6, vx: (Math.random() - 0.5) * 8, vy: -14 - Math.random() * 22, life: 0.8 + Math.random() * 0.7, max: 0, size: 1, color, drag: 0.8, grav: -6 });
      }
    },

    flash(x, y, r, color, life = 0.14) {
      add({ kind: "flash", x, y, vx: 0, vy: 0, life, max: 0, size: r, color, drag: 0, grav: 0 });
    },

    ring(x, y, from, to, color, life = 0.45, wide = false, squash = 1) {
      rings.push({ x, y, from, to, color, life, max: life, wide, squash });
    },

    burst(x, y, r, big = false) {
      const life = big ? 0.62 : 0.42;
      bursts.push({ x, y, r, life, max: life });
      if (big) glare = 0.06;
    },

    beam(x1, y1, x2, y2, color) {
      beams.push({ x1, y1, x2, y2, color, life: 0.22, max: 0.22 });
    },

    steady(on) {
      steady = on;
    },

    kick(power) {
      trauma = Math.min(SHAKE_MAX, trauma + power);
    },

    palette() {
      return glare > 0 ? Pix.LIT : null;
    },

    get shakeX() {
      return shakeX;
    },

    get shakeY() {
      return shakeY;
    },

    update(dt) {
      trauma = Math.max(0, trauma - trauma * 6 * dt - 1.5 * dt);
      shakeX = steady ? 0 : Math.round((Math.random() * 2 - 1) * trauma);
      shakeY = steady ? 0 : Math.round((Math.random() * 2 - 1) * trauma);
      glare = Math.max(0, glare - dt);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (!p.max) p.max = p.life;
        p.life -= dt;
        if (p.life <= 0) {
          parts[i] = parts[parts.length - 1];
          parts.pop();
          continue;
        }
        const drag = Math.exp(-p.drag * dt);
        p.vx *= drag;
        p.vy = p.vy * drag + p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (const list of [beams, rings, bursts]) {
        for (let i = list.length - 1; i >= 0; i--) {
          list[i].life -= dt;
          if (list[i].life <= 0) list.splice(i, 1);
        }
      }
    },

    drawUnder() {
      for (const p of parts) {
        const t = p.life / p.max;
        if (p.kind === "puff") Pix.disc(p.x, p.y, p.size + p.grow * (1 - t), t > 0.65 ? C.wine : p.color, t > 0.65 ? 12 : t > 0.35 ? 7 : 3);
        else if (p.kind === "chunk") {
          Pix.rect(p.x, p.y, p.size, p.size, p.color);
          Pix.px(p.x, p.y, t > 0.6 ? C.orange : C.stone);
        }
      }
    },

    drawOver() {
      for (const b of bursts) {
        const u = 1 - b.life / b.max;
        if (u < 0.14) Pix.disc(b.x, b.y, b.r * 0.9, C.cream);
        else if (u < 0.3) {
          Pix.disc(b.x, b.y, b.r * 1.25, C.amber);
          Pix.disc(b.x, b.y, b.r * 0.75, C.cream);
        } else if (u < 0.48) {
          Pix.disc(b.x, b.y, b.r * 1.5, C.orange);
          Pix.disc(b.x, b.y, b.r, C.amber, 8);
        } else if (u < 0.68) Pix.band(b.x, b.y, b.r * 0.9, b.r * 1.65, C.red, 8);
        else Pix.band(b.x, b.y, b.r * 1.3, b.r * 1.75, C.wine, u < 0.85 ? 6 : 3);
      }
      for (const r of rings) {
        const t = r.life / r.max;
        const rad = lerp(r.from, r.to, 1 - t * t);
        const c = cool(r.color, t);
        Pix.oval(r.x, r.y, rad, rad * r.squash, c);
        if (r.wide) Pix.oval(r.x, r.y, rad - 1, (rad - 1) * r.squash, c);
      }
      for (const b of beams) {
        const t = b.life / b.max;
        const flat = Math.abs(b.x2 - b.x1) > Math.abs(b.y2 - b.y1);
        const ox = flat ? 0 : 1;
        const oy = flat ? 1 : 0;
        if (t > 0.55) {
          Pix.line(b.x1 - ox, b.y1 - oy, b.x2 - ox, b.y2 - oy, b.color);
          Pix.line(b.x1 + ox, b.y1 + oy, b.x2 + ox, b.y2 + oy, b.color);
          Pix.line(b.x1, b.y1, b.x2, b.y2, C.cream);
        } else if (t > 0.25) Pix.line(b.x1, b.y1, b.x2, b.y2, b.color);
        else {
          const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1) || 1;
          for (let d = 0; d <= len; d += 3) Pix.px(lerp(b.x1, b.x2, d / len), lerp(b.y1, b.y2, d / len), Pix.DIM[b.color]);
        }
      }
      for (const p of parts) {
        const t = p.life / p.max;
        if (p.kind === "spark") {
          Pix.px(p.x - p.vx * 0.03, p.y - p.vy * 0.03, Pix.DIM[p.color]);
          Pix.rect(p.x, p.y, p.size, p.size, cool(p.color, t));
        } else if (p.kind === "ember") Pix.px(p.x, p.y, t > 0.6 ? p.color : t > 0.3 ? Pix.DIM[p.color] : Pix.DIM[Pix.DIM[p.color]]);
        else if (p.kind === "shard") Pix.rect(p.x, p.y, p.size, 1, t < 0.3 || Math.floor(p.life * 14) % 3 === 0 ? Pix.DIM[p.color] : p.color);
        else if (p.kind === "glint") {
          const c = cool(p.color, t);
          Pix.px(p.x, p.y, c);
          if (t > 0.45 && Math.floor(p.life * 10) % 2) {
            Pix.px(p.x - 1, p.y, c);
            Pix.px(p.x + 1, p.y, c);
            Pix.px(p.x, p.y - 1, c);
            Pix.px(p.x, p.y + 1, c);
          }
        } else if (p.kind === "flash") {
          if (t > 0.5) Pix.disc(p.x, p.y, p.size, C.cream);
          else Pix.disc(p.x, p.y, p.size * 1.2, p.color, 8);
        }
      }
    },
  };

  return fx;
})();
