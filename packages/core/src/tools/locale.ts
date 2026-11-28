/**
 * The live language switch: how a page holds up in other languages before anyone translates it.
 *
 * - **Pseudo text**: every piece of text on the page is made longer and accented, the way German
 *   or Finnish run longer than English ("Save" → "[Šàṽé ~~~~]"), so text that gets cut off or
 *   spills out of its box shows up, and a missing "]" says something cut the end off.
 * - **Right to left**: the page is flipped (dir="rtl"), as Arabic and Hebrew readers see it.
 *
 * Live, through the recorder script (a switch on the Chaos page). Checking a page for text that is
 * cut off, or written into the code instead of a translation file, is Assay's job (`assay look`).
 */

export interface LocaleSettings {
  /** Longer, accented text. */
  pseudo?: boolean;
  /** The page flipped right to left. */
  rtl?: boolean;
}

/**
 * Runs in the page (the recorder adds it when the switch is on). Text nodes and a few attributes
 * are changed in place and changed again when the app updates them; the originals are kept.
 */
export const PSEUDO_SCRIPT = String.raw`(function () {
  if (window.__dxPseudo) return;
  var opts = window.__dxLocale || {};
  var MAP = { a: "à", b: "ƀ", c: "ç", d: "ð", e: "é", f: "ƒ", g: "ĝ", h: "ĥ", i: "î", j: "ĵ", k: "ķ", l: "ļ", m: "ɱ", n: "ñ", o: "ö", p: "þ", q: "ǫ", r: "ŕ", s: "š", t: "ţ", u: "û", v: "ṽ", w: "ŵ", x: "ẋ", y: "ý", z: "ž",
    A: "À", B: "Ɓ", C: "Ç", D: "Ð", E: "É", F: "Ƒ", G: "Ĝ", H: "Ĥ", I: "Î", J: "Ĵ", K: "Ķ", L: "Ļ", M: "Ṁ", N: "Ñ", O: "Ö", P: "Þ", Q: "Ǫ", R: "Ŕ", S: "Š", T: "Ţ", U: "Û", V: "Ṽ", W: "Ŵ", X: "Ẋ", Y: "Ý", Z: "Ž" };
  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|CODE|PRE|KBD|SAMP|TEMPLATE|svg|SVG|MATH)$/;
  var ATTRS = ["placeholder", "title", "aria-label", "alt"];
  var texts = new WeakMap();
  var attrs = new WeakMap();
  var busy = false;
  function pseudo(s) {
    var core = s.trim();
    if (!/[A-Za-z]{2}/.test(core) || /^\S+@\S+\.\S+$/.test(core) || /^(https?:|www\.)/i.test(core)) return s;
    var lead = s.slice(0, s.length - s.replace(/^\s+/, "").length);
    var trail = s.slice(s.replace(/\s+$/, "").length);
    var out = "";
    for (var i = 0; i < core.length; i++) out += MAP[core[i]] || core[i];
    var n = core.length;
    var extra = Math.ceil(n * (n <= 10 ? 1 : n <= 20 ? 0.8 : n <= 50 ? 0.5 : 0.3));
    return lead + "[" + out + " " + new Array(extra + 1).join("~") + "]" + trail;
  }
  function skipped(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      if (SKIP.test(e.tagName) || e.isContentEditable || e.getAttribute("translate") === "no" || (e.classList && e.classList.contains("notranslate"))) return true;
    }
    return false;
  }
  function doText(node) {
    var parent = node.parentElement;
    if (!parent || skipped(parent)) return;
    var known = texts.get(node);
    var now = node.nodeValue || "";
    if (known && now === known.shown) return;
    var shown = pseudo(now);
    texts.set(node, { orig: now, shown: shown });
    if (shown !== now) node.nodeValue = shown;
  }
  function doAttrs(el) {
    if (skipped(el)) return;
    var kept = attrs.get(el) || {};
    var list = ATTRS.slice();
    if (el.tagName === "INPUT" && /^(submit|button|reset)$/i.test(el.type)) list.push("value");
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      var v = el.getAttribute(a);
      if (v == null || (kept[a] && kept[a].shown === v)) continue;
      var shown = pseudo(v);
      kept[a] = { orig: v, shown: shown };
      if (shown !== v) el.setAttribute(a, shown);
    }
    attrs.set(el, kept);
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) doAttrs(root);
    var w = document.createTreeWalker(root, 5);
    var n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) doText(n);
      else doAttrs(n);
    }
  }
  function flip() {
    if (opts.rtl && document.documentElement.getAttribute("dir") !== "rtl") document.documentElement.setAttribute("dir", "rtl");
  }
  function apply(fn) {
    busy = true;
    try { fn(); } finally { busy = false; }
  }
  var started = false;
  function start() {
    if (started) return;
    started = true;
    flip();
    if (!opts.pseudo) return;
    apply(function () { walk(document.body || document.documentElement); });
    new MutationObserver(function (records) {
      if (busy) return;
      apply(function () {
        for (var i = 0; i < records.length; i++) {
          var r = records[i];
          if (r.type === "characterData") doText(r.target);
          else if (r.type === "attributes") doAttrs(r.target);
          else for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]);
        }
      });
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(["value"]) });
  }
  // The text the app wrote, for an element: its own text nodes as they were before pseudo text.
  function original(el) {
    var out = "";
    for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) { var t = texts.get(c); out += t ? t.orig : c.nodeValue; }
    return out.replace(/\s+/g, " ").trim();
  }
  window.__dxPseudo = { start: start, original: original, pseudo: pseudo };
  if (opts.manual) return;
  // After the page has started (and a server-rendered page has hydrated), so the framework
  // doesn't see different text from what it rendered.
  var later = function () { setTimeout(start, 400); };
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later, { once: true });
})();`;
