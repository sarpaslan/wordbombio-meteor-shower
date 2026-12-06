"use strict";

const Rocks = (() => {
  const C = Pix.C;
  const BOSS = 3;
  const FLAME = [
    [C.red, 0, 1],
    [C.orange, 2, 0.74],
    [C.amber, 4, 0.48],
  ];
  const BOSS_FLAME = [
    [C.wine, 0, 1],
    [C.red, 3, 0.78],
    [C.orange, 7, 0.5],
  ];
  const EYE = Pix.sprite(["000....", "08800..", "0888800", "0868880", ".088880", "..0000."]);
  const SQUINT = Pix.sprite([".......", ".......", "0000000", "0888880", "0000000", "......."]);
  const shapes = new Map();
  const pops = new Map();

  const noise = (n) => (Math.imul(n ^ (n >>> 15), 2246822519) >>> 0) % 997;

  function hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  function shape(rock, at) {
    let s = shapes.get(rock.id);
    if (s) return s;
    const rand = seeded(hash(rock.id));
    const r = at.r;
    const boss = rock.k === BOSS;
    const n = 8 + Math.floor(rand() * 3);
    const pts = Array.from({ length: n }, (_, i) => {
      const a = ((i + (rand() - 0.5) * 0.5) / n) * Math.PI * 2;
      const d = r * (0.8 + rand() * 0.2);
      return [Math.cos(a) * d, Math.sin(a) * d];
    });
    const size = r * 2 + 3;
    const mid = r + 1;
    const mask = new Uint8Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const px = x - mid;
        const py = y - mid;
        let inside = false;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const [ax, ay] = pts[i];
          const [bx, by] = pts[j];
          if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
        }
        mask[y * size + x] = inside ? 1 : 0;
      }
    }
    const has = (x, y) => x >= 0 && y >= 0 && x < size && y < size && mask[y * size + x] === 1;
    const body = Pix.layer(size, size);
    const heat = boss ? [C.orange, C.red, C.red] : [C.amber, C.orange, C.red];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!has(x, y)) {
          if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) body.data[y * size + x] = C.ink;
          continue;
        }
        let depth = 0;
        while (depth < 7 && has(Math.round(x + at.dx * (depth + 1)), Math.round(y + at.dy * (depth + 1)))) depth++;
        const lit = (-(x - mid) * 0.55 - (y - mid) * 0.83) / r;
        const even = (x + y) % 2 === 0;
        let c = boss ? C.wine : C.rock;
        if (lit > 0.52 || (lit > 0.3 && even)) c = boss ? C.rock : C.stone;
        if (depth < 1) c = heat[0];
        else if (depth < 3) c = heat[1];
        else if (depth < 5 && even) c = heat[2];
        body.data[y * size + x] = c;
      }
    }
    for (let i = 0; i < (boss ? 0 : r > 10 ? 3 : 2); i++) {
      const a = Math.PI * (0.9 + rand() * 0.9);
      const d = r * (0.15 + rand() * 0.4);
      const x = Math.round(mid + Math.cos(a) * d);
      const y = Math.round(mid + Math.sin(a) * d);
      if (!has(x, y) || !has(x + 1, y + 1)) continue;
      body.data[y * size + x] = C.ink;
      body.data[y * size + x + 1] = C.ink;
      body.data[(y + 1) * size + x + 1] = C.stone;
    }
    const cracks = [];
    for (let i = 0; i < (boss ? 7 : Math.min(6, rock.m - 1)); i++) {
      let a = rand() * Math.PI * 2;
      let x = Math.cos(a) * r * 0.2;
      let y = Math.sin(a) * r * 0.2;
      const path = [];
      for (let step = 0; step < r * 1.1; step++) {
        a += (rand() - 0.5) * 1.3;
        x += Math.cos(a);
        y += Math.sin(a);
        if (!has(Math.round(x + mid), Math.round(y + mid))) break;
        path.push([Math.round(x), Math.round(y)]);
      }
      cracks.push(path);
    }
    s = { body, mid, cracks, seed: Math.floor(rand() * 1000) };
    shapes.set(rock.id, s);
    return s;
  }

  function since(id, key) {
    const p = pops.get(id);
    return p && p[key] ? (performance.now() - p[key]) / 1000 : Infinity;
  }

  function mark(id, key) {
    const p = pops.get(id) || {};
    p[key] = performance.now();
    pops.set(id, p);
  }

  function trail(at, rock, s, time, x, y) {
    const boss = rock.k === BOSS;
    const frame = Math.floor(time * 12);
    const len = at.r * (boss ? 3 : 3.3);
    const n = boss ? 9 : 7;
    for (const [color, shrink, share] of boss ? BOSS_FLAME : FLAME) {
      for (let i = n; i >= 0; i--) {
        const rad = at.r * (1 - (i / n) * 0.9) - shrink;
        if (rad < 0.5) continue;
        const f = (i / n) * share;
        const sway = i > 1 ? (noise(s.seed + i * 7 + frame * 13) % 3) - 1 : 0;
        Pix.disc(x - at.dx * len * f - at.dy * sway, y - at.dy * len * f + at.dx * sway, rad, color, i / n > 0.7 ? 8 : 16);
      }
    }
  }

  function body(rock, s, x, y, flash) {
    Pix.blit(s.body, x - s.mid, y - s.mid, flash < 0.09 ? { tint: C.cream } : undefined);
    if (flash < 0.09) return;
    const lost = rock.k === BOSS ? Math.round((1 - rock.h / rock.m) * s.cracks.length) : rock.m - rock.h;
    for (let i = 0; i < Math.min(lost, s.cracks.length); i++) {
      for (const [cx, cy] of s.cracks[i]) Pix.px(x + cx, y + cy, C.ink);
    }
    if (rock.k !== BOSS) return;
    const eye = flash < 0.3 ? SQUINT : EYE;
    Pix.blit(eye, x - 10, y - 14);
    Pix.blit(eye, x + 3, y - 14, { flip: true });
  }

  function brackets(x, y, half, color) {
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        Pix.rect(x + sx * half - (sx > 0 ? 3 : 0), y + sy * half, 4, 1, color);
        Pix.rect(x + sx * half, y + sy * half - (sy > 0 ? 3 : 0), 1, 4, color);
      }
    }
  }

  function label(at, rock, aim, time, x, y) {
    const text = rock.s;
    const boss = rock.k === BOSS;
    const chars = Array.from(text).length;
    const mine = aim.typed.length >= chars && aim.typed.includes(text);
    const swap = since(rock.id, "swap");
    const top = y - 4 + (boss ? 5 : 0) - (swap < 0.24 ? Math.round(3 * (1 - swap / 0.24)) : 0);
    if (boss) {
      const mw = Font.width(text, Font.CHUNK) + 8;
      const mx = x - Math.floor(mw / 2);
      Pix.rect(mx + 1, top - 2, mw - 2, 13, C.ink);
      Pix.rect(mx, top - 1, mw, 11, C.ink);
      for (let i = 2; i < mw - 3; i += 4) {
        Pix.rect(mx + i, top - 2, 2, 1, C.sand);
        Pix.rect(mx + i + 1, top + 10, 2, 1, C.sand);
      }
    }
    Font.draw(text, x, top, Font.CHUNK, mine || swap < 0.12 ? C.amber : C.cream, C.ink, 0.5);
    if (mine && Math.floor(time * 6) % 3) brackets(x, y, at.r + 2 + (Math.floor(time * 3) % 2), aim.color);
    const others = aim.others.filter((o) => o.typed.length >= chars && o.typed.includes(text)).slice(0, 4);
    others.forEach((o, i) => {
      const ox = x + Math.round((i - (others.length - 1) / 2) * 5) - 1;
      Pix.rect(ox - 1, y - at.r - 7, 4, 4, C.ink);
      Pix.rect(ox, y - at.r - 6, 2, 2, o.color);
    });
  }

  function health(at, rock, x, y, flash) {
    if (rock.k === BOSS) {
      const step = rock.m > 16 ? 2 : 3;
      const w = rock.m * step - 1;
      const left = x - Math.floor(w / 2);
      const top = y + at.r + 3;
      Pix.rect(left - 1, top - 1, w + 2, 5, C.ink);
      for (let i = 0; i < rock.m; i++) Pix.rect(left + i * step, top, step - 1, 3, i < rock.h ? (flash < 0.12 ? C.cream : C.red) : C.wine);
      return;
    }
    if (rock.m < 2) return;
    const left = x - Math.floor((rock.m * 4 - 1) / 2);
    Pix.rect(left - 1, y + 6, rock.m * 4 + 1, 4, C.ink);
    for (let i = 0; i < rock.m; i++) Pix.rect(left + i * 4, y + 7, 3, 2, i < rock.h ? C.cream : C.rock);
  }

  return {
    hit(id) {
      mark(id, "hit");
    },

    swap(id) {
      mark(id, "swap");
    },

    prune(ids) {
      for (const id of [...shapes.keys()]) if (!ids.has(id)) shapes.delete(id);
      for (const id of [...pops.keys()]) if (!ids.has(id)) pops.delete(id);
    },

    update(dt, list, now) {
      for (const rock of list) {
        const at = Stage.rock(rock, now);
        const boss = rock.k === BOSS;
        if (Math.random() < dt * (boss ? 26 : 11)) {
          const back = at.r * (1.2 + Math.random() * 1.6);
          Fx.ember(at.x - at.dx * back + (Math.random() - 0.5) * at.r, at.y - at.dy * back, -at.dx * 10 + (Math.random() - 0.5) * 10, -at.dy * 10 - Math.random() * 6, boss ? C.red : C.amber);
        }
        if (at.p >= 1 && Math.random() < dt * 30) Fx.sparks(at.x, at.y + at.r * 0.7, 2, C.mint, 50, 0.35, 30);
      }
    },

    draw(list, now, time, aim) {
      const placed = list.map((rock) => {
        const at = Stage.rock(rock, now);
        const flash = since(rock.id, "hit");
        const shake = flash < 0.16 || at.p >= 1 ? 1 : 0;
        const x = Math.round(at.x) + shake * (Math.floor(Math.random() * 3) - 1);
        const y = Math.round(at.y) + shake * (Math.floor(Math.random() * 3) - 1);
        return { rock, at, s: shape(rock, at), x, y, flash };
      });
      for (const { rock, at, s, x, y } of placed) trail(at, rock, s, time, x, y);
      for (const { rock, s, x, y, flash } of placed) body(rock, s, x, y, flash);
      for (const { rock, at, x, y, flash } of placed) {
        health(at, rock, x, y, flash);
        label(at, rock, aim, time, x, y);
      }
    },

    marks(list, now, time) {
      for (const rock of list) {
        const p = clamp((now - rock.t) / rock.d, 0, 1);
        if (p < 0.4 || Math.floor(time * (p < 0.75 ? 3 : 7)) % 2) continue;
        City.warn(rock.e, Math.round(Stage.radius(rock.k) * 0.8), rock.k === BOSS ? C.red : C.orange);
      }
    },
  };
})();
