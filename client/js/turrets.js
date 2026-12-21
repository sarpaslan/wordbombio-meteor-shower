"use strict";

const Turrets = (() => {
  const C = Pix.C;
  const COLORS = [C.sky, C.pink, C.amber, C.mint, C.orange, C.cream];
  const SIZES = [
    { face: 11, legs: 2, barrel: 7 },
    { face: 7, legs: 2, barrel: 5 },
    { face: 5, legs: 1, barrel: 4 },
  ];
  const HOLD_MS = 450;
  const RISE_MS = 650;
  const seen = new Map();
  const blanks = new Map();
  let order = [];

  const tint = (o) => COLORS[((Math.round(o) % COLORS.length) + COLORS.length) % COLORS.length];
  const spacing = () => Stage.w / (order.length + 1);
  const size = () => SIZES[spacing() >= 20 ? 0 : spacing() >= 12 ? 1 : 2];

  function slot(sid) {
    return (Stage.w * (order.indexOf(sid) + 1)) / (order.length + 1);
  }

  function head(t) {
    const k = size();
    const rise = clamp((performance.now() - t.born) / RISE_MS, 0, 1);
    const drop = Math.round((1 - rise) * (1 - rise) * (k.face + 8));
    return { x: Math.round(t.x), top: Stage.wallY - k.legs - k.face - 2 + drop, k, len: k.barrel - Math.round(t.kick * 2) };
  }

  function nearest(r, g, b) {
    let best = 0;
    let least = Infinity;
    Pix.RGB.forEach(([pr, pg, pb], i) => {
      const d = (r - pr) * (r - pr) * 3 + (g - pg) * (g - pg) * 4 + (b - pb) * (b - pb) * 2;
      if (d < least) {
        least = d;
        best = i;
      }
    });
    return best;
  }

  function pixelate(img, n) {
    const span = n * 4;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = span;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, span, span);
    const data = g.getImageData(0, 0, span, span).data;
    const s = Pix.layer(n, n);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const sum = [0, 0, 0, 0];
        for (let dy = 0; dy < 4; dy++) {
          for (let dx = 0; dx < 4; dx++) {
            const i = ((y * 4 + dy) * span + x * 4 + dx) * 4;
            for (let c = 0; c < 4; c++) sum[c] += data[i + c];
          }
        }
        s.data[y * n + x] = sum[3] < 2040 ? C.night : nearest(sum[0] / 16, sum[1] / 16, sum[2] / 16);
      }
    }
    return s;
  }

  function blank(n, color) {
    const key = n * 16 + color;
    let s = blanks.get(key);
    if (s) return s;
    s = Pix.layer(n, n);
    const eye = n > 7 ? 2 : 1;
    const inset = n > 7 ? 2 : 1;
    Pix.into(s, () => {
      Pix.rect(0, 0, n, n, C.night);
      Pix.rect(inset, inset + (n > 5 ? 1 : 0), eye, eye, color);
      Pix.rect(n - inset - eye, inset + (n > 5 ? 1 : 0), eye, eye, color);
      Pix.rect(inset, n - inset - 1, n - inset * 2, 1, color);
      if (n > 7) {
        Pix.px(inset - 1, n - inset - 2, color);
        Pix.px(n - inset, n - inset - 2, color);
      }
    });
    blanks.set(key, s);
    return s;
  }

  function loadAvatar(sid, t) {
    if (t.asked || !wb.player(sid)) return;
    t.asked = true;
    wb.avatar(sid).then((url) => {
      if (!url) return;
      const img = new Image();
      img.onload = () => {
        try {
          t.faces = SIZES.map((k) => pixelate(img, k.face));
        } catch {
          t.faces = null;
        }
      };
      img.src = url;
    });
  }

  function drawOne(sid, data, me, time) {
    const t = seen.get(sid);
    if (!t) return;
    const h = head(t);
    const k = h.k;
    const color = tint(data.o);
    const full = k.face + 2;
    const left = h.x - (k.face + 1) / 2;
    const fired = t.kick > 0.7;
    Pix.rect(left, Stage.wallY, full, 1, color);
    Pix.clip(-16, -16, Stage.w + 32, Stage.wallY + 16);
    Pix.rect(left + 1, h.top + full, 1, k.legs, C.stone);
    Pix.rect(left + full - 2, h.top + full, 1, k.legs, C.stone);
    const tip = turrets.muzzle(sid);
    Pix.line(h.x, h.top - 1, tip.x, tip.y, C.sand);
    if (k.face > 5) {
      const steep = Math.abs(Math.sin(t.aim)) < 0.7;
      Pix.line(h.x - (steep ? 1 : 0), h.top - 1 - (steep ? 0 : 1), tip.x - (steep ? 1 : 0), tip.y - (steep ? 0 : 1), C.sand);
      Pix.rect(Math.round(tip.x) - 1, Math.round(tip.y) - 1, 2, 2, fired ? C.cream : color);
    } else Pix.px(tip.x, tip.y, fired ? C.cream : color);
    Pix.rect(left, h.top - 1, full, full + 1, C.ink);
    Pix.rect(left - 1, h.top, full + 2, full - 1, C.ink);
    Pix.rect(left + 1, h.top, k.face, 1, color);
    Pix.rect(left + 1, h.top + full - 1, k.face, 1, color);
    Pix.rect(left, h.top + 1, 1, k.face, color);
    Pix.rect(left + full - 1, h.top + 1, 1, k.face, color);
    const face = t.faces ? t.faces[SIZES.indexOf(k)] : blank(k.face, color);
    Pix.blit(face, left + 1, h.top + 1, fired ? { tint: C.cream } : undefined);
    Pix.unclip();
    drawLabels(h, data, me);
    if (!me && data.w) drawBubble(h, data);
    if (!me) return;
    const y = h.top - k.barrel - 8 + (Math.floor(time * 3) % 2);
    Pix.rect(h.x - 3, y - 1, 7, 2, C.ink);
    Pix.rect(h.x - 2, y + 1, 5, 1, C.ink);
    Pix.rect(h.x - 1, y + 2, 3, 1, C.ink);
    Pix.px(h.x, y + 3, C.ink);
    Pix.rect(h.x - 2, y, 5, 1, color);
    Pix.rect(h.x - 1, y + 1, 3, 1, color);
    Pix.px(h.x, y + 2, color);
  }

  function drawLabels(h, data, me) {
    const room = Math.floor(spacing()) - 3;
    if (!me && room < 22) return;
    const name = Font.fit(data.n, Font.MINI, Math.max(room, 30));
    const half = Math.ceil(Font.width(name, Font.MINI) / 2) + 1;
    const x = clamp(h.x, half, Stage.w - half);
    Font.draw(name, x, Stage.wallY + 5, Font.MINI, me ? C.cream : tint(data.o), -1, 0.5);
    Font.draw(String(data.s), x, Stage.wallY + 14, Font.MINI, C.sage, -1, 0.5);
  }

  function drawBubble(h, data) {
    const text = Font.tail(data.w, Font.MINI, Math.max(34, Math.floor(spacing() * 1.3)));
    const w = Font.width(text, Font.MINI) + 4;
    const left = clamp(h.x - Math.floor(w / 2), 1, Math.max(1, Stage.w - w - 1));
    const y = h.top - h.k.barrel - 14;
    Pix.rect(left + 1, y, w - 2, 11, C.ink);
    Pix.rect(left, y + 1, w, 9, C.ink);
    Pix.rect(h.x - 1, y + 11, 3, 1, C.ink);
    Pix.px(h.x, y + 12, C.ink);
    Font.draw(text, left + 2, y + 2, Font.MINI, tint(data.o));
  }

  const turrets = {
    color(sid) {
      const t = seen.get(sid);
      return t ? tint(t.o) : C.sky;
    },

    sync(list, onJoin) {
      const fresh = list.slice().sort((a, b) => a.o - b.o);
      order = fresh.map((t) => t.sid);
      const ids = new Set(order);
      for (const sid of [...seen.keys()]) if (!ids.has(sid)) seen.delete(sid);
      for (const data of fresh) {
        let t = seen.get(data.sid);
        if (!t) {
          t = { x: slot(data.sid), o: data.o, born: performance.now(), aim: 0, kick: 0, firedAt: 0, faces: null, asked: false };
          seen.set(data.sid, t);
          onJoin(data.sid);
        }
        t.o = data.o;
        loadAvatar(data.sid, t);
      }
    },

    layout() {
      for (const [sid, t] of seen) t.x = slot(sid);
    },

    update(dt, time) {
      const now = performance.now();
      for (const [sid, t] of seen) {
        t.x = lerp(t.x, slot(sid), 1 - Math.exp(-dt * 6));
        t.kick = Math.max(0, t.kick - dt * 5);
        if (now - t.firedAt > HOLD_MS) t.aim = lerp(t.aim, Math.sin(time * 0.6 + t.o) * 0.35, 1 - Math.exp(-dt * 4));
      }
    },

    muzzle(sid) {
      const t = seen.get(sid);
      if (!t) return { x: Stage.w / 2, y: Stage.wallY };
      const h = head(t);
      return { x: h.x + Math.sin(t.aim) * h.len, y: h.top - 1 - Math.cos(t.aim) * h.len };
    },

    fire(sid, x, y) {
      const t = seen.get(sid);
      if (!t) return;
      const h = head(t);
      t.aim = clamp(Math.atan2(x - h.x, h.top - y), -1.35, 1.35);
      t.kick = 1;
      t.firedAt = performance.now();
    },

    spots() {
      return [...seen.entries()].map(([sid, t]) => ({ sid, x: t.x, y: Stage.wallY - 8 }));
    },

    at(x, y) {
      const reach = Math.min(spacing() / 2, 14);
      return order.find((sid) => {
        const t = seen.get(sid);
        return Math.abs(x - t.x) <= reach && y >= head(t).top - 2 && y <= Stage.wallY + 21;
      });
    },

    draw(list, mine, time) {
      for (const data of list) if (data.sid !== mine) drawOne(data.sid, data, false, time);
      const me = list.find((data) => data.sid === mine);
      if (me) drawOne(me.sid, me, true, time);
    },
  };

  return turrets;
})();
