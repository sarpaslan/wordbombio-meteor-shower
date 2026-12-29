"use strict";

(() => {
  if (![Stage, Pix, Font, Sound, Fx, City, Rocks, Turrets, Typing, Hud].every(Boolean)) return;
  const C = Pix.C;
  const canvas = document.getElementById("sky");
  const inset = document.getElementById("inset");
  const BOSS = 3;
  const NOPE = { word: "not a word", used: "already used", miss: "nothing to hit" };
  const WORD_MIN = 3;
  const DAMAGE = { from: 4, step: 4, max: 3 };
  const GUESS_MS = 2000;

  const num = (v, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
  const str = (v) => (typeof v === "string" ? v : "");
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const kindOf = (v) => clamp(Math.round(num(v)), 0, BOSS);

  let server = null;
  let sky = read(null);
  let synced = false;
  let ready = false;
  let aimed = "";
  let covered = 0;
  let lastMs = performance.now();

  function read(raw) {
    const s = obj(raw);
    const rocks = [];
    for (const [id, value] of Object.entries(obj(s.rocks))) {
      const r = obj(value);
      const d = num(r.d);
      if (!str(r.s) || d <= 0) continue;
      const m = Math.max(1, num(r.m, 1));
      rocks.push({ id, s: str(r.s), k: kindOf(r.k), x: num(r.x), y: num(r.y), e: num(r.e), t: num(r.t), d, h: clamp(num(r.h, m), 0, m), m });
    }
    const turrets = Object.entries(obj(s.turrets)).map(([sid, value]) => {
      const t = obj(value);
      return { sid, n: str(t.n), o: num(t.o), s: num(t.s), w: str(t.w) };
    });
    return {
      phase: str(s.phase) || "wait",
      wave: num(s.wave),
      waves: num(s.waves),
      boss: s.boss === true,
      next: num(s.next),
      left: num(s.left),
      shield: clamp(num(s.shield, 100), 0, 100),
      rocks,
      turrets,
    };
  }

  const guesses = new Map();
  const used = new Set();
  const damageOf = (word) => Math.min(DAMAGE.max, 1 + Math.floor(Math.max(0, Array.from(word).length - DAMAGE.from) / DAMAGE.step));

  function predicted(next) {
    for (const guess of guesses.values()) {
      for (const [id, hp] of guess.hits) {
        const rock = next.rocks.find((r) => r.id === id);
        if (rock) rock.h = Math.min(rock.h, hp);
      }
    }
    next.rocks = next.rocks.filter((r) => r.h > 0);
    return next;
  }

  const mySid = () => (wb.me ? wb.me.sid : "");
  const seated = () => sky.turrets.some((t) => t.sid === mySid());
  const playing = () => wb.started && seated() && sky.phase !== "over" && sky.phase !== "won";
  const rockById = (id) => sky.rocks.find((r) => r.id === id);

  function place() {
    Stage.top = wb.insets.top;
    canvas.style.top = `${Stage.top}px`;
    Typing.place();
  }

  function resize() {
    covered = wb.insets.top + wb.insets.bottom;
    Stage.resize(window.innerWidth, Math.max(1, window.innerHeight - covered), covered ? 0 : inset.offsetHeight);
    Pix.size(Stage.w, Stage.h, Stage.scale, Stage.view.w, Stage.view.h);
    canvas.style.width = `${(Stage.view.w * Stage.css) / Stage.scale}px`;
    canvas.style.height = `${(Stage.view.h * Stage.css) / Stage.scale}px`;
    City.build();
    Rocks.prune(new Set());
    Turrets.layout();
    place();
  }

  function refreshDock() {
    const live = wb.started && (sky.phase === "calm" || sky.phase === "wave");
    const mode = !seated() ? "off" : live ? "live" : "wait";
    Typing.set(mode, live ? "type a word to fire" : "waiting for the game", Turrets.color(mySid()));
    if (playing()) canvas.style.cursor = "";
  }

  function lock() {
    aimed = Typing.word;
    const me = mySid();
    const others = sky.turrets.filter((t) => t.sid !== me && t.w);
    for (const rock of sky.rocks) {
      rock.mine = wb.solves(aimed, rock.s);
      rock.others = others.filter((t) => wb.solves(t.w, rock.s)).slice(0, 4).map((t) => Turrets.color(t.sid));
    }
  }

  function joined(sid) {
    const spot = Turrets.spots().find((s) => s.sid === sid);
    if (spot) Fx.rise(spot.x, spot.y, 8, Turrets.color(sid));
    Sound.join();
  }

  function onState(raw) {
    server = raw;
    const next = predicted(read(raw));
    for (const rock of next.rocks) {
      const old = rockById(rock.id);
      if (old && old.s !== rock.s) Rocks.swap(rock.id);
    }
    Rocks.prune(new Set(next.rocks.map((r) => r.id)));
    const first = !synced;
    synced = true;
    Turrets.sync(next.turrets, (sid) => {
      if (!first) joined(sid);
    });
    if (next.phase !== sky.phase) City.mood(next.phase === "over");
    sky = next;
    refreshDock();
    lock();
  }

  function where(id, kind, nx, ny) {
    const rock = rockById(id);
    if (rock) return Stage.rock(rock, wb.now());
    const r = Stage.radius(kind);
    return { ...Stage.point(clamp(num(nx), 0, 1), clamp(num(ny), 0, 1), r), r };
  }

  function explode(at, kind, color) {
    const big = kind === BOSS;
    Fx.burst(at.x, at.y, at.r, big);
    Fx.ring(at.x, at.y, at.r * 0.6, at.r * (big ? 3.2 : 2.4), C.amber, big ? 0.7 : 0.42, big);
    Fx.sparks(at.x, at.y, big ? 70 : 14 + kind * 6, C.amber, big ? 140 : 85, 0.7);
    Fx.sparks(at.x, at.y, big ? 24 : 7, color, 70, 0.5);
    Fx.debris(at.x, at.y, big ? 16 : 4 + kind * 2, at.r);
    Fx.smoke(at.x, at.y, big ? 8 : 2 + kind, at.r);
    Fx.kick(big ? 7 : 1.5 + kind);
    Sound.blast(kind, Stage.pan(at.x));
  }

  function chip(id, at, kind, color) {
    Rocks.hit(id);
    Fx.sparks(at.x, at.y, 10, color, 65, 0.45);
    Fx.flash(at.x, at.y, at.r * 0.5, color, 0.1);
    Fx.kick(kind === BOSS ? 2 : 1);
    Sound.chip(Stage.pan(at.x));
  }

  function shoot(sid, hits) {
    const color = Turrets.color(sid);
    for (const [id, hp, kind, nx, ny] of hits) {
      const at = where(id, kind, nx, ny);
      Turrets.fire(sid, at.x, at.y);
      const tip = Turrets.muzzle(sid);
      Fx.beam(tip.x, tip.y, at.x, at.y, color);
      Fx.flash(tip.x, tip.y, 2, color, 0.1);
      if (hp <= 0) explode(at, kind, color);
      else chip(id, at, kind, color);
    }
    if (hits.length) Sound.laser(Stage.pan(Turrets.muzzle(sid).x));
  }

  function settle(word) {
    const guess = guesses.get(word);
    if (!guess) return null;
    guesses.delete(word);
    onState(server);
    return guess;
  }

  wb.on("verdict", ({ word, valid }) => {
    const live = wb.started && wb.online && seated() && (sky.phase === "calm" || sky.phase === "wave");
    if (!valid || !live || Array.from(word).length < WORD_MIN || used.has(word) || guesses.has(word)) return;
    const damage = damageOf(word);
    const hits = sky.rocks.filter((rock) => wb.solves(word, rock.s)).map((rock) => [rock.id, rock.h - damage, rock.k]);
    if (!hits.length) return;
    guesses.set(word, { hits, at: performance.now() });
    shoot(mySid(), hits);
    onState(server);
  });

  wb.event("zap", (d) => {
    const data = obj(d);
    const sid = str(data.b);
    const word = str(data.w);
    used.add(word);
    const hits = (Array.isArray(data.h) ? data.h : []).filter(Array.isArray).map((hit) => [String(hit[0]), num(hit[1]), kindOf(hit[2]), hit[3], hit[4]]);
    const guess = sid === mySid() ? settle(word) : null;
    shoot(sid, guess ? hits.filter(([id]) => !guess.hits.some(([guessed]) => guessed === id)) : hits);
  });

  wb.event("boom", (d) => {
    const data = obj(d);
    const kind = kindOf(data.k);
    const nx = clamp(num(data.x), 0, 1);
    const x = nx * Stage.w;
    const y = Stage.domeY(nx);
    const r = Stage.radius(kind);
    City.ripple(nx, kind);
    Fx.flash(x, y, r * 0.9, C.orange, 0.16);
    Fx.ring(x, y, 2, r * 2.2, C.mint, 0.55, kind === BOSS, 0.4);
    Fx.sparks(x, y, 22 + kind * 10, C.mint, 100, 0.7, 20);
    Fx.sparks(x, y, 10, C.orange, 75, 0.6, 15);
    Fx.debris(x, y, 5 + kind * 2, r);
    Fx.smoke(x, y, 4, r);
    Fx.kick(kind === BOSS ? 7 : 3 + kind);
    Sound.impact(kind, Stage.pan(x));
    Hud.hit();
  });

  wb.event("wave", (d) => {
    const boss = obj(d).boss === true;
    if (boss) City.alarm();
    Sound.wave(boss);
  });

  wb.event("clear", () => {
    for (const spot of Turrets.spots()) Fx.rise(spot.x, spot.y, 6, Turrets.color(spot.sid));
    City.heal();
    Sound.clear();
  });

  wb.event("nope", (d) => {
    const data = obj(d);
    settle(str(data.w));
    Hud.note(NOPE[str(data.r)] || NOPE.word);
    Typing.shake();
    Sound.nope();
  });

  wb.event("fall", () => {
    const now = wb.now();
    sky.rocks.forEach((rock, i) => {
      const at = Stage.rock(rock, now);
      setTimeout(() => explode(at, rock.k, C.orange), 120 + i * 90);
    });
    City.shatter();
    Fx.kick(7);
    Sound.fall();
  });

  Typing.onFire(() => {
    const tip = Turrets.muzzle(mySid());
    Fx.flash(tip.x, tip.y, 2, C.cream, 0.08);
  });

  wb.on("volume", Sound.follow);
  wb.on("state", onState);
  wb.on("view", (v) => Hud.streak(num(obj(v).streak)));
  wb.on("players", refreshDock);
  wb.on("start", () => {
    used.clear();
    refreshDock();
  });
  wb.on("stop", refreshDock);
  wb.ready.then(() => {
    ready = true;
    refreshDock();
  });

  function pointed(e) {
    if (typeof wb.profile !== "function" || playing()) return undefined;
    return Turrets.at(e.clientX / Stage.css, (e.clientY - Stage.top) / Stage.css);
  }

  canvas.addEventListener("pointermove", (e) => {
    canvas.style.cursor = pointed(e) ? "pointer" : "";
  });

  canvas.addEventListener("click", (e) => {
    const sid = pointed(e);
    if (sid) wb.profile(sid);
  });

  function settings() {
    const waves = num(wb.options.waves);
    const difficulty = str(wb.options.difficulty);
    return [waves ? `${waves} waves` : "", difficulty ? `${difficulty} difficulty` : ""].filter(Boolean).join(", ");
  }

  function frame(ms) {
    requestAnimationFrame(frame);
    const dt = clamp((ms - lastMs) / 1000, 0, 0.05);
    lastMs = ms;
    const time = ms / 1000;
    const now = wb.now();
    for (const [word, guess] of guesses) if (ms - guess.at > GUESS_MS) settle(word);
    if (Typing.word !== aimed) lock();
    const danger = sky.phase === "wave" && sky.shield < 30 ? 1 - sky.shield / 30 : 0;
    Fx.update(dt);
    City.update(dt, !sky.rocks.length);
    Turrets.update(dt, time);
    Rocks.update(dt, sky.rocks, now);
    Pix.cam(0, 0);
    City.drawSky(time, danger, sky.boss && sky.phase === "wave");
    Pix.cam(Fx.shakeX, Fx.shakeY);
    City.drawCity(time, sky.shield / 100);
    Fx.drawUnder();
    Rocks.draw(sky.rocks, now, time, Turrets.color(mySid()));
    City.drawShield(time, sky.shield / 100);
    Rocks.marks(sky.rocks, now, time);
    City.drawWall();
    Turrets.draw(sky.turrets, mySid(), time);
    Fx.drawOver();
    Pix.cam(0, 0);
    Hud.update({ ...sky, rocks: sky.rocks.length, now, ready, started: wb.started, online: wb.online, seated: seated(), info: settings() });
    Hud.draw(time);
    Pix.swap(Fx.palette());
    Pix.show();
  }

  wb.setButtons([
    { id: "sound", label: "Sound", icon: "icons/sound.svg", on: true, onClick: (on) => Sound.mute(!on) },
    { id: "shake", label: "Screen shake", icon: "icons/shake.svg", on: true, onClick: (on) => Fx.steady(!on) },
  ]);

  Pix.attach(canvas);
  resize();
  window.addEventListener("resize", resize);
  wb.on("insets", ({ top, bottom }) => (top + bottom === covered ? place() : resize()));
  requestAnimationFrame(frame);
})();
