"use strict";

const Font = (() => {
  const MINI_ART = {
    A: ".##. #..# #..# #### #..# #..# #..#",
    B: "###. #..# #..# ###. #..# #..# ###.",
    C: ".##. #..# #... #... #... #..# .##.",
    D: "###. #..# #..# #..# #..# #..# ###.",
    E: "#### #... #... ###. #... #... ####",
    F: "#### #... #... ###. #... #... #...",
    G: ".##. #..# #... #.## #..# #..# .###",
    H: "#..# #..# #..# #### #..# #..# #..#",
    I: "### .#. .#. .#. .#. .#. ###",
    J: "..## ...# ...# ...# ...# #..# .##.",
    K: "#..# #..# #.#. ##.. #.#. #..# #..#",
    L: "#... #... #... #... #... #... ####",
    M: "#...# ##.## #.#.# #.#.# #...# #...# #...#",
    N: "#..# ##.# ##.# #.## #.## #..# #..#",
    O: ".##. #..# #..# #..# #..# #..# .##.",
    P: "###. #..# #..# ###. #... #... #...",
    Q: ".##. #..# #..# #..# #..# #.#. .#.#",
    R: "###. #..# #..# ###. #.#. #..# #..#",
    S: ".### #... #... .##. ...# ...# ###.",
    T: "##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..",
    U: "#..# #..# #..# #..# #..# #..# .##.",
    V: "#...# #...# #...# .#.#. .#.#. ..#.. ..#..",
    W: "#...# #...# #...# #.#.# #.#.# ##.## #...#",
    X: "#...# #...# .#.#. ..#.. .#.#. #...# #...#",
    Y: "#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..",
    Z: "#### ...# ..#. ..#. .#.. #... ####",
    a: ".... .... .##. ...# .### #..# .###",
    b: "#... #... ###. #..# #..# #..# ###.",
    c: "... ... .## #.. #.. #.. .##",
    d: "...# ...# .### #..# #..# #..# .###",
    e: ".... .... .##. #..# #### #... .###",
    f: ".## #.. ### #.. #.. #.. #..",
    g: ".... .... .### #..# #..# #..# .### ...# .##.",
    h: "#... #... ###. #..# #..# #..# #..#",
    i: "# . # # # # #",
    j: ".# .. .# .# .# .# .# .# #.",
    k: "#... #... #..# #.#. ##.. #.#. #..#",
    l: "#. #. #. #. #. #. .#",
    m: "..... ..... ####. #.#.# #.#.# #.#.# #.#.#",
    n: ".... .... ###. #..# #..# #..# #..#",
    o: ".... .... .##. #..# #..# #..# .##.",
    p: ".... .... ###. #..# #..# #..# ###. #... #...",
    q: ".... .... .### #..# #..# #..# .### ...# ...#",
    r: "... ... #.# ##. #.. #.. #..",
    s: ".... .... .### #... .##. ...# ###.",
    t: ".#. .#. ### .#. .#. .#. ..#",
    u: ".... .... #..# #..# #..# #..# .###",
    v: "... ... #.# #.# #.# .#. .#.",
    w: "..... ..... #...# #.#.# #.#.# #.#.# .#.#.",
    x: "... ... #.# #.# .#. #.# #.#",
    y: ".... .... #..# #..# #..# #..# .### ...# .##.",
    z: ".... .... #### ..#. .#.. #... ####",
    0: ".##. #..# #..# #..# #..# #..# .##.",
    1: ".#. ##. .#. .#. .#. .#. ###",
    2: ".##. #..# ...# ..#. .#.. #... ####",
    3: "###. ...# ...# .##. ...# ...# ###.",
    4: "..#. .##. #.#. #.#. #### ..#. ..#.",
    5: "#### #... ###. ...# ...# #..# .##.",
    6: ".##. #... #... ###. #..# #..# .##.",
    7: "#### ...# ...# ..#. ..#. .#.. .#..",
    8: ".##. #..# #..# .##. #..# #..# .##.",
    9: ".##. #..# #..# .### ...# ...# .##.",
    ".": ". . . . . . #",
    ",": ".. .. .. .. .. .. .# #.",
    "!": "# # # # # . #",
    "?": ".##. #..# ...# ..#. .#.. .... .#..",
    "'": "# # . . . . .",
    '"': "#.# #.# ... ... ... ... ...",
    "-": "... ... ... ### ... ... ...",
    "+": "... ... .#. ### .#. ... ...",
    ":": ". . # . . # .",
    ";": ".. .. .# .. .. .# .# #.",
    "/": "..# ..# .#. .#. .#. #.. #..",
    "\\": "#.. #.. .#. .#. .#. ..# ..#",
    "(": ".# #. #. #. #. #. .#",
    ")": "#. .# .# .# .# .# #.",
    "[": "## #. #. #. #. #. ##",
    "]": "## .# .# .# .# .# ##",
    _: ".... .... .... .... .... .... .... ####",
    "*": "... #.# .#. #.# ... ... ...",
    "#": ".#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.",
    "%": "#..# ...# ..#. ..#. .#.. #... #..#",
    "&": ".#... #.#.. #.#.. .#... #.#.# #..#. .##.#",
    "@": ".###. #...# #.### #.#.# #.### #.... .###.",
    "=": "... ... ### ... ### ... ...",
    "<": "... ..# .#. #.. .#. ..# ...",
    ">": "... #.. .#. ..# .#. #.. ...",
    "~": ".... .... .#.# #.#. .... .... ....",
    "^": ".#. #.# ... ... ... ... ...",
    "|": "# # # # # # #",
    $: ".#. ### #.. ### ..# ### .#.",
    "\u0131": ". . # # # # #",
    "\u0237": ".. .. .# .# .# .# .# .# #.",
    "\u00df": ".##. #..# #..# #.#. #..# #..# #.#.",
    "\u0110": ".###. .#..# .#..# ###.# .#..# .#..# .###.",
    "\u0111": "...#. ..### ...#. .###. #..#. #..#. .###.",
  };

  const MINI_MARKS = {
    "\u0300": ["above", "#. .#"],
    "\u0301": ["above", ".# #."],
    "\u0302": ["above", ".#. #.#"],
    "\u0303": ["above", ".#.# #.#."],
    "\u0304": ["above", "###"],
    "\u0306": ["above", "#.# .#."],
    "\u0307": ["above", "#"],
    "\u0308": ["above", "#.#"],
    "\u0309": ["above", "## .#"],
    "\u030a": ["above", ".#. #.# .#."],
    "\u030b": ["above", "#.# #.#"],
    "\u030c": ["above", "#.# .#."],
    "\u031b": ["side", "# ."],
    "\u0323": ["under", "#"],
    "\u0326": ["below", ".# #."],
    "\u0327": ["below", ".# #."],
    "\u0328": ["hang", "#. .#"],
  };

  const CHUNK_ART = {
    A: "..###.. .#####. ##...## ##...## ##...## ####### ##...## ##...## ##...##",
    B: "######. ##...## ##...## ##...## ######. ##...## ##...## ##...## ######.",
    C: ".#####. ##...## ##..... ##..... ##..... ##..... ##..... ##...## .#####.",
    D: "#####.. ##..##. ##...## ##...## ##...## ##...## ##...## ##..##. #####..",
    E: "###### ##.... ##.... ##.... #####. ##.... ##.... ##.... ######",
    F: "###### ##.... ##.... ##.... #####. ##.... ##.... ##.... ##....",
    G: ".#####. ##...## ##..... ##..... ##.#### ##...## ##...## ##...## .#####.",
    H: "##...## ##...## ##...## ##...## ####### ##...## ##...## ##...## ##...##",
    I: "#### .##. .##. .##. .##. .##. .##. .##. ####",
    J: "...### ....## ....## ....## ....## ....## ##..## ##..## .####.",
    K: "##...## ##..##. ##.##.. ####... ###.... ####... ##.##.. ##..##. ##...##",
    L: "##.... ##.... ##.... ##.... ##.... ##.... ##.... ##.... ######",
    M: "##...## ###.### ####### ##.#.## ##.#.## ##...## ##...## ##...## ##...##",
    N: "##...## ###..## ###..## ####.## ##.#.## ##.#### ##..### ##..### ##...##",
    O: ".#####. ##...## ##...## ##...## ##...## ##...## ##...## ##...## .#####.",
    P: "######. ##...## ##...## ##...## ######. ##..... ##..... ##..... ##.....",
    Q: ".#####. ##...## ##...## ##...## ##...## ##...## ##.#.## ##..##. .###.##",
    R: "######. ##...## ##...## ##...## ######. ##.##.. ##..##. ##...## ##...##",
    S: ".#####. ##...## ##..... ###.... .#####. ....### .....## ##...## .#####.",
    T: "###### ..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##..",
    U: "##...## ##...## ##...## ##...## ##...## ##...## ##...## ##...## .#####.",
    V: "##...## ##...## ##...## ##...## ##...## .##.##. .##.##. ..###.. ..###..",
    W: "##...## ##...## ##...## ##...## ##.#.## ##.#.## ####### ###.### ##...##",
    X: "##...## ##...## .##.##. ..###.. ..###.. ..###.. .##.##. ##...## ##...##",
    Y: "##..## ##..## ##..## ##..## .####. ..##.. ..##.. ..##.. ..##..",
    Z: "####### .....## ....##. ...##.. ..##... .##.... ##..... ##..... #######",
    0: ".#####. ##...## ##..### ##.#.## ##.#.## ###..## ##...## ##...## .#####.",
    1: "..##.. .###.. ####.. ..##.. ..##.. ..##.. ..##.. ..##.. ######",
    2: ".#####. ##...## .....## ....##. ...##.. ..##... .##.... ##..... #######",
    3: ".#####. ##...## .....## .....## ..####. .....## .....## ##...## .#####.",
    4: "....### ...#### ..##.## .##..## ##...## ####### .....## .....## .....##",
    5: "####### ##..... ##..... ######. .....## .....## .....## ##...## .#####.",
    6: ".#####. ##...## ##..... ##..... ######. ##...## ##...## ##...## .#####.",
    7: "####### .....## .....## ....##. ...##.. ...##.. ..##... ..##... ..##...",
    8: ".#####. ##...## ##...## ##...## .#####. ##...## ##...## ##...## .#####.",
    9: ".#####. ##...## ##...## ##...## .###### .....## .....## ##...## .#####.",
    "'": "## ## .#",
    "-": ".... .... .... .... #### ####",
    ".": ".. .. .. .. .. .. .. ## ##",
    "!": "## ## ## ## ## ## .. ## ##",
    "?": ".#####. ##...## .....## ....##. ...##.. ...##.. ....... ...##.. ...##..",
    "\u0110": ".#####.. .##..##. .##...## .##...## ####..## .##...## .##...## .##..##. .#####..",
  };

  const CHUNK_MARKS = {
    "\u0300": ["above", "##. .##"],
    "\u0301": ["above", ".## ##."],
    "\u0302": ["above", ".###. ##.##"],
    "\u0303": ["above", ".##.# #.##."],
    "\u0304": ["above", "#####"],
    "\u0306": ["above", "#...# .###."],
    "\u0307": ["above", "## ##"],
    "\u0308": ["above", "##.## ##.##"],
    "\u0309": ["above", "##. ..# .#."],
    "\u030a": ["above", ".##. #..# .##."],
    "\u030b": ["above", ".##.## ##.##."],
    "\u030c": ["above", "##.## .###."],
    "\u031b": ["side", ".# ## #."],
    "\u0323": ["under", "##"],
    "\u0326": ["below", ".# ##"],
    "\u0327": ["below", ".#. ##."],
    "\u0328": ["hang", "#. ##"],
  };

  const BARE = { i: "\u0131", j: "\u0237" };
  const CACHE_MAX = 500;
  const segmenter = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  let scratch = null;

  function grid(art) {
    const rows = art.split(" ");
    const w = Math.max(...rows.map((row) => row.length));
    const bits = new Uint8Array(w * rows.length);
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] === "#") bits[y * w + x] = 1;
    });
    return { w, h: rows.length, bits, ox: 0, oy: 0, adv: w };
  }

  function make(spec, art, marks) {
    const glyphs = new Map(Object.entries(art).map(([ch, rows]) => [ch, grid(rows)]));
    const accents = new Map(Object.entries(marks).map(([ch, [at, rows]]) => [ch, { at, g: grid(rows) }]));
    return { ...spec, glyphs, accents, known: new Map(), lines: new Map(), cuts: new Map() };
  }

  const MINI = make({ height: 7, gap: 1, space: 3, caps: false, system: "600 10px", cut: 110 }, MINI_ART, MINI_MARKS);
  const CHUNK = make({ height: 9, gap: 1, space: 4, caps: true, system: "800 13px", cut: 120 }, CHUNK_ART, CHUNK_MARKS);

  function plain(font, ch) {
    return font.glyphs.get(ch) || (font.caps ? font.glyphs.get(ch.toUpperCase()) : undefined);
  }

  function inked(g) {
    const cells = [];
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.bits[y * g.w + x]) cells.push([x, y]);
    return cells;
  }

  function compose(font, ch) {
    const parts = Array.from(ch.normalize("NFD"));
    if (parts.length < 2) return null;
    const marks = parts.slice(1).map((mark) => font.accents.get(mark));
    if (marks.some((mark) => !mark)) return null;
    const above = marks.some((mark) => mark.at === "above");
    const base = plain(font, above && BARE[parts[0]] ? BARE[parts[0]] : parts[0]);
    if (!base) return null;
    const cells = inked(base);
    if (!cells.length) return null;
    const top = Math.min(...cells.map(([, y]) => y));
    let up = top - 2;
    let down = Math.max(...cells.map(([, y]) => y)) + 1;
    for (const { at, g } of marks) {
      let x0 = Math.floor((base.w - g.w) / 2);
      let y0 = 0;
      if (at === "above") {
        y0 = up - g.h + 1;
        up = y0 - 1;
      } else if (at === "side") {
        x0 = base.w;
        y0 = top - 1;
      } else {
        if (at === "hang") x0 = base.w - g.w;
        y0 = down + (at === "under" ? 1 : 0);
        down = y0 + g.h;
      }
      for (const [x, y] of inked(g)) cells.push([x + x0, y + y0]);
    }
    const minX = Math.min(...cells.map(([x]) => x));
    const maxX = Math.max(...cells.map(([x]) => x));
    const minY = Math.min(...cells.map(([, y]) => y));
    const maxY = Math.max(...cells.map(([, y]) => y));
    const w = maxX - minX + 1;
    const bits = new Uint8Array(w * (maxY - minY + 1));
    for (const [x, y] of cells) bits[(y - minY) * w + x - minX] = 1;
    return { w, h: maxY - minY + 1, bits, ox: minX, oy: minY, adv: Math.max(base.adv, maxX + 1) };
  }

  function glyph(font, ch) {
    let g = font.known.get(ch);
    if (g !== undefined) return g;
    g = plain(font, ch) || compose(font, ch) || null;
    font.known.set(ch, g);
    return g;
  }

  function raster(font, run) {
    if (!scratch) scratch = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const g = scratch;
    const size = parseInt(font.system.split(" ")[1], 10);
    const face = `${font.system} system-ui, sans-serif`;
    g.font = face;
    const w = clamp(Math.ceil(g.measureText(run).width) + 6, 4, 600);
    const h = size * 2 + 6;
    const line = size + 4;
    g.canvas.width = w;
    g.canvas.height = h;
    g.font = face;
    g.textBaseline = "alphabetic";
    g.fillStyle = "#fff";
    g.fillText(run, 3, line);
    const data = g.getImageData(0, 0, w, h).data;
    let minX = w;
    let maxX = -1;
    let minY = h;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] < font.cut) continue;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    if (maxX < 0) return { w: 1, h: 1, bits: new Uint8Array(1), ox: 0, oy: 0, adv: font.space };
    const gw = maxX - minX + 1;
    const gh = maxY - minY + 1;
    const bits = new Uint8Array(gw * gh);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) if (data[((y + minY) * w + x + minX) * 4 + 3] >= font.cut) bits[y * gw + x] = 1;
    return { w: gw, h: gh, bits, ox: 0, oy: minY - line + font.height, adv: gw };
  }

  function edge(g) {
    if (g.edge) return g.edge;
    const w = g.w + 2;
    const h = g.h + 2;
    const bits = new Uint8Array(w * h);
    for (let y = 0; y < g.h; y++) {
      for (let x = 0; x < g.w; x++) {
        if (!g.bits[y * g.w + x]) continue;
        for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) bits[(y + dy) * w + x + dx] = 1;
      }
    }
    g.edge = { w, h, bits };
    return g.edge;
  }

  const clusters = (text) => (segmenter ? Array.from(segmenter.segment(text), (part) => part.segment) : Array.from(text));

  function layout(font, text) {
    let line = font.lines.get(text);
    if (line) return line;
    const items = [];
    let pen = 0;
    let run = "";
    const put = (g) => {
      items.push({ g, x: pen });
      pen += g.adv + font.gap;
    };
    const flush = () => {
      if (run) put(raster(font, run));
      run = "";
    };
    for (const ch of clusters(text.normalize("NFC"))) {
      if (ch === " ") {
        flush();
        pen += font.space;
        continue;
      }
      const g = glyph(font, ch);
      if (g) {
        flush();
        put(g);
      } else run += ch;
    }
    flush();
    line = { items, w: Math.max(0, pen - font.gap) };
    if (font.lines.size > CACHE_MAX) font.lines.clear();
    font.lines.set(text, line);
    return line;
  }

  function cut(font, text, max, keepEnd) {
    const key = `${keepEnd ? "<" : ">"}${max}|${text}`;
    let out = font.cuts.get(key);
    if (out !== undefined) return out;
    out = text;
    if (layout(font, text).w > max) {
      const parts = clusters(text.normalize("NFC"));
      while (parts.length > 1 && layout(font, keepEnd ? parts.join("") : `${parts.join("").trimEnd()}.`).w > max) {
        if (keepEnd) parts.shift();
        else parts.pop();
      }
      out = keepEnd ? parts.join("") : `${parts.join("").trimEnd()}.`;
    }
    if (font.cuts.size > CACHE_MAX) font.cuts.clear();
    font.cuts.set(key, out);
    return out;
  }

  return {
    MINI,
    CHUNK,

    width(text, font) {
      return layout(font, text).w;
    },

    fit(text, font, max) {
      return cut(font, text, max, false);
    },

    tail(text, font, max) {
      return cut(font, text, max, true);
    },

    draw(text, x, y, font, color, outline = -1, align = 0) {
      const line = layout(font, text);
      const x0 = Math.round(x - line.w * align);
      if (outline >= 0) for (const { g, x: gx } of line.items) Pix.bits(edge(g), x0 + gx + g.ox - 1, y + g.oy - 1, outline);
      for (const { g, x: gx } of line.items) Pix.bits(g, x0 + gx + g.ox, y + g.oy, color);
      return line.w;
    },
  };
})();
