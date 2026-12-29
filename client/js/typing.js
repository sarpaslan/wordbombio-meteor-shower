"use strict";

const Typing = (() => {
  const C = Pix.C;
  const SEND_MS = 90;
  const MAX = 24;
  const SHAKE = [-3, 3, -2, 2, -1, 1, 0];
  const JAMO = /[\u3131-\u318e]/;
  const WIDE = /[\uff21-\uff3a\uff41-\uff5a]/;
  const input = document.getElementById("word");
  let mode = "off";
  let hint = "";
  let color = C.sky;
  let lastSent = 0;
  let timer = 0;
  let sent = "";
  let raw = "";
  let language = "";
  let word = "";
  let shookAt = -1e9;
  let fired = () => {};

  function upper(text) {
    try {
      return text.toLocaleUpperCase(wb.language);
    } catch {
      return text.toUpperCase();
    }
  }

  function open(text) {
    return wb.language.startsWith("ko") ? JAMO.test(text) : wb.language.startsWith("ja") && WIDE.test(text);
  }

  function read() {
    if (input.value !== raw || wb.language !== language) {
      raw = input.value;
      language = wb.language;
      word = open(raw) ? upper(raw.trim()) : wb.spell(raw);
    }
    return word;
  }

  function flush() {
    timer = 0;
    const w = read().slice(0, MAX);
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
    const typed = input.value.trim();
    input.value = "";
    clearTimeout(timer);
    timer = 0;
    sent = "";
    if (!typed || mode !== "live") return;
    wb.submit(typed);
    fired(typed);
  }

  input.addEventListener("keydown", (e) => {
    const composing = e.isComposing || e.keyCode === 229;
    if (e.key === "Enter" && !composing) {
      e.preventDefault();
      submit();
    } else if (e.key === "Escape") {
      input.value = "";
      schedule();
    } else if ((e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "Home") && !composing) e.preventDefault();
  });

  document.addEventListener("pointerdown", (e) => {
    Sound.unlock();
    if (mode === "live") setTimeout(() => input.focus(), 0);
  });

  document.addEventListener("mousedown", (e) => {
    if (mode !== "live" || e.target === input) return;
    e.preventDefault();
    input.focus();
  });

  document.addEventListener("keydown", (e) => {
    Sound.unlock();
    if (mode === "live" && document.activeElement !== input && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) input.focus();
  });

  return {
    get word() {
      return mode === "live" ? read() : "";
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
      Object.assign(input.style, { left: `${box.x * k}px`, top: `${Stage.top + box.y * k}px`, width: `${box.w * k}px`, height: `${box.h * k}px` });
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
      const flip = wb.direction() === "rtl";
      const start = flip ? x + box.w : x;
      const way = flip ? -1 : 1;
      const far = flip ? 0 : 1;
      const typed = live ? upper(input.value).slice(0, MAX + 4) : "";
      const shown = Font.tail(typed, Font.CHUNK, box.w - 14);
      const used = shown ? Font.draw(shown, start + way * 4, box.y + 3, Font.CHUNK, C.cream, -1, 1 - far) + 5 : 4;
      if (focused && Math.floor(time * 2.5) % 2 === 0) Pix.rect(start + way * used - (flip ? 2 : 0), box.y + 3, 2, 9, color);
      const label = live && streak >= 2 ? `streak ${streak}` : "";
      const tail = label ? Font.width(label, Font.MINI) + 8 : 0;
      const lead = typed ? used + 4 : used + 4 + Font.width(hint, Font.MINI);
      if (!typed) Font.draw(hint, start + way * (used + 4), box.y + 4, Font.MINI, live ? C.sage : C.moss, -1, 1 - far);
      if (label && lead + tail < box.w) Font.draw(label, start + way * (box.w - 4), box.y + 4, Font.MINI, color, -1, far);
    },
  };
})();
