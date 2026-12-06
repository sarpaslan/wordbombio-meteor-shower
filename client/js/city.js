"use strict";

const City = (() => {
  const C = Pix.C;
  const LIGHTS_OUT = [0, 1, 2, 3, 4, 5, 13, 13, 1, 11, 11, 11, 12, 13, 11, 1];
  const BLOOD = [0, 1, 2, 3, 4, 5, 9, 10, 8, 9, 10, 11, 12, 13, 14, 15];
  const TANK = Pix.sprite([".000.", "00000", "00000", ".0.0.", ".0.0."]);
  const CRATERS = [
    [-0.35, -0.25, 1.7],
    [0.3, 0.4, 1.2],
    [0.15, -0.5, 0.6],
    [-0.25, 0.5, 0.6],
  ];

  let sky = null;
  let town = null;
  let townY = 0;
  let moon = null;
  let moonAt = { x: 0, y: 0 };
  let domeYs = new Int16Array(2);
  let keep = new Uint8Array(2);
  let twinkles = [];
  let lamps = [];
  let beacons = [];
  let ruins = [];
  let marquee = null;
  let chimney = null;
  let puffs = [];
  let nextPuff = 0;
  let ripples = [];
  let shooting = null;
  let nextShooting = 3;
  let hurt = 0;
  let heal = 0;
  let alarm = 0;
  let dark = 0;
  let darkTarget = 0;
  let broken = false;

  function moonSprite(r) {
    const s = Pix.layer(r * 2 + 1, r * 2 + 1);
    Pix.into(s, () => {
      Pix.disc(r, r, r, C.cream);
      for (const [cx, cy, cr] of CRATERS) Pix.disc(r + cx * r, r + cy * r, cr, C.sand);
      for (let y = 0; y < s.h; y++) {
        for (let x = 0; x < s.w; x++) {
          if (s.data[y * s.w + x] === Pix.NONE) continue;
          const d = Math.hypot(x - r * 0.62, y - r * 0.62) / r;
          if (d > 1.22 || (d > 1.02 && (x + y) % 2 === 0)) Pix.px(x, y, C.sand);
        }
      }
    });
    return s;
  }

  function paintSky(rand) {
    const w = Stage.w;
    const floor = Stage.wallY;
    for (let y = 0; y < floor; y++) {
      const t = y / floor;
      Pix.rect(0, y, w, 1, C.night);
      if (t < 0.34) Pix.rect(0, y, w, 1, C.ink, Math.round((1 - t / 0.34) * 16));
      else if (t > 0.6) Pix.rect(0, y, w, 1, C.deep, Math.round(((t - 0.6) / 0.4) * 7));
    }
    Pix.rect(0, floor, w, Stage.h - floor, C.ink);
    const count = clamp(Math.round((w * Stage.domeEdge) / 1200), 14, 48);
    for (let i = 0; i < count; i++) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(rand() * (Stage.domeEdge - 8));
      if (y < domeYs[x] - 4) Pix.px(x, y, rand() < 0.3 ? C.sage : C.moss);
    }
    twinkles = [];
    for (let i = 0; i < 6 + Math.round(w / 50); i++) {
      const x = 3 + Math.floor(rand() * (w - 6));
      const y = 3 + Math.floor(rand() * (Stage.domeTop - 12));
      twinkles.push({ x, y, phase: rand() * 6.28, speed: 0.5 + rand() * 1.6, big: i % 4 === 0 });
    }
  }

  function paintTown(rand) {
    const w = Stage.w;
    const H = town.h;
    const room = (x) => Math.floor(Stage.wallY - Stage.domeY(clamp(x / w, 0, 1))) - 6;

    const lit = (x, y, bw, bh, chance) => {
      const on = rand() < chance;
      Pix.rect(x, y, bw, bh, on ? C.amber : C.night);
      if (on && rand() < 0.14) lamps.push({ x, y: y + townY, w: bw, h: bh, phase: rand() * 6.28, speed: 0.4 + rand() * 1.4 });
    };

    const tower = (x, rm) => {
      const cols = 2 + Math.floor(rand() * 2);
      const bw = cols * 4 + 3;
      const rows = clamp(Math.floor((rm * (0.5 + rand() * 0.42) - 4) / 5), 1, 12);
      const bh = rows * 5 + 4;
      Pix.rect(x, H - bh, bw, bh, C.ink);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) lit(x + 2 + c * 4, H - bh + 3 + r * 5, 2, 3, 0.45);
      const spare = rm - bh;
      const pick = rand();
      if (spare >= 6 && pick < 0.35) Pix.blit(TANK, x + Math.floor((bw - TANK.w) / 2), H - bh - TANK.h);
      else if (spare >= 8 && pick < 0.6) {
        const ax = x + 2 + Math.floor(rand() * (bw - 4));
        Pix.rect(ax, H - bh - 6, 1, 6, C.ink);
        beacons.push({ x: ax, y: townY + H - bh - 7, phase: rand() * 6.28 });
      } else if (spare >= 3 && pick < 0.8) Pix.rect(x + 2, H - bh - 2, 4, 2, C.ink);
      ruins.push({ x: x + bw / 2, y: townY + H - bh });
      return bw;
    };

    const shed = (x, rm) => {
      const bh = clamp(rm - 2, 3, 7);
      Pix.rect(x, H - bh, 9, bh, C.ink);
      lit(x + 2, H - bh + 2, 2, 2, 0.5);
      return 9;
    };

    const house = (x) => {
      Pix.rect(x, H - 6, 11, 6, C.ink);
      for (let i = 0; i < 6; i++) Pix.rect(x - 1 + i, H - 7 - i, 13 - i * 2, 1, C.ink);
      Pix.rect(x + 8, H - 12, 2, 4, C.ink);
      lit(x + 2, H - 4, 2, 2, 0.8);
      Pix.rect(x + 7, H - 3, 2, 3, C.night);
      return 11;
    };

    const factory = (x, rm) => {
      const bw = 25;
      Pix.rect(x, H - 8, bw, 8, C.ink);
      for (let tooth = 0; tooth < 3; tooth++) for (let i = 0; i < 4; i++) Pix.rect(x + tooth * 8, H - 9 - i, 8 - i * 2, 1, C.ink);
      for (let i = 0; i < 4; i++) lit(x + 2 + i * 6, H - 5, 3, 2, 0.75);
      const tall = clamp(rm - 2, 12, 24);
      Pix.rect(x + bw - 4, H - tall, 3, tall, C.ink);
      Pix.rect(x + bw - 4, H - tall + 2, 3, 1, C.red);
      chimney = { x: x + bw - 3, y: townY + H - tall - 1 };
      return bw;
    };

    const clock = (x, rm) => {
      const bh = clamp(Math.round(rm * 0.86) - 5, 12, 60);
      Pix.rect(x, H - bh, 9, bh, C.ink);
      for (let i = 0; i < 5; i++) Pix.rect(x + i, H - bh - 1 - i, 9 - i * 2, 1, C.ink);
      Pix.disc(x + 4, H - bh + 4, 2, C.cream);
      Pix.px(x + 4, H - bh + 4, C.ink);
      Pix.px(x + 4, H - bh + 3, C.ink);
      Pix.px(x + 5, H - bh + 4, C.ink);
      for (let y = H - bh + 10; y < H - 4; y += 6) lit(x + 4, y, 1, 3, 0.7);
      ruins.push({ x: x + 4, y: townY + H - bh });
      return 9;
    };

    const hall = (x) => {
      Pix.rect(x, H - 9, 21, 9, C.ink);
      for (let i = 0; i < 4; i++) lit(x + 2 + i * 5, H - 6, 2, 3, 0.6);
      Pix.rect(x + 4, H - 11, 1, 2, C.ink);
      Pix.rect(x + 16, H - 11, 1, 2, C.ink);
      Pix.rect(x + 2, H - 17, 17, 6, C.ink);
      Pix.rect(x + 3, H - 16, 15, 4, C.night);
      marquee = { x: x + 4, y: townY + H - 15 };
      return 21;
    };

    const dish = (x) => {
      Pix.rect(x, H - 5, 15, 5, C.ink);
      Pix.disc(x + 7, H - 5, 6, C.ink);
      Pix.line(x + 7, H - 11, x + 4, H - 7, C.deep);
      Pix.line(x + 9, H - 10, x + 13, H - 14, C.ink);
      Pix.line(x + 10, H - 10, x + 14, H - 14, C.ink);
      lit(x + 2, H - 3, 2, 2, 1);
      lit(x + 11, H - 3, 2, 2, 0.5);
      return 15;
    };

    const mast = (x, rm) => {
      const tall = clamp(Math.round(rm * 0.9), 12, 46);
      for (let y = 0; y < tall; y++) {
        const half = Math.round((1 - y / tall) * 3);
        Pix.px(x + 3 - half, H - 1 - y, C.ink);
        Pix.px(x + 3 + half, H - 1 - y, C.ink);
        if (y % 4 === 2) Pix.rect(x + 3 - half, H - 1 - y, half * 2 + 1, 1, C.ink);
      }
      beacons.push({ x: x + 3, y: townY + H - tall - 1, phase: 0 });
      return 7;
    };

    let x = -3 - Math.floor(rand() * 5);
    while (x < w + 3) {
      const bw = 8 + Math.floor(rand() * 9);
      const rm = room(x + bw / 2);
      const bh = Math.max(5, Math.round(rm * (0.5 + rand() * 0.42)));
      Pix.rect(x, H - bh, bw, bh, C.moss);
      if (bw > 10 && rand() < 0.45 && bh + 4 < rm) Pix.rect(x + 2, H - bh - 3, bw - 5, 3, C.moss);
      else if (rand() < 0.3 && bh + 5 < rm) Pix.rect(x + Math.floor(bw / 2), H - bh - 4, 1, 4, C.moss);
      x += bw + Math.floor(rand() * 3);
    }

    const landmarks = [
      [0.09, factory, 14],
      [0.36, clock, 18],
      [0.56, hall, 18],
      [0.84, dish, 15],
      [0.93, mast, 14],
    ];
    x = -2;
    while (x < w + 2) {
      const next = landmarks[0];
      const rm = room(x + 6);
      let used = 0;
      if (next && x >= next[0] * w - 6) {
        landmarks.shift();
        if (rm < next[2]) continue;
        used = next[1](x, rm);
      } else if (rm < 13) used = shed(x, rm);
      else if (rm < 19 && rand() < 0.75) used = house(x);
      else used = tower(x, rm);
      x += used + 1 + Math.floor(rand() * 2);
    }
  }

  function build() {
    const rand = seeded(7);
    const w = Stage.w;
    domeYs = new Int16Array(w + 1);
    keep = new Uint8Array(w + 1);
    for (let x = 0; x <= w; x++) {
      domeYs[x] = Math.round(Stage.domeY((x + 0.5) / w));
      keep[x] = Math.floor(rand() * 256);
    }
    sky = Pix.layer(w, Stage.h);
    Pix.into(sky, () => paintSky(rand));
    const r = w < 240 ? 8 : 10;
    moon = moonSprite(r);
    moonAt = { x: Math.round(w * 0.82) - r, y: Math.max(20, Math.round(Stage.domeTop * 0.3)) - r };
    townY = Stage.domeTop - 6;
    town = Pix.layer(w, Math.max(1, Stage.wallY - townY));
    lamps = [];
    beacons = [];
    ruins = [];
    puffs = [];
    marquee = null;
    chimney = null;
    Pix.into(town, () => paintTown(rand));
  }

  function drawStars(time) {
    for (const s of twinkles) {
      const glow = Math.sin(time * s.speed + s.phase);
      if (glow < -0.6) continue;
      Pix.px(s.x, s.y, glow > 0 ? C.cream : C.sage);
      if (!s.big || glow < 0.55) continue;
      Pix.px(s.x - 1, s.y, C.sage);
      Pix.px(s.x + 1, s.y, C.sage);
      Pix.px(s.x, s.y - 1, C.sage);
      Pix.px(s.x, s.y + 1, C.sage);
    }
  }

  function drawShooting() {
    if (!shooting) return;
    const s = shooting;
    const len = Math.hypot(s.vx, s.vy);
    Pix.line(s.x - (s.vx / len) * 9, s.y - (s.vy / len) * 9, s.x - (s.vx / len) * 4, s.y - (s.vy / len) * 4, C.moss);
    Pix.line(s.x - (s.vx / len) * 4, s.y - (s.vy / len) * 4, s.x, s.y, C.sage);
    Pix.px(s.x, s.y, C.cream);
  }

  function drawSmoke() {
    for (const p of puffs) {
      const x = p.x + p.drift * p.age;
      const y = p.y - 5 * p.age;
      if (p.age < 0.7) Pix.rect(x, y, 2, 2, C.stone);
      else if (p.age < 1.5) Pix.rect(x - 1, y - 1, 3, 3, C.stone, 10);
      else Pix.rect(x - 1, y - 1, 3, 3, C.rock, p.age < 2.2 ? 8 : 4);
    }
  }

  return {
    build,

    ripple(nx, power) {
      ripples.push({ nx, age: 0, power });
      hurt = Math.min(1, hurt + 0.5 + power * 0.15);
    },

    heal() {
      heal = 1;
    },

    alarm() {
      alarm = 1;
    },

    shatter() {
      broken = true;
      const points = [];
      for (let x = 0; x < Stage.w; x += 2) points.push({ x, y: domeYs[x] });
      Fx.shards(points, C.mint);
    },

    mood(over) {
      darkTarget = over ? 1 : 0;
      broken = over;
    },

    update(dt, quiet) {
      for (const r of ripples) r.age += dt;
      ripples = ripples.filter((r) => r.age < 0.9);
      hurt = Math.max(0, hurt - dt * 2.2);
      heal = Math.max(0, heal - dt * 1.2);
      alarm = Math.max(0, alarm - dt * 0.45);
      dark = lerp(dark, darkTarget, 1 - Math.exp(-dt * (darkTarget ? 2.2 : 4)));
      for (const p of puffs) p.age += dt;
      puffs = puffs.filter((p) => p.age < 2.8);
      nextPuff -= dt;
      if (nextPuff <= 0) {
        nextPuff = dark > 0.5 ? 0.3 : 0.75;
        const from = dark > 0.5 ? ruins[Math.floor(Math.random() * ruins.length)] : chimney;
        if (from) puffs.push({ x: from.x, y: from.y, age: 0, drift: -1 - Math.random() * 2 });
      }
      if (shooting) {
        shooting.life -= dt;
        shooting.x += shooting.vx * dt;
        shooting.y += shooting.vy * dt;
        if (shooting.life <= 0) shooting = null;
      }
      nextShooting -= dt;
      if (quiet && !shooting && nextShooting <= 0) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        shooting = { x: Stage.w * (0.2 + Math.random() * 0.6), y: Stage.domeEdge * Math.random() * 0.4, vx: dir * (90 + Math.random() * 60), vy: 40 + Math.random() * 30, life: 0.8 };
        nextShooting = 4 + Math.random() * 6;
      }
    },

    drawSky(time, danger, boss) {
      Pix.copy(sky);
      const pulse = alarm > 0 ? alarm * (Math.sin(time * 9) > 0 ? 1 : 0.35) : 0;
      const red = Math.max(danger * 0.6, pulse);
      if (red > 0.02) {
        const from = Math.max(0, Stage.domeTop - 40);
        for (let y = from; y < Stage.wallY; y++) {
          const t = (y - from) / (Stage.wallY - from);
          Pix.rect(0, y, Stage.w, 1, C.wine, Math.round(t * red * 15));
          if (pulse > 0.02) Pix.rect(0, y, Stage.w, 1, C.red, Math.round(t * t * pulse * 7));
        }
      }
      drawStars(time);
      Pix.blit(moon, moonAt.x, moonAt.y, boss ? { map: BLOOD } : undefined);
      drawShooting();
    },

    drawCity(time, level) {
      const out = dark > 0.5 || (hurt > 0.15 && Math.floor(time * 12) % 2 === 0);
      if (!broken) {
        const glass = Math.round(5 + 11 * clamp(level, 0, 1));
        for (let x = 0; x < Stage.w; x++) {
          const y = domeYs[x] + 1;
          Pix.rect(x, y, 1, Stage.wallY - y, C.deep, glass);
          if (heal > 0.05) Pix.rect(x, y, 1, Stage.wallY - y, C.moss, Math.round(heal * 7));
          else if (hurt > 0.3) Pix.rect(x, y, 1, Stage.wallY - y, C.wine, Math.round(hurt * 5));
        }
      }
      Pix.blit(town, 0, townY, out ? { map: LIGHTS_OUT } : undefined);
      if (!out) {
        for (const l of lamps) if (Math.sin(time * l.speed + l.phase) < -0.55) Pix.rect(l.x, l.y, l.w, l.h, C.night);
        for (const b of beacons) if (Math.sin(time * 2.2 + b.phase) > 0) Pix.px(b.x, b.y, C.red);
        if (marquee) {
          const step = Math.floor(time * 3);
          for (let i = 0; i < 7; i++) Pix.rect(marquee.x + i * 2, marquee.y, 1, 2, (i + step) % 3 === 0 ? C.cream : (i + step) % 3 === 1 ? C.amber : C.wine);
        }
      }
      drawSmoke();
    },

    drawShield(time, level) {
      if (broken) return;
      const w = Stage.w;
      const a = clamp(level, 0, 1);
      const low = a < 0.3;
      const line = hurt > 0.45 ? C.cream : low && Math.floor(time * 5) % 2 ? C.red : C.mint;
      const faint = low ? C.wine : C.moss;
      const sweep = Math.round((((time * 0.11) % 1.6) - 0.3) * w);
      const mend = heal > 0 ? (1 - heal) * w * 0.55 : -99;
      for (let x = 0; x < w; x++) {
        const y = domeYs[x];
        const whole = keep[x] <= 60 + 195 * a;
        const bright = Math.abs(x - sweep) < 4 || Math.abs(Math.abs(x - w / 2) - mend) < 5;
        const reach = Math.max(1, Math.abs(domeYs[x + 1] - y));
        const from = Math.min(y, domeYs[x + 1] + 1);
        Pix.rect(x, from, 1, reach, bright ? C.cream : whole ? line : faint);
        if (whole && (x + y) % 2 === 0) Pix.px(x, from + reach, C.sage);
      }
      for (const r of ripples) {
        const reach = r.age * (130 + r.power * 45);
        for (const side of [-1, 1]) {
          const mid = Math.round(r.nx * w + side * reach);
          for (let x = Math.max(0, mid - 5); x <= Math.min(w - 1, mid + 5); x++) Pix.rect(x, domeYs[x] - 1, 1, 2, r.age < 0.6 ? C.cream : line);
        }
      }
    },

    warn(nx, half, color) {
      if (broken) return;
      const mid = Math.round(nx * Stage.w);
      for (let x = Math.max(0, mid - half); x <= Math.min(Stage.w - 1, mid + half); x++) Pix.rect(x, domeYs[x] - 1, 1, 2, color);
    },

    drawWall() {
      const y = Stage.wallY;
      const lost = dark > 0.5;
      Pix.rect(-12, y, Stage.w + 24, 1, lost ? C.rock : C.stone);
      Pix.rect(-12, y + 1, Stage.w + 24, 2, lost ? C.ink : C.rock);
      if (!lost) for (let x = 2; x < Stage.w; x += 6) Pix.px(x, y + 1, C.stone);
      Pix.rect(-12, y + 3, Stage.w + 24, Stage.h - y + 12, C.ink);
    },
  };
})();
