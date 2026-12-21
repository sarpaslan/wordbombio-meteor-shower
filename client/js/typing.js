"use strict";

const Typing = (() => {
  const C = Pix.C;
  const SEND_MS = 90;
  const MAX = 24;
  const SHAKE = [-3, 3, -2, 2, -1, 1, 0];
  const input = document.getElementById("word");
  let mode = "off";
  let hint = "";
  let color = C.sky;
  let lastSent = 0;
  let timer = 0;
  let sent = "";
  let shookAt = -1e9;
  let fired = () => {};

  function upper(text) {
    try {
      return text.toLocaleUpperCase(wb.language);
    } catch {
      return text.toUpperCase();
    }
  }

  function current() {
    return upper(input.value.trim()).slice(0, MAX);
  }

  function flush() {
    timer = 0;
    const w = current();
    if (w === sent || mode !== "live") return;
    sent = w;
    lastSent = performance.now();
    wb.send("type", { w });
  }

  function schedule() {
    if (!timer) timer = setTimeout(flush, Math.max(0, SEND_MS - (performance.now() - lastSent)));
  }

  function toEnd() {
    const end = input.value.length;
    try {
      input.setSelectionRange(end, end);
    } catch {
      return;
    }
  }

  input.addEventListener("input", () => {
    Sound.key();
    schedule();
  });

  input.addEventListener("focus", toEnd);
  input.addEventListener("click", toEnd);

  function submit() {
    const word = input.value.trim();
    input.value = "";
    clearTimeout(timer);
    timer = 0;
    sent = "";
    if (!word || mode !== "live") return;
    wb.submit(word);
    fired(word);
  }

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      submit();
    } else if (e.key === "Escape") {
      input.value = "";
      schedule();
    } else if ((e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "Home") && !e.isComposing) e.preventDefault();
  });

  document.addEventListener("pointerdown", (e) => {
    Sound.unlock();
    if (mode === "live") setTimeout(() => input.focus(), 0);
  });

  document.addEventListener("keydown", (e) => {
    Sound.unlock();
    if (mode === "live" && document.activeElement !== input && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) input.focus();
  });

  return {
    get text() {
      return mode === "live" ? upper(input.value.trim()) : "";
    },

    onFire(fn) {
      fired = fn;
    },

    set(next, nextHint, nextColor) {
      hint = nextHint;
      color = nextColor;
      if (next === mode) return;
      mode = next;
      input.hidden = mode === "off";
      input.disabled = mode !== "live";
      if (mode !== "live") input.value = "";
      if (mode === "live") input.focus();
    },

    shake() {
      shookAt = performance.now();
    },

    focus() {
      if (mode === "live") input.focus();
    },

    place() {
      const k = Stage.css;
      const box = Stage.box;
      Object.assign(input.style, { left: `${box.x * k}px`, top: `${box.y * k}px`, width: `${box.w * k}px`, height: `${box.h * k}px` });
    },

    draw(time, streak) {
      if (mode === "off") return;
      const box = Stage.box;
      const live = mode === "live";
      const focused = live && document.activeElement === input && wb.focused !== false;
      const since = performance.now() - shookAt;
      const x = box.x + (since < 315 ? SHAKE[Math.floor(since / 45)] : 0);
      const edge = since < 315 ? C.red : focused ? color : live ? C.sage : C.moss;
      Pix.rect(x + 1, box.y, box.w - 2, box.h, edge);
      Pix.rect(x, box.y + 1, box.w, box.h - 2, edge);
      Pix.rect(x + 1, box.y + 1, box.w - 2, box.h - 2, C.ink);
      const typed = live ? upper(input.value).slice(0, MAX + 4) : "";
      const shown = Font.tail(typed, Font.CHUNK, box.w - 14);
      const used = shown ? Font.draw(shown, x + 4, box.y + 3, Font.CHUNK, C.cream) + 5 : 4;
      if (focused && Math.floor(time * 2.5) % 2 === 0) Pix.rect(x + used, box.y + 3, 2, 9, color);
      const label = live && streak >= 2 ? `streak ${streak}` : "";
      const tail = label ? Font.width(label, Font.MINI) + 8 : 0;
      const lead = typed ? used + 4 : used + 4 + Font.width(hint, Font.MINI);
      if (!typed) Font.draw(hint, x + used + 4, box.y + 4, Font.MINI, live ? C.sage : C.moss);
      if (label && lead + tail < box.w) Font.draw(label, x + box.w - 4, box.y + 4, Font.MINI, color, -1, 1);
    },
  };
})();
