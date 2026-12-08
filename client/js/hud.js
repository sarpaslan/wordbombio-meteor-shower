"use strict";

const Hud = (() => {
  const C = Pix.C;
  const LOW = [0, 1, 2, 3, 4, 10, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  const BADGE = Pix.sprite(["5555555", "5665555", "5655555", "5555555", ".55555.", "..555..", "...5..."]);
  let status = "";
  let urgent = false;
  let info = "";
  let wave = "";
  let boss = false;
  let left = "";
  let shield = 100;
  let streak = 0;
  let note = "";
  let notedAt = -1e9;
  let hitAt = -1e9;
  let lastCount = 0;

  function read(v) {
    if (!v.ready) return ["", false];
    if (!v.online) return ["host lost, hang tight", true];
    if (!v.started) return ["waiting for the host to start", false];
    if (v.phase === "warm") return ["loading words", false];
    if (v.phase === "over") return ["the city fell", true];
    if (v.phase === "won") return ["you saved the city", false];
    if (v.phase === "calm") {
      const count = Math.max(1, Math.ceil((v.next - v.now) / 1000));
      if (count !== lastCount && count <= 3) Sound.tick(count === 1);
      lastCount = count;
      const label = v.wave === 0 ? "first wave" : v.wave + 1 === v.waves ? "last wave" : v.boss ? "boss wave" : `wave ${v.wave + 1}`;
      return [`${label} in ${count}`, v.boss];
    }
    return [v.seated ? "" : "watching", false];
  }

  function drawShield(time) {
    const now = performance.now();
    const struck = now - hitAt < 260;
    const low = shield < 30;
    const right = Stage.w - 3;
    const x = right - 55 + (now - hitAt < 120 ? Math.floor(Math.random() * 3) - 1 : 0);
    if (!low || Math.floor(time * 3) % 2) Pix.blit(BADGE, x - 10, 3, low ? { map: LOW } : undefined);
    const on = struck ? C.cream : low ? C.red : C.mint;
    for (let i = 0; i < 10; i++) {
      const fill = shield / 10 - i;
      Pix.rect(x + i * 4, 4, 3, 5, C.deep);
      if (fill > 0) Pix.rect(x + i * 4, 4, 3, 5, on, fill >= 1 ? 16 : fill >= 0.5 ? 8 : 4);
    }
    Font.draw(String(shield), right, 3, Font.MINI, struck ? C.red : C.cream, C.ink, 1);
  }

  function drawNote() {
    if (!note || performance.now() - notedAt > 1300) return;
    const w = Font.width(note, Font.MINI) + 6;
    const x = Math.round((Stage.w - w) / 2);
    const y = Stage.box.y - 12;
    Pix.rect(x + 1, y, w - 2, 11, C.red);
    Pix.rect(x, y + 1, w, 9, C.red);
    Pix.rect(x + 1, y + 1, w - 2, 9, C.ink);
    Font.draw(note, x + 3, y + 2, Font.MINI, C.red);
  }

  return {
    update(v) {
      [status, urgent] = read(v);
      info = v.ready && (!v.started || v.phase === "warm") ? v.info : "";
      const playing = v.started && v.wave > 0 && v.phase !== "warm";
      wave = playing ? `wave ${v.wave}${v.waves ? `/${v.waves}` : ""}` : "";
      boss = playing && v.boss && v.phase === "wave";
      left = playing && v.phase === "wave" ? `${v.left + v.rocks} left` : "";
      shield = Math.round(v.shield);
    },

    draw(time) {
      Pix.rect(0, 0, Stage.w, 11, C.ink);
      Pix.rect(0, 11, Stage.w, 1, C.ink, 8);
      if (wave) Font.draw(wave, 3, 3, Font.MINI, boss ? C.red : C.cream, C.ink);
      const used = left ? Font.draw(left, 3, 13, Font.MINI, C.sand, C.ink) + 8 : 0;
      if (status) {
        const half = Font.width(status, Font.MINI) / 2;
        Font.draw(status, Stage.w / 2, half > Stage.w / 2 - used ? 23 : 13, Font.MINI, urgent ? C.red : C.cream, C.ink, 0.5);
      }
      if (info) Font.draw(info, Stage.w / 2, 23, Font.MINI, C.sand, C.ink, 0.5);
      drawShield(time);
      Pix.cam(Fx.shakeX, Fx.shakeY);
      Typing.draw(time, streak);
      drawNote();
      Pix.cam(0, 0);
    },

    hit() {
      hitAt = performance.now();
    },

    note(text) {
      note = text;
      notedAt = performance.now();
    },

    streak(n) {
      streak = n;
    },
  };
})();
