{
const $ = (i) => document.getElementById(i), view = $("view"), root = document.documentElement;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const native = window.ReactNativeWebView, post = (m) => native?.postMessage(JSON.stringify(m));
const calm = matchMedia("(prefers-reduced-motion:reduce)"), night = matchMedia("(prefers-color-scheme:dark)");
const KEY = "arugamama.app.v1";

/* ---------- память ---------- */
const blank = () => ({ v: 1, seen: false, tapped: false, deeds: [], own: [], later: [], tally: { put: 0, yes: 0, no: 0 }, anchors: [], lessons: {}, signs: {}, garden: [], planted: 0, cur: null, set: { theme: "auto", penOnly: false, buzz: true, notify: null, askAt: 13 } });
const revive = (raw) => { const b = blank(); try { const d = typeof raw === "string" ? JSON.parse(raw) : raw; if (d && d.v === 1) return { ...b, ...d, deeds: Array.isArray(d.deeds) ? d.deeds : [], garden: Array.isArray(d.garden) ? d.garden : [], later: Array.isArray(d.later) ? d.later : [], anchors: Array.isArray(d.anchors) ? d.anchors : [], tally: { ...b.tally, ...d.tally }, own: Array.isArray(d.own) ? d.own.filter((x) => typeof x === "string") : [], set: { ...b.set, ...d.set } }; } catch {} return b; };
let stored = window.__STATE__ ?? null; if (stored == null && !native) try { stored = localStorage.getItem(KEY); } catch {}
let db = revive(stored);
const save = () => { if (demo) return; const s = JSON.stringify(db); if (native) post({ type: "save", state: s }); else try { localStorage.setItem(KEY, s); } catch {} };
const buzz = (ms = 14) => { if (db.set.buzz && !demo) post({ type: "buzz", ms }); };
const say = (t) => { if (native) return post({ type: "speak", text: t }); try { const u = new SpeechSynthesisUtterance(t); u.lang = "ja-JP"; u.rate = 0.82; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} };
const theme = () => { const d = db.set.theme === "dark" || (db.set.theme === "auto" && night.matches); root.classList.toggle("dark", d); post({ type: "theme", dark: d }); now.draw?.(); };

/* ---------- напоминания ---------- */
const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const hhmm = (h, m) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
/* ближайший дневной час, до которого не меньше восьми часов: ночью это тот же день после сна */
const nextNoon = (from = Date.now()) => { const d = new Date(from); d.setHours(db.set.askAt, 0, 0, 0); while (d.getTime() - from < 8 * 36e5) d.setDate(d.getDate() + 1); return d.getTime(); };
const whenAsk = (t) => { const d = new Date(t), k = dayKey(t), n = new Date(); n.setDate(n.getDate() + 1); return `${k === dayKey() ? "сегодня" : k === dayKey(n.getTime()) ? "завтра" : d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })} в ${hhmm(d.getHours(), d.getMinutes())}`; };
const due = () => db.later.filter((x) => x.at <= Date.now());
/* Текст решения в уведомление не попадает: его видно на заблокированном экране. */
function remind() {
  if (demo) return; const items = [], now0 = Date.now();
  if (db.set.notify) {
    for (const at of new Set(db.later.map((x) => x.at))) if (at > now0) items.push({ id: `later-${at}`, at, title: "Ещё хочешь?", body: "Ты отложил решение до сегодня. Посмотри на него днём.", view: "decisions" });
    for (const a of db.anchors) for (let i = 0; i < 14; i++) { const d = new Date(); d.setDate(d.getDate() + i); d.setHours(a.h, a.m, 0, 0); if (d.getTime() > now0 && !a.marks?.[dayKey(d.getTime())]) items.push({ id: `anchor-${a.id}-${i}`, at: d.getTime(), title: a.text, body: "Опора дня. Хватит и пяти минут, при любом настроении.", view: "home" }); }
  }
  post({ type: "reminders", items: items.sort((a, b) => a.at - b.at).slice(0, 60) });
}
const wantNotify = () => { if (db.set.notify === null) { db.set.notify = true; save(); post({ type: "askNotify" }); } remind(); };
window.__notify = (ok) => { db.set.notify = !!ok; save(); remind(); if (now.v === "settings") show("settings"); };

/* ---------- экраны ---------- */
let now = {}, stack = [], demo = null, penSeen = false, token = 0;
const VIEWS = {};
const TABS = [["home", "庭", "Сад"], ["practices", "行", "Практики"], ["path", "道", "Путь"], ["diary", "記", "Дела"]];
function show(v, a) {
  now.clean?.(); token++; now = { v, a }; view.className = ""; view.innerHTML = "";
  const tab = TABS.some((t) => t[0] === v);
  $("nav").hidden = !tab; $("nav").style.display = tab ? "" : "none"; view.style.setProperty("--pb", tab ? "0px" : "var(--sb)");
  $("nav").innerHTML = TABS.map((t) => `<button data-go="${t[0]}" class="${t[0] === v ? "on" : ""}"${t[0] === v ? ' aria-current="page"' : ""}><b lang="ja">${t[1]}</b>${t[2]}</button>`).join("");
  VIEWS[v](a);
}
const go = (v, a) => { if (TABS.some((t) => t[0] === v)) stack = v === "home" ? [] : [["home"]]; else if (now.v) stack.push([now.v, now.a]); show(v, a); };
const swap = (v, a) => show(v, a);
const back = () => { if (demo) return stopDemo(); const p = stack.pop(); if (p) show(...p); else post({ type: "exit" }); };
window.__back = back;
document.addEventListener("click", (e) => { const b = e.target.closest("[data-go],[data-say],[data-back]"); if (!b) return; if (b.dataset.say) return say(b.dataset.say); if ("back" in b.dataset) return back(); go(b.dataset.go, b.dataset.a); });
const alive = () => { const t = token; return () => t === token; };
const loop = (f) => { const ok = alive(); const t = (m) => { if (!ok()) return; f(m); requestAnimationFrame(t); }; requestAnimationFrame(t); };
const tween = (ms, f) => new Promise((r) => { if (calm.matches) { f(1); return r(); } const ok = alive(), t0 = performance.now(); const go = (t) => { if (!ok()) return; const k = Math.min(1, Math.max(0, (t - t0) / ms)); f(k); k < 1 ? requestAnimationFrame(go) : r(); }; requestAnimationFrame(go); });
const SAY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const word = (jp, kana, ru, speak = kana) => `<div class="word"><div><strong lang="ja">${jp}</strong>${kana !== jp ? `<span lang="ja">${kana}</span> · ` : ""}${ru}</div><button class="say" data-say="${speak}" aria-label="Послушать">${SAY}</button></div>`;
const bar = (t, extra = "") => `<div class="bar"><button class="bk" data-back aria-label="Назад">←</button><span>${t}</span>${extra || '<button disabled aria-hidden="true" style="visibility:hidden">←</button>'}</div>`;
const prac = (title, h, p, panel, extra) => { view.className = "prac"; view.innerHTML = bar(title, extra) + `<div class="head" aria-live="polite"><h1 id="h">${h}</h1><p id="p">${p}</p></div><div class="wrap" id="wrap"><canvas id="c"></canvas></div><div class="panel" id="panel">${panel}</div>`; };
const tell = (h, p) => { if (h != null) $("h").textContent = h; if (p != null) $("p").textContent = p; };

/* ---------- холст и стилус ---------- */
function stage(cv, draw) {
  const g = cv.getContext("2d"), G = new Garden(g), st = { g, G, W: 0, H: 0 };
  const size = () => { const b = cv.parentElement.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1); if (!b.width || !b.height) return; const was = [st.W, st.H]; if (was[0] === b.width && was[1] === b.height && st.d === d) return; st.d = d; st.W = G.W = b.width; st.H = G.H = b.height; cv.width = b.width * d; cv.height = b.height * d; g.setTransform(d, 0, 0, d, 0, 0); st.resized?.(...was); draw(); };
  const ro = new ResizeObserver(size); ro.observe(cv.parentElement); const c0 = now.clean; now.clean = () => { ro.disconnect(); c0?.(); }; now.draw = () => st.W && draw();
  st.size = size; return st;
}
function pen(cv, h) {
  let id = null; const pos = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top, e.pointerType === "pen" && e.pressure ? e.pressure : null, e.timeStamp]; };
  cv.addEventListener("pointerdown", (e) => { if (demo) return; if (e.pointerType === "pen") penSeen = true; else if (e.pointerType === "touch" && (penSeen || db.set.penOnly)) return; if (id !== null) return; id = e.pointerId; try { cv.setPointerCapture(id); } catch {} h.down(pos(e)); e.preventDefault(); });
  cv.addEventListener("pointermove", (e) => { if (e.pointerId !== id) return; const ev = e.getCoalescedEvents?.() ?? []; for (const q of ev.length ? ev : [e]) h.move?.(pos(q)); });
  for (const t of ["pointerup", "pointercancel"]) cv.addEventListener(t, (e) => { if (e.pointerId === id) { id = null; h.up?.(); } });
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
}
/* тонкое перо: ширина от нажима, у пальца постоянная */
const fine = (q, prev) => { const w = 2 + (q[2] ?? 0.45) * 7; return [q[0], q[1], prev ? prev[2] * 0.6 + w * 0.4 : w]; };
/* кисть: нажим, а у пальца скорость; начало черты заострено */
const brush = (q, s, B) => { const p = s[s.length - 1]; let w = B * 0.075; if (q[2] != null) w = B * (0.018 + 0.1 * q[2]); else if (p) { const v = Math.hypot(q[0] - p[0], q[1] - p[1]) / Math.max(4, q[3] - p[3]); w = B * Math.max(0.03, 0.085 - v * 0.03); } return [q[0], q[1], p ? p[2] * 0.75 + w * 0.25 : w * 0.45, q[3]]; };

/* ---------- сад, который растёт ---------- */
const SPOT = [[.46, .34], [.6, .72], [.3, .8], [.92, .32], [.42, .58], [.7, .4], [.08, .84], [.27, .28], [.56, .5], [.78, .88], [.17, .24], [.5, .88], [.34, .46], [.88, .5]];
const GROWS = { stone: ["stone", "камень"], sign: ["bamboo", "бамбук"], enso: ["lantern", "фонарь"], weather: ["fern", "папоротник"], senses: ["fern", "папоротник"], words: ["bamboo", "бамбук"], free: ["stone", "камень"], lesson: ["maple", "клён"] };
const BASE = [{ base: 1, k: "stone", x: .8, y: .66, r: .1, seed: 4 }, { base: 1, k: "maple", x: .17, y: .56, r: .1, seed: 2 }];
const garden = () => [...BASE, ...db.garden];
function plant(kind, note = "") { const n = db.planted++, [x, y] = SPOT[n % SPOT.length], it = { k: kind === "lesson" ? ["maple", "stone", "fern", "lantern", "bamboo"][n % 5] : GROWS[kind][0], x, y, r: .05 + .02 * rnd(n + 5), seed: n * 3 + 7, t: Date.now(), kind, note }; if (db.garden.length < SPOT.length) db.garden.push(it); else db.garden[n % SPOT.length] = it; save(); return it; }

/* откуда взялся предмет: дело, урок, знак или другая практика */
const ORIGIN = { stone: "Дело", sign: "Знак", enso: "Пять кругов", weather: "Погода внутри", senses: "Пять чувств", words: "Слова", free: "Вольный сад", lesson: "Урок" };
const tale = (o) => {
  if (o.base) return [o.k === "maple" ? "Старый клён" : "Старый камень", "Был здесь с самого начала"];
  if (!o.t) return ["Подпись не сохранилась", "Появилось до версии 1.2"];
  const when = new Date(o.t).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return o.kind === "stone" ? [o.note || "Своё дело", `Сделано ${when}`] : [o.note ? `${ORIGIN[o.kind]}: ${o.note}` : ORIGIN[o.kind], when];
};
function tellGarden(st, list) {
  const cv = $("c"), box = cv.parentElement, tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true; tip.setAttribute("role", "status"); box.append(tip);
  let hint = null; if (!db.tapped && db.garden.length) { hint = document.createElement("p"); hint.className = "hint"; hint.textContent = "Коснись предмета, узнаешь, откуда он"; box.append(hint); }
  st.picked = null;
  cv.addEventListener("click", (e) => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, near = st.G.place(list()).map((o) => ({ o, d: Math.hypot(x - o.X, y - (o.Y - (o.k === "stone" ? 0 : o.R * 0.45))) / Math.max(o.R * 1.35, 26) })).sort((a, c) => a.d - c.d)[0];
    const hit = near && near.d < 1 ? near.o : null; st.picked = hit && hit.seed !== st.picked?.seed ? hit : null; tip.hidden = !st.picked; now.draw();
    if (!st.picked) return; const [a, c] = tale(hit), h = document.createElement("b"), s = document.createElement("span"); h.textContent = a; s.textContent = c; tip.replaceChildren(h, s);
    const w = tip.offsetWidth, up = hit.Y - hit.R * (hit.k === "stone" ? 1.1 : 2.1) - tip.offsetHeight - 6; tip.style.left = Math.max(12, Math.min(st.W - w - 12, hit.X - w / 2)) + "px"; tip.style.top = (up > 56 ? up : Math.min(st.H - tip.offsetHeight - 16, hit.Y + hit.R * 1.2)) + "px";
    if (!db.tapped) { db.tapped = true; hint?.remove(); save(); }
  });
}

VIEWS.home = () => {
  view.className = "homev"; const cur = db.cur, ask = due(), day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), rest = PRACTICES.slice(2), pr = rest[day % rest.length], ls = LESSONS.find((l) => !db.lessons[l.id]);
  view.innerHTML = `<div class="hero"><div class="top"><b lang="ja">あるがまま</b><button data-go="settings">Настройки</button></div><canvas id="c" role="img" aria-label="Твой сад"></canvas></div><div class="home">
  ${cur ? '<button class="go now" id="now"></button>' : '<div class="row"><button class="go" data-go="stone">Мысль крутится</button><button class="go" data-go="wave">Качает</button></div>'}
  ${ask.length ? `<button class="due" data-go="decisions">Отложенное решение: ещё хочешь?</button>` : ""}
  ${db.anchors.length ? '<div class="anch" id="anch"></div>' : ""}
  <div class="row"><button class="alt half" data-go="${pr.id}"><span>${pr.t}</span><span>${pr.d}</span></button>
  ${ls ? `<button class="alt half" data-go="lesson" data-a="${ls.id}"><span>Урок ${LESSONS.indexOf(ls) + 1}</span><span>${ls.title}</span></button>` : '<button class="alt half" data-go="words"><span>Уроки пройдены</span><span>Повторить слова</span></button>'}</div></div>`;
  for (const a of db.anchors) { const b = document.createElement("button"), ok = !!a.marks?.[dayKey()]; b.textContent = `${ok ? "✓ " : ""}${a.text}`; b.className = ok ? "ok" : ""; b.setAttribute("aria-pressed", ok); b.onclick = () => { mark(a); show("home"); }; $("anch").append(b); }
  const st = stage($("c"), () => { st.G.scene(garden(), { top: 52, picked: st.picked }); st.G.edge(pal()); });
  st.size(); tellGarden(st, garden);
  if (cur) { const tick = () => { const l = Math.ceil((cur.start + cur.dur - Date.now()) / 6e4); $("now").textContent = `Идёт дело: ${name(cur.deed)}${l > 0 ? `, ещё ${l} мин` : ""}`; }; tick(); $("now").onclick = () => go("stone", "resume"); const t = setInterval(tick, 5000), c = now.clean; now.clean = () => { clearInterval(t); c?.(); }; }
};
VIEWS.practices = () => { view.innerHTML = `<div class="page"><h1>Что сейчас ближе?</h1><p class="soft">Выбирай по состоянию, а не по порядку. Каждая практика оставляет что-нибудь в саду.</p><div class="list">${PRACTICES.map((p) => `<button data-go="${p.id}"><i lang="ja">${p.jp}</i><span><b>${p.t}</b><span class="soft">${p.d}</span></span><small>${p.time}</small></button>`).join("")}</div></div>`; };
VIEWS.path = () => { const n = LESSONS.filter((l) => db.lessons[l.id]).length; view.innerHTML = `<div class="page"><h1>Одиннадцать уроков</h1><p class="soft">Каждый на две минуты: идея Мориты, японское слово и практика. ${n ? `Пройдено ${n} из ${LESSONS.length}.` : "Можно с любого места."}</p><div class="list">${LESSONS.map((l, i) => `<button data-go="lesson" data-a="${l.id}" class="${db.lessons[l.id] ? "done" : ""}"><i>${i + 1}</i><span><b>${l.title}</b><span class="soft" lang="ja">${l.jp}</span></span><small>${db.lessons[l.id] ? "пройден" : ""}</small></button>`).join("")}</div></div>`; };

VIEWS.lesson = (id) => {
  const l = LESSONS.find((x) => x.id === id), n = l.cards.length + 1; let k = 0;
  const draw = () => {
    const quiz = k === n - 1;
    view.innerHTML = bar(`Урок ${LESSONS.indexOf(l) + 1}`) + `<div class="page"><div class="dots">${Array.from({ length: n }, (_, i) => `<i class="${i <= k ? "on" : ""}"></i>`).join("")}</div>${quiz ? `<h1>${l.q}</h1><div class="opt">${l.a.map((a, i) => `<button data-i="${i}">${a}</button>`).join("")}</div><p class="txt" id="why" aria-live="polite"></p>` : `<h1>${l.title}</h1>${k === 0 || k === 1 ? word(l.jp, l.kana, l.ru) : ""}<p class="txt">${l.cards[k]}</p>`}</div><div class="foot row">${k ? '<button class="alt" id="pr">Назад</button>' : ""}<button class="go" id="nx"${quiz ? " disabled" : ""}>${quiz ? "Попробовать на деле" : "Дальше"}</button></div>`;
    if (k) $("pr").onclick = () => { k--; draw(); };
    $("nx").onclick = () => { if (!quiz) { k++; return draw(); } stack = [["home"], ["path"]]; l.go === "diary" ? go("diary") : show(l.go); };
    if (quiz) view.querySelectorAll(".opt button").forEach((b) => (b.onclick = () => { const ok = +b.dataset.i === l.ok; view.querySelectorAll(".opt button").forEach((x) => { x.className = +x.dataset.i === l.ok ? "yes" : "no"; x.disabled = true; }); $("why").textContent = (ok ? "Да. " : "Скорее другое. ") + l.why; $("nx").disabled = false; if (!db.lessons[l.id]) { db.lessons[l.id] = Date.now(); plant("lesson", l.title); } $("why").scrollIntoView({ block: "nearest" }); }));
  };
  draw();
};

/* ---------- камень и дело ---------- */
const name = (d) => (d.ink ? "своё дело" : d.text[0].toLowerCase() + d.text.slice(1));
const OWN = "Свои";
/* «Разное»: по одному делу из каждого раздела, каждый день новый порядок; посуда всегда первая */
const mixed = () => { const day = new Date().getDate(), cols = Object.values(DEEDS).map((v, i) => v.map((_, k) => v[(k + day * (i + 1)) % v.length])), out = ["Посуда"]; for (let k = 0; k < 18; k++) for (const c of cols) if (c[k] && !out.includes(c[k])) out.push(c[k]); return out; };
const remember = (t) => { if (demo || Object.values(DEEDS).flat().includes(t)) return; db.own = [t, ...db.own.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 24); };
function thumb(list, col, h = 44) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9; list.flat().forEach(([x, y]) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); });
  const k = Math.min(h / (d - b + 8), 210 / (c - a + 8), 1), el = document.createElement("canvas"), w = (c - a + 8) * k; el.width = w * 3; el.height = (d - b + 8) * k * 3; el.style.width = w + "px"; el.setAttribute("role", "img"); el.setAttribute("aria-label", "Дело, записанное от руки");
  const q = el.getContext("2d"); q.scale(3 * k, 3 * k); q.translate(4 - a, 4 - b); q.lineCap = q.lineJoin = "round"; q.strokeStyle = col; q.lineWidth = Math.max(3, 2.2 / k);
  for (const s of list) { q.beginPath(); s.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); if (s.length < 2) q.lineTo(s[0][0] + 0.1, s[0][1]); q.stroke(); } return el;
}
const label = (d, col) => { if (d.ink) return thumb(d.ink, col); const e = document.createElement("span"); e.textContent = d.text; return e; };
const MINS = [5, 10, 20, 40], RS = [[.56, .4], [.25, .66], [.36, .24], [.8, .26], [.12, .3], [.5, .78]];
let S = null;
VIEWS.stone = (arg) => {
  const fresh = () => ({ step: "think", strokes: [], stones: [], deed: null, mins: 10, start: 0, dur: 0, ghost: null, fly: 0 });
  if (arg === "resume" && db.cur) S = { ...fresh(), ...db.cur, step: "work" }; else if (arg === "do" || arg?.go === "do") S = { ...fresh(), step: "do", mins: arg.mins ?? 10 }; else S = fresh();
  let cat = arg?.cat ?? (!demo && db.own.length ? OWN : null), edit = false, live = null, tick = 0;
  prac("Камень и дело", "", "", "", demo ? '<button data-back>Закончить показ</button>' : '<button id="how">Показать</button>');
  if (!demo) $("how").onclick = startDemo;
  const prog = () => (S.step === "work" ? Math.min(1, (Date.now() - S.start) / S.dur) : 1);
  const list = () => [{ k: "stone", x: .86, y: .74, r: .1, seed: 4 }, ...S.stones.map((o) => ({ k: "stone", ...o }))];
  const draw = () => {
    const w = S.step === "think" || S.step === "do", g = st.g, P = pal(); st.G.scene(list(), { p: prog(), faint: w ? 0.5 : 1, rake: S.step === "work" });
    g.save(); if (S.fly) { const o = S.stones[S.stones.length - 1], k = 1 - S.fly * 0.93, X = o.x * st.W, Y = o.y * st.H; g.translate(X, Y); g.scale(k, k); g.translate(-X, -Y); g.globalAlpha = Math.max(0, 1 - S.fly * S.fly * 1.1); }
    if (w) st.G.ink(S.ghost ? [...S.strokes, ...S.ghost] : S.strokes, P.ink); g.restore(); st.G.edge(P);
  };
  const st = stage($("c"), draw); st.resized = (w) => { if (w) { const k = st.W / w; S.strokes.forEach((s) => s.forEach((q) => { q[0] *= k; q[1] *= k; })); } };
  S.redraw = draw; S.st = st;
  const persist = () => { if (demo) return; db.cur = S.step === "work" ? { deed: S.deed, mins: S.mins, start: S.start, dur: S.dur, stones: S.stones.map(({ x, y, r, seed }) => ({ x, y, r, seed })) } : null; save(); };
  const add = (at) => { const i = S.stones.length, [x, y] = at || RS[i] || [.08 + Math.random() * .6, .15 + Math.random() * .65], o = { x, y, r: .05 + .035 * rnd(i + 2), seed: i * 5 + 9, s: 0 }; S.stones.push(o); return o; };
  const undo = () => { S.strokes.pop(); sync(); draw(); };
  const sync = () => {
    if (S.step === "think") { $("ok").disabled = !S.strokes.length && !S.ghost; $("undo").disabled = !S.strokes.length; }
    if (S.step === "do") { document.querySelectorAll("[data-d]").forEach((b) => b.classList.toggle("on", S.deed?.text === b.dataset.d)); document.querySelectorAll("[data-m]").forEach((b) => b.classList.toggle("on", S.mins === +b.dataset.m)); $("ok").disabled = !S.deed && !S.strokes.length; }
    if (S.step === "work") { const l = Math.ceil((S.start + S.dur - Date.now()) / 6e4); $("left").textContent = demo ? "10 минут за 10 секунд" : l > 0 ? `ещё ${l} мин` : "время вышло"; if (prog() >= 1 && !demo) $("p").textContent = "Песок расчёсан. Можно закончить или спокойно доделать."; }
  };
  const chips = () => {
    const own = !demo && db.own.length ? [OWN] : []; if (cat === OWN && !own.length) cat = null;
    $("cats").innerHTML = [...own, "", ...Object.keys(DEEDS)].map((c) => `<button data-c="${c}">${c || "Разное"}</button>`).join("");
    $("cats").querySelectorAll("button").forEach((b) => { b.classList.toggle("on", (b.dataset.c || null) === cat); b.onclick = () => { cat = b.dataset.c || null; edit = false; chips(); }; });
    const all = cat === OWN ? db.own : cat ? DEEDS[cat] : mixed(), box = $("chips"), at = box.scrollLeft; box.innerHTML = "";
    const chip = (t, f, c = "") => { const b = document.createElement("button"); b.textContent = t; b.className = c; b.onclick = f; box.append(b); return b; };
    for (const d of all) chip(edit ? d + "  ×" : d, () => { if (edit) { db.own = db.own.filter((x) => x !== d); save(); return chips(); } S.deed = { text: d }; S.strokes = []; $("own").value = ""; sync(); draw(); }).dataset.d = d;
    if (cat === OWN) chip(edit ? "Готово" : "Убрать лишнее", () => { edit = !edit; chips(); }, "more");
    box.scrollLeft = edit ? at : 0; sync();
  };
  const step = (s) => {
    S.step = s; const el = $("panel");
    if (s === "think") { tell("Что крутится в голове?", "Напиши одну мысль, как есть. Не исправляй и не отвечай ей."); el.innerHTML = '<div class="row"><button class="alt" id="undo">Отменить черту</button><button class="go" id="ok">Пусть будет</button></div>'; $("undo").onclick = undo; $("ok").onclick = letBe; }
    if (s === "do") { if (arg?.want != null && !S.asked) { S.asked = true; tell("Какой самый маленький шаг?", arg.want ? `Ты хотел: ${arg.want}` : "Один шаг, который легко отменить."); } else tell("Что сделать руками?", S.stones.length ? "Мысль пусть лежит. Набери дело, напиши на песке или выбери." : "Набери дело, напиши на песке или выбери."); el.innerHTML = `<form id="ownf" class="add"><input id="own" maxlength="60" placeholder="Напиши своё дело" aria-label="Своё дело" autocomplete="off" enterkeyhint="go"></form><div class="row chips scr" id="cats"></div><div class="chips two" id="chips"></div><div class="row chips" id="mins">${MINS.map((m) => `<button data-m="${m}">${m} мин</button>`).join("")}</div><div class="row"><button class="go" id="ok">Начать</button></div>`;
      $("own").oninput = () => { const v = $("own").value.trim(); S.deed = v ? { text: v } : null; if (v) S.strokes = []; sync(); draw(); };
      $("own").onfocus = () => view.classList.add("typing"); $("own").onblur = () => setTimeout(() => view.classList.remove("typing"), 120);
      $("ownf").onsubmit = (e) => { e.preventDefault(); if (S.deed) begin(); };
      document.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { S.mins = +b.dataset.m; sync(); })); $("ok").onclick = begin; chips(); }
    if (s === "work") { tell("Делай, тревога пусть едет рядом", "Телефон можно отложить. Грабли идут, пока ты занят."); el.innerHTML = '<div class="deed" id="deed"></div><div class="row"><button class="alt" id="again">Мысль вернулась</button><button class="go" id="ok">Сделал</button></div>'; const t = document.createElement("span"); t.id = "left"; $("deed").append(label(S.deed, "#f2f4e8"), t); $("again").onclick = () => returned(); $("ok").onclick = done; }
    if (s === "end") { tell("Сделано: " + name(S.deed), "Камни остались на месте, а сад готов. Тревога могла не уйти, этого и не требовалось."); el.innerHTML = '<div class="row"><button class="alt" id="more">Ещё одно дело</button><button class="go" id="ok">В сад</button></div>'; $("more").onclick = () => { S.deed = null; cat = db.own.length && !demo ? OWN : null; step("do"); }; $("ok").onclick = () => (demo ? stopDemo() : go("home")); }
    sync(); persist(); draw();
  };
  const letBe = async () => { if (S.fly) return; $("ok").disabled = true; const o = add(); buzz(); await tween(950, (k) => { S.fly = k; o.s = Math.max(0, (k - 0.35) / 0.65); draw(); }); o.s = 1; S.fly = 0; S.strokes = []; S.ghost = null; step("do"); };
  const begin = () => { if (S.strokes.length) S.deed = { ink: S.strokes.map((s) => s.filter((_, i) => i % 2 === 0 || i === s.length - 1).map((q) => [Math.round(q[0]), Math.round(q[1])])) }; S.strokes = []; if (S.deed.text) remember(S.deed.text); S.start = Date.now(); S.dur = demo ? 10500 : S.mins * 6e4; step("work"); };
  const returned = async (at) => { const o = add(at); buzz(); tell("Есть. Пусть лежит.", `Мысль вернулась, это нормально. Возвращайся и ты: ${name(S.deed)}.`); await tween(600, (k) => { o.s = k; draw(); }); o.s = 1; persist(); };
  const done = () => { if (!demo) { db.deeds.unshift({ t: Date.now(), ...S.deed }); db.deeds.length = Math.min(db.deeds.length, 400); plant("stone", S.deed.text || ""); } S.stones.forEach((o) => (o.s = 1)); step("end"); };
  pen($("c"), { down: (q) => { if (S.fly || S.step === "end") return; if (S.step === "work") return void returned([q[0] / st.W, Math.min(0.88, q[1] / st.H)]); if (S.step === "do") { S.deed = null; $("own").value = ""; $("own").blur(); } live = [fine(q)]; S.strokes.push(live); sync(); draw(); }, move: (q) => { if (!live) return; const l = live[live.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 1.2) return; live.push(fine(q, l)); draw(); }, up: () => (live = null) });
  loop((t) => { if (S.step === "work" && (demo || t - tick > 1000)) { tick = t; sync(); draw(); } });
  st.size(); step(S.step);
};

/* показ: перо само проходит весь путь */
const HAND = [["а", .95, [[.8, -.8], [.4, -1], [.05, -.5], [.3, 0], [.72, -.45], [.8, -.95], [.78, -.2], [1, 0]]], [" ", .5], ["в", .85, [[0, -.4], [.4, -1.3], [.45, -1.9], [.15, -1.7], [.08, -.5], [.25, 0], [.65, -.15], [.65, -.65], [.35, -.9], [.9, -.8]]], ["д", .9, [[.8, -.8], [.4, -1], [.05, -.5], [.35, 0], [.75, -.5], [.8, -.95], [.72, .5], [.42, .95], [.2, .6], [.9, 0]]], ["р", .95, [[0, -.7], [.2, -1], [.18, .1], [.15, .95], [.2, -.3], [.5, -1], [.85, -.6], [.6, 0], [.25, -.1]]], ["у", .9, [[0, -1], [.1, -.3], [.4, -.05], [.75, -.4], [.8, -1], [.72, .5], [.42, .95], [.15, .6], [.9, 0]]], ["г", .8, [[0, -.75], [.25, -1], [.42, -.7], [.15, -.2], [.4, 0], [.7, -.25]]], ["?", .6, [[0, -1.5], [.3, -1.9], [.6, -1.5], [.3, -.9], [.3, -.45]], [[.3, -.05], [.32, -.02]]]];
function handwriting(x, y, h) { const out = []; for (const [, w, ...ss] of HAND) { for (const s of ss) { const pts = []; for (let i = 0; i < s.length - 1; i++) { const p0 = s[i - 1] || s[i], p1 = s[i], p2 = s[i + 1], p3 = s[i + 2] || p2; for (let k = 0; k < 8; k++) { const t = k / 8, f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); const X = f(p0[0], p1[0], p2[0], p3[0]), Y = f(p0[1], p1[1], p2[1], p3[1]); pts.push([x + (X - Y * 0.18) * h, y + Y * h, 3.2 + 1.8 * Math.sin((i + t) * 2.2)]); } } out.push(pts); } x += (w + 0.16) * h; } return out; }
const penTo = (x, y) => ($("pen").style.transform = `translate(${x}px,${y}px)`);
async function startDemo() {
  const d = (demo = { from: now.v === "stone" ? "stone" : "home" }), wait = (ms) => new Promise((r, x) => setTimeout(() => (demo === d ? r() : x("stop")), ms));
  const tap = async (b) => { b.scrollIntoView?.({ block: "nearest", inline: "nearest" }); const q = b.getBoundingClientRect(); penTo(q.left + q.width / 2, q.top + q.height / 2); await wait(750); b.classList.add("press"); await wait(220); b.classList.remove("press"); b.click(); };
  show("stone"); const P = $("pen");
  try {
    tell(null, "Мысль записываем один раз, как есть."); P.style.opacity = 1; await wait(400);
    const h = Math.min(52, S.st.W * 0.11), full = handwriting(S.st.W * 0.07, S.st.H * 0.45, h), all = full.flat(), b = $("c").getBoundingClientRect(); penTo(b.left + all[0][0], b.top + all[0][1]); await wait(700);
    P.style.transition = "opacity .3s"; await tween(3000, (k) => { if (demo !== d) return; let n = Math.ceil(k * all.length); const last = all[Math.max(0, n - 1)]; S.ghost = full.map((s) => { const r = s.slice(0, Math.max(0, n)); n -= s.length; return r; }).filter((s) => s.length); S.redraw(); penTo(b.left + last[0], b.top + last[1]); }); P.style.transition = "";
    await wait(500); tell(null, "Не отвечаем и не прогоняем. Она станет камнем и останется."); await wait(1100); $("ok").disabled = false; await tap($("ok")); await wait(2300);
    tell(null, "Выбираем простое дело на сейчас, руками."); await wait(1100); await tap(document.querySelector('[data-d="Посуда"]')); await wait(300); await tap(document.querySelector('[data-m="10"]')); await wait(300); await tap($("ok"));
    P.style.opacity = 0; await wait(3300); P.style.opacity = 1; tell(null, "Мысль вернётся. Тогда просто кладём ещё камень."); await wait(1200); await tap($("again")); await wait(500); P.style.opacity = 0;
    await wait(4300); P.style.opacity = 1; await tap($("ok")); P.style.opacity = 0; await wait(5200); stopDemo();
  } catch (e) { if (e !== "stop") throw e; }
}
function stopDemo() { if (!demo) return; const f = demo.from; demo = null; $("pen").style.opacity = 0; $("pen").style.transition = ""; show(f); }

/* ---------- волна ---------- */
VIEWS.wave = () => { view.innerHTML = bar("Волна") + `<div class="page"><h1>Куда качает?</h1><p class="soft">Не измеряй и не ищи причину. Просто заметь направление.</p><div class="wave3">${WAVES.map((w) => `<button data-go="surf" data-a="${w.id}"><b lang="ja">${w.jp}</b>${w.t}</button>`).join("")}</div>${db.later.length ? '<button class="alt" data-go="decisions" style="width:100%">Отложенные решения</button>' : ""}</div>`; };
VIEWS.surf = (id) => {
  const w = WAVES.find((x) => x.id === id);
  prac("波 · なみ", w.h, w.p, `<p>Камень на волне не управляет морем, но и не уплывает.</p><div class="row"><button class="alt" id="lt">Решу завтра</button><button class="go" id="do">Одно дело</button></div>${id === "down" ? '<button class="quiet" data-go="help">Совсем тяжело</button>' : ""}`, '<button data-say="なみ" aria-label="Послушать" style="color:var(--vio)"><svg width="24" height="24" ' + SAY.slice(5) + "</button>");
  $("lt").onclick = () => go("later"); $("do").onclick = () => { stack = [["home"]]; show("stone", { go: "do", cat: w.cat, mins: w.mins }); };
  const draw = (ms = 0) => {
    const g = st.g, { W, H } = st, P = pal(), t = calm.matches ? 2 : ms / 1000, dk = isDark(), sky = g.createLinearGradient(0, 0, 0, H * .6); sky.addColorStop(0, dk ? "#1d262c" : "#c3d3d3"); sky.addColorStop(1, dk ? "#3a474c" : "#eceadf"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const A = H * .055, sea = dk ? ["#33505a", "#27424c", "#1c333d", "#13262f"] : ["#8db1b8", "#6b97a2", "#4a7785", "#2f5a69"], top = (i, x) => H * (.4 + .15 * i) + Math.sin(x / (W * (.13 + .03 * i)) + t * (.9 - .12 * i) + i * 2) * A * (1 + .25 * i) + Math.sin(x / (W * .05) + t * 1.6 + i) * A * .2;
    sea.forEach((c, i) => { if (i === 2) { const o = { x: .5, y: 0, r: .13, seed: 4, X: W * .5, Y: H * .66, R: st.G.unit() * .15 }; st.G.stone(o, P); } g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, top(i, x)); g.lineTo(W, H); g.fill(); g.strokeStyle = dk ? "#a9c3c955" : "#ffffffaa"; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, top(i, x)); g.stroke(); });
    st.G.edge(P);
  };
  const st = stage($("c"), draw); st.size(); loop(draw);
};
VIEWS.help = () => { view.innerHTML = bar("Совсем тяжело") + '<div class="page"><h1>Не оставайся с этим один</h1><p class="txt">Когда так тяжело, упражнения не главное. Напиши или позвони человеку, которому доверяешь, прямо сейчас. Можно одной фразой: «Мне плохо, побудь со мной на связи».</p><p class="txt">Если приходят мысли о том, чтобы навредить себе или не жить, или ты в опасности, звони 112.</p></div><div class="foot row"><button class="go" id="dial">Набрать 112</button></div>'; $("dial").onclick = () => post({ type: "dial" }); };

/* ---------- решу завтра ---------- */
VIEWS.later = () => {
  let strokes = [], live = null; prac("Решу завтра", "Что тянет сделать?", `Запиши и закрой. Спрошу ${whenAsk(nextNoon())}. Срочное и про здоровье не откладывай.`, '<form class="add" id="f"><input id="lt" maxlength="140" placeholder="Например: бросить всё" aria-label="Что хочется решить" autocomplete="off" enterkeyhint="done"></form><div class="row"><button class="alt" id="undo">Отменить черту</button><button class="go" id="ok">Решу завтра</button></div>');
  const draw = () => { st.G.scene([{ k: "stone", x: .86, y: .74, r: .1, seed: 4 }], { faint: .5 }); st.G.ink(strokes, pal().ink); st.G.edge(pal()); }, st = stage($("c"), draw), sync = () => { $("ok").disabled = !strokes.length && !$("lt").value.trim(); $("undo").disabled = !strokes.length; draw(); };
  st.resized = (w) => { if (w) strokes.forEach((s) => s.forEach((q) => { q[0] *= st.W / w; q[1] *= st.W / w; })); };
  pen($("c"), { down: (q) => { $("lt").blur(); $("lt").value = ""; live = [fine(q)]; strokes.push(live); sync(); }, move: (q) => { if (!live) return; const l = live[live.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 1.2) return; live.push(fine(q, l)); draw(); }, up: () => (live = null) });
  $("lt").oninput = () => { if ($("lt").value.trim()) strokes = []; sync(); }; $("lt").onfocus = () => view.classList.add("typing"); $("lt").onblur = () => setTimeout(() => view.classList.remove("typing"), 120);
  $("undo").onclick = () => { strokes.pop(); sync(); };
  const keep = () => { const text = $("lt").value.trim(); if (!text && !strokes.length) return; db.later.push({ t: Date.now(), at: nextNoon(), ...(strokes.length ? { ink: strokes.map((s) => s.filter((_, i) => i % 2 === 0 || i === s.length - 1).map((q) => [Math.round(q[0]), Math.round(q[1])])) } : { text }) }); db.tally.put++; buzz(); save(); wantNotify(); stack = [["home"]]; show("decisions", "kept"); };
  $("ok").onclick = keep; $("f").onsubmit = (e) => { e.preventDefault(); keep(); }; st.size(); sync();
};
VIEWS.decisions = (arg) => {
  const T = db.tally, ready = due(), wait = db.later.filter((x) => x.at > Date.now());
  view.innerHTML = bar("Решу завтра") + `<div class="page"><h1>${ready.length ? "Ещё хочешь?" : wait.length ? "Пока закрыто" : "Ничего не отложено"}</h1><p class="soft">${ready.length ? "Сейчас день и волна другая. Любой ответ годится." : wait.length ? `${arg === "kept" ? "Записал. " : ""}Спрошу ${whenAsk(Math.min(...wait.map((x) => x.at)))}. До этого времени можно не думать.` : "Когда на волне захочется что-то решить, запиши это сюда."}</p><div id="cards" style="display:grid;gap:12px"></div>${T.yes + T.no >= 3 ? `<p class="txt">Решений с ответом: ${T.yes + T.no}. Днём ты всё ещё хотел ${T.yes}, отпустил ${T.no}.</p>` : ""}<button class="alt" data-go="later" style="width:100%">Отложить решение</button></div>`;
  const drop = (x) => { db.later = db.later.filter((y) => y !== x); save(); remind(); };
  for (const x of [...ready, ...wait]) {
    const ok = x.at <= Date.now(), c = document.createElement("div"), r = document.createElement("div"); c.className = "want"; r.className = "row"; if (x.ink) c.append(label(x, isDark() ? "#eceae0" : "#1d2418")); else { const p = document.createElement("p"); p.textContent = x.text; c.append(p); }
    const add = (t, cls, f) => { const b = document.createElement("button"); b.className = cls; b.textContent = t; b.onclick = f; r.append(b); };
    if (ok) { add("Ещё хочу", "go", () => { db.tally.yes++; drop(x); stack = [["home"]]; show("stone", { go: "do", want: x.text || "" }); }); add("Ещё день", "alt", () => { x.at = nextNoon(); save(); remind(); show("decisions"); }); }
    else { const s = document.createElement("span"); s.className = "soft"; s.textContent = `Спрошу ${whenAsk(x.at)}`; c.append(s); }
    add("Уже не хочу", "alt", () => { db.tally.no++; drop(x); show("decisions"); }); c.append(r); $("cards").append(c);
  }
};

/* ---------- опоры дня ---------- */
function mark(a) { const k = dayKey(), ref = `${a.id}:${k}`; a.marks ??= {}; if (a.marks[k]) { delete a.marks[k]; db.deeds = db.deeds.filter((d) => d.ref !== ref); } else { a.marks[k] = 1; db.deeds.unshift({ t: Date.now(), text: a.text, ref }); buzz(); } const old = dayKey(Date.now() - 40 * 864e5); for (const d of Object.keys(a.marks)) if (d < old) delete a.marks[d]; save(); remind(); }
VIEWS.anchors = () => {
  let h = 10, m = 0; view.innerHTML = bar("Опоры дня") + `<div class="page"><h1>Одно-два дела в своё время</h1><p class="soft">День держится на них, а не на настроении. Бери такое, что сделаешь и в плохой день. Пропуск ничего не обнуляет.</p><div id="cards" style="display:grid;gap:12px"></div>${db.anchors.length < 2 ? '<form id="f" style="display:grid;gap:12px"><div class="add"><input id="an" maxlength="40" placeholder="Пройтись" aria-label="Опора" autocomplete="off"></div><div class="step"><button type="button" id="mn" aria-label="Раньше">−</button><output id="tm">10:00</output><button type="button" id="pl" aria-label="Позже">+</button><button class="go" style="flex:1;font-size:16px">Добавить</button></div></form>' : '<p class="soft">Двух достаточно. Больше опор труднее держать, когда качает.</p>'}</div>`;
  for (const a of db.anchors) { const c = document.createElement("div"), p = document.createElement("p"), r = document.createElement("div"), b = document.createElement("button"), s = document.createElement("span"); c.className = "want"; p.textContent = a.text; const n = Object.keys(a.marks || {}).filter((d) => d > dayKey(Date.now() - 7 * 864e5)).length; s.className = "soft"; s.textContent = `Каждый день в ${hhmm(a.h, a.m)}${n ? `. За неделю: ${n}` : ""}`; r.className = "row"; b.className = "alt"; b.textContent = "Убрать"; b.onclick = () => { db.anchors = db.anchors.filter((x) => x !== a); save(); remind(); show("anchors"); }; r.append(b); c.append(p, s, r); $("cards").append(c); }
  if ($("f")) { const set = (d) => { const t = (h * 60 + m + d + 1440) % 1440; h = Math.floor(t / 60); m = t % 60; $("tm").textContent = hhmm(h, m); }; $("mn").onclick = () => set(-30); $("pl").onclick = () => set(30); $("f").onsubmit = (e) => { e.preventDefault(); const text = $("an").value.trim(); if (!text) return $("an").focus(); db.anchors.push({ id: Date.now().toString(36), text, h, m, marks: {} }); save(); wantNotify(); show("anchors"); }; }
};

/* ---------- один знак ---------- */
VIEWS.sign = () => {
  const day = SIGNS[Math.floor(Date.now() / 864e5) % SIGNS.length];
  view.innerHTML = bar("Один знак") + `<div class="page"><button class="word" data-go="write" data-a="${day.c}" style="width:100%;text-align:left"><div><strong lang="ja" style="font-size:64px">${day.c}</strong>Знак дня: ${day.ru}</div></button><p class="soft">Три листа: обвести, подсмотреть, по памяти. Черту нельзя исправить, только оставить и вести следующую.</p><div class="wx" style="grid-template-columns:repeat(auto-fill,minmax(72px,1fr))">${SIGNS.map((s) => `<button data-go="write" data-a="${s.c}" style="padding:10px 4px"><b lang="ja">${s.c}</b><span class="soft" style="font-size:13px">${db.signs[s.c] ? "было " + db.signs[s.c] : s.ru.split(",")[0]}</span></button>`).join("")}</div></div>`;
};
VIEWS.write = (c) => {
  const sg = SIGNS.find((s) => s.c === c), paths = STROKES[c], two = paths.map((d) => new Path2D(d)), svg = paths.map((d) => { const e = document.createElementNS("http://www.w3.org/2000/svg", "path"); e.setAttribute("d", d); return { e, L: e.getTotalLength() }; });
  let sheet = 0, ink = [], live = null, at = performance.now(); const NAMES = ["Лист 1: обведи", "Лист 2: по точкам", "Лист 3: по памяти"];
  prac(`${sg.kana} · ${sg.ru}`, "", "", "", `<button data-say="${sg.say || sg.kana}" aria-label="Послушать" style="color:var(--vio)"><svg width="24" height="24" ${SAY.slice(5)}</button>`);
  const box = () => { const B = Math.min(st.W, st.H) * 0.9; return { B, x: (st.W - B) / 2, y: (st.H - B) / 2, k: B / 109 }; };
  const draw = (t = performance.now()) => {
    const g = st.g, P = pal(), { B, x, y, k } = box(); st.G.sand(P);
    g.strokeStyle = P.lo; g.lineWidth = 1.2; g.strokeRect(x, y, B, B); g.setLineDash([5, 7]); g.beginPath(); g.moveTo(x + B / 2, y); g.lineTo(x + B / 2, y + B); g.moveTo(x, y + B / 2); g.lineTo(x + B, y + B / 2); g.stroke(); g.setLineDash([]);
    const i = ink.length - (live ? 1 : 0); g.save(); g.translate(x, y); g.scale(k, k); g.lineCap = g.lineJoin = "round";
    if (sheet === 0) { g.strokeStyle = P.guide; g.lineWidth = 7; two.forEach((p, n) => n >= i && g.stroke(p)); }
    if (sheet < 2 && i < two.length && !live) { const { e, L } = svg[i], q = calm.matches ? 1 : Math.min(1, ((t - at) % 2300) / 1500), a = e.getPointAtLength(0), b = e.getPointAtLength(L * q); g.strokeStyle = g.fillStyle = P.ink; if (sheet === 0) { g.globalAlpha = 0.45; g.lineWidth = 3; g.setLineDash([L * q, 999]); g.stroke(two[i]); g.setLineDash([]); g.globalAlpha = 1; } g.beginPath(); g.arc(a.x, a.y, 2.2, 0, 7); g.fill(); if (sheet === 0) { g.beginPath(); g.arc(b.x, b.y, 3, 0, 7); g.fill(); } }
    g.restore(); st.G.ink(ink, isDark() ? "#efece0" : "#191c16"); st.G.edge(P);
  };
  const st = stage($("c"), draw); st.resized = (w, h) => { if (!w) return; const b0 = Math.min(w, h) * 0.9, n = box(), f = n.B / b0; ink.forEach((s) => s.forEach((q) => { q[0] = n.x + (q[0] - (w - b0) / 2) * f; q[1] = n.y + (q[1] - (h - b0) / 2) * f; q[2] *= f; })); };
  const status = () => { const n = paths.length, i = ink.length; if (i >= n) return finish(); tell(NAMES[sheet], i ? `Черта ${i + 1} из ${n}` : sheet === 0 ? "Точка показывает, откуда и куда вести. Одна черта, один выдох." : sheet === 1 ? "Точка отмечает только начало." : `Черт всего ${n}. Не вспомнил, веди как помнишь.`); $("panel").innerHTML = '<div class="row"><button class="alt" id="skip">Новый лист</button><button class="go" id="end">Хватит</button></div>'; $("skip").onclick = () => { ink = []; at = performance.now(); status(); draw(); }; $("end").onclick = finishAll; };
  const finish = () => { tell(["Как есть.", "Как есть.", "Как есть."][sheet], sg.note); $("panel").innerHTML = `<div class="deed"><span lang="ja">${sg.ex}</span><span>${sg.exk} · ${sg.exr}</span></div><div class="row"><button class="alt" data-say="${sg.exk}">Послушать</button><button class="go" id="nx">${sheet < 2 ? "Следующий лист" : "Готово"}</button></div>`; $("nx").onclick = () => { if (sheet < 2) { sheet++; ink = []; at = performance.now(); status(); draw(); } else finishAll(); }; };
  const finishAll = () => { if (!ink.length && !sheet) return back(); db.signs[c] = (db.signs[c] || 0) + 1; reward("sign", `${c}, ${sg.ru}`); };
  const hint = (s, i) => { const { x, y, k } = box(), { e, L } = svg[i], a = e.getPointAtLength(0), b = e.getPointAtLength(L), u = [(s[0][0] - x) / k, (s[0][1] - y) / k], v = [(s[s.length - 1][0] - x) / k, (s[s.length - 1][1] - y) / k], dx = b.x - a.x, dy = b.y - a.y, dot = dx * (v[0] - u[0]) + dy * (v[1] - u[1]); if (Math.hypot(dx, dy) > 18 && dot < 0) { const h = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "слева направо" : "справа налево") : dy > 0 ? "сверху вниз" : "снизу вверх"; return `Обычно эту черту ведут ${h}. Оставляем как есть, дальше.`; } if (Math.hypot(u[0] - a.x, u[1] - a.y) > 34) return "Эта черта живёт в другом месте. Ничего, дальше."; return ""; };
  pen($("c"), { down: (q) => { if (ink.length >= paths.length) return; const { B } = box(); live = [brush(q, [], B)]; ink.push(live); draw(); }, move: (q) => { if (!live) return; const l = live[live.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 1.4) return; live.push(brush(q, live, box().B)); draw(); }, up: () => { if (!live) return; const s = live, i = ink.length - 1; live = null; at = performance.now(); buzz(8); const m = Math.hypot(s[s.length - 1][0] - s[0][0], s[s.length - 1][1] - s[0][1]); if (s.length < 3 && m < 4 && svg[i].L > 22) ink.pop(); else { status(); const h = hint(s, i); if (h) tell(null, h); } draw(); } });
  st.size(); status(); loop((t) => { if (sheet === 0 && !live && ink.length < paths.length) draw(t); });
};

/* ---------- пять кругов ---------- */
VIEWS.enso = () => {
  let rings = [], live = null, t0 = performance.now(), phase = ""; const IN = 4000, OUT = 6000;
  prac("Пять кругов", "Вдох", "На вдохе перо ждёт над песком, на выдохе ведёт круг.", '<p>Если следить за дыханием тревожнее, не следи. Просто рисуй круги.</p><div class="row"><button class="go" id="end">Хватит</button></div>'); $("end").onclick = () => (rings.length ? reward("enso") : back());
  const ring = (s, dx, dy, k) => { const g = st.g, P = pal(); g.save(); g.translate(dx, dy); g.scale(k, k); g.strokeStyle = isDark() ? "#efece0" : "#191c16"; g.lineCap = "round"; const B = Math.min(st.W, st.H) * 0.075; for (let b = -5; b <= 5; b++) { const dry = 0.55 + 0.45 * rnd(b + 20); g.lineWidth = B / 7; g.globalAlpha = 0.9; g.beginPath(); let pen = false; for (let i = 1; i < s.length; i++) { const f = i / s.length, a = s[Math.max(0, i - 3)], c = s[Math.min(s.length - 1, i + 3)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, w = (b / 5) * B * 0.5 * Math.min(1, i / 6) * (s[i][2] ?? 1), X = s[i][0] - ((c[1] - a[1]) / l) * w, Y = s[i][1] + ((c[0] - a[0]) / l) * w; if (f > dry && rnd(b * 31 + Math.floor(i / 7)) > 0.45) { pen = false; continue; } pen ? g.lineTo(X, Y) : g.moveTo(X, Y); pen = true; } g.stroke(); } g.restore(); };
  const draw = (t = performance.now()) => {
    const g = st.g, P = pal(), { W, H } = st, R = Math.min(W, H) * 0.36, q = (t - t0) % (IN + OUT), inn = q < IN, k = inn ? q / IN : (q - IN) / OUT; st.G.sand(P);
    const cx = W / 2, cy = H * 0.46; if (!calm.matches && rings.length < 5) { const r = R * (inn ? 0.25 + 0.75 * (1 - Math.cos(k * Math.PI)) / 2 : 1 - 0.75 * (1 - Math.cos(k * Math.PI)) / 2); g.fillStyle = isDark() ? "#463b8055" : "#ddd6ff99"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
    if (!inn && !live && rings.length < 5) { const a = -Math.PI / 2 + k * Math.PI * 2; g.fillStyle = P.ink; g.beginPath(); g.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 6, 0, 7); g.fill(); }
    if (live) ring(live, 0, 0, 1); const sm = Math.min(52, W / 7); for (let i = 0; i < 5; i++) { const X = W / 2 + (i - 2) * sm * 1.2, Y = H - sm * 0.95; g.strokeStyle = P.lo; g.lineWidth = 1.2; g.beginPath(); g.arc(X, Y, sm * 0.42, 0, 7); g.stroke(); if (rings[i]) { const s = rings[i], k = (sm * 0.84) / s.size; ring(s.pts, X - s.cx * k, Y - s.cy * k, k); } } st.G.edge(P);
    const ph = inn ? "Вдох" : "Выдох, веди круг"; if (ph !== phase && rings.length < 5) { phase = ph; $("h").textContent = ph; }
  };
  const st = stage($("c"), draw);
  pen($("c"), { down: (q) => { if (rings.length < 5) live = [[q[0], q[1], q[2] == null ? 1 : 0.5 + q[2]]]; }, move: (q) => { if (!live) return; const l = live[live.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 2) live.push([q[0], q[1], q[2] == null ? 1 : 0.5 + q[2]]); }, up: () => { if (!live) return; const s = live; live = null; if (s.length < 14) return; const xs = s.map((p) => p[0]), ys = s.map((p) => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys); rings.push({ pts: s, cx: (a + b) / 2, cy: (c + d) / 2, size: Math.max(b - a, d - c, 20) }); buzz(8); if (rings.length >= 5) { tell("Пять разных кругов", "Ровный или кривой, каждый был один выдох. 円相, «энсо», так и рисуют: одним движением, без правки."); $("panel").innerHTML = '<div class="row"><button class="alt" data-say="えんそう">Послушать 円相</button><button class="go" id="end">Готово</button></div>'; $("end").onclick = () => reward("enso"); } } });
  st.size(); loop(draw);
};

/* ---------- погода ---------- */
VIEWS.weather = () => { view.innerHTML = bar("Погода внутри") + `<div class="page"><h1>Какая сейчас погода?</h1><p class="soft">Не «почему» и не «насколько плохо». Просто выгляни в окно внутрь себя.</p><div class="wx">${WEATHER.map((w) => `<button data-go="sky" data-a="${w.id}"><b lang="ja">${w.w}</b><span>${w.ru}</span></button>`).join("")}</div></div>`; };
VIEWS.sky = (id) => {
  const w = WEATHER.find((x) => x.id === id);
  prac(`${w.w} · ${w.kana}`, w.ru[0].toUpperCase() + w.ru.slice(1), w.t, `<p>Погода идёт сама. Что берёшь с собой?</p><div class="row"><button class="alt" id="end">Просто посмотрел</button><button class="go" id="do">Одно дело</button></div>`, `<button data-say="${w.kana}" aria-label="Послушать" style="color:var(--vio)"><svg width="24" height="24" ${SAY.slice(5)}</button>`);
  $("end").onclick = () => reward("weather", w.ru); $("do").onclick = () => { plant("weather", w.ru); stack = [["home"]]; show("stone", "do"); };
  const D = { hare: ["#8fc3e6", "#e9f1e4"], kumori: ["#a9afae", "#d9d9d1"], ame: ["#7d8c93", "#bcc4c0"], kaze: ["#9cc0c4", "#e6e4cf"], kiri: ["#c3c8c3", "#e3e4dd"], arashi: ["#39424b", "#77807f"] }, N = { hare: ["#22384a", "#4d5a4e"], kumori: ["#2c302f", "#464a45"], ame: ["#20292e", "#3b4544"], kaze: ["#22353a", "#4a5148"], kiri: ["#373b38", "#525650"], arashi: ["#12171c", "#333b3c"] };
  const draw = (ms = 0) => {
    const g = st.g, { W, H } = st, P = pal(), t = calm.matches ? 4 : ms / 1000, c = (isDark() ? N : D)[id], sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, c[0]); sky.addColorStop(1, c[1]); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const cloud = (x, y, s, col) => { g.fillStyle = col; for (const [a, b, r] of [[-1, .1, .5], [-.4, -.2, .62], [.3, -.1, .56], [.95, .12, .42]]) { g.beginPath(); g.ellipse(x + a * s, y + b * s, r * s, r * s * .62, 0, 0, 7); g.fill(); } g.fillRect(x - s * 1.1, y + s * .1, s * 2.2, s * .28); };
    const hill = (y, a, col, sh) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, y + Math.sin(x / a + sh) * H * .06 + Math.sin(x / (a * .43) + sh * 2) * H * .025); g.lineTo(W, H); g.fill(); };
    if (id === "hare") { const X = W * .72, Y = H * .27; g.fillStyle = isDark() ? "#f3e9c5" : "#fff3c4"; g.globalAlpha = .35; g.beginPath(); g.arc(X, Y, H * (.17 + .012 * Math.sin(t)), 0, 7); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(X, Y, H * .11, 0, 7); g.fill(); cloud((W * .25 + t * 5) % (W * 1.5) - W * .2, H * .2, H * .09, isDark() ? "#6d7772" : "#ffffffcc"); }
    if (["kumori", "ame", "arashi"].includes(id)) for (let i = 0; i < 6; i++) cloud(((i * .27 * W + t * (3 + i)) % (W * 1.5)) - W * .2, H * (.1 + .09 * (i % 3)), H * (.13 + .03 * (i % 2)), (isDark() ? { kumori: ["#3d4240", "#494e4b"], ame: ["#333d42", "#3d484c"], arashi: ["#1b2126", "#262d32"] } : { kumori: ["#c9ccc7", "#b9bdb8"], ame: ["#69767c", "#7c898d"], arashi: ["#262d34", "#333b42"] })[id][i % 2]);
    if (id === "arashi") { const f = t % 7; if (f < 2.4) { g.strokeStyle = "#f7f0c8"; g.globalAlpha = Math.max(0, 1 - f / 2.4); g.lineWidth = 3; g.lineJoin = "miter"; g.beginPath(); [[.62, .22], [.56, .38], [.63, .4], [.55, .62]].forEach(([x, y], i) => (i ? g.lineTo(W * x, H * y) : g.moveTo(W * x, H * y))); g.stroke(); g.globalAlpha = 1; } }
    hill(H * .62, W * .2, isDark() ? "#3a4a3c" : "#8fa588", 1); if (id === "kiri") fog(.55); hill(H * .74, W * .15, isDark() ? "#2d3f29" : "#648358", 3); if (id === "kiri") fog(.7); hill(H * .87, W * .24, P.moss, 5);
    function fog(y) { for (let i = 0; i < 5; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1), col = isDark() ? "#8a9088" : "#f2f3ee"; gr.addColorStop(0, col + "cc"); gr.addColorStop(.55, col + "77"); gr.addColorStop(1, col + "00"); g.save(); g.translate(((i * .33 * W + t * (6 + i * 2)) % (W * 1.7)) - W * .3, H * (y + .02 * i)); g.scale(W * .62, H * .15); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } }
    const lean = id === "arashi" ? .55 : id === "kaze" ? .5 : .05; g.strokeStyle = P.m3; g.lineWidth = 2.4; g.lineCap = "round"; for (let i = 0; i < W / 9; i++) { const x = i * 9 + 5 * rnd(i), y = H * .97, h = H * (.05 + .06 * rnd(i + 40)), b = h * (lean + (id === "kaze" || id === "arashi" ? .25 : .06) * Math.sin(t * 2.2 + x * .03)); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + b * .3, y - h * .7, x + b, y - h); g.stroke(); }
    if (id === "ame" || id === "arashi") { const n = id === "ame" ? 90 : 170, s = id === "ame" ? .08 : .42; g.strokeStyle = "#e6eef088"; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < n; i++) { const l = H * (.04 + .03 * rnd(i)), y = ((rnd(i + 7) + t * (.9 + .5 * rnd(i + 3))) % 1.15) * H - l, x = ((rnd(i * 3) * 1.4 + (y / H) * s) % 1.4) * W - W * .1; g.moveTo(x, y); g.lineTo(x + l * s, y + l); } g.stroke(); }
    if (id === "kaze") for (let i = 0; i < 22; i++) { const x = ((rnd(i) + t * (.09 + .09 * rnd(i + 9))) % 1.2) * W - W * .1, y = H * (.15 + .7 * rnd(i + 50)) + Math.sin(t * 2 + i) * 14; g.save(); g.translate(x, y); g.rotate(t * (1 + rnd(i)) + i); g.fillStyle = [P.r1, P.r2, P.b1][i % 3]; g.beginPath(); g.ellipse(0, 0, 7, 3.6, 0, 0, 7); g.fill(); g.restore(); }
  };
  const st = stage($("c"), draw); st.size(); loop(draw);
};

/* ---------- пять чувств ---------- */
VIEWS.senses = () => { let k = 0; const draw = () => { const s = SENSES[k]; view.innerHTML = bar("Пять чувств") + `<div class="page" style="flex:none"><div class="dots">${SENSES.map((_, i) => `<i class="${i <= k ? "on" : ""}"></i>`).join("")}</div></div><div class="mid"><div class="big" lang="ja" style="font-size:clamp(58px,19vw,104px)">${s.w}</div><p><span lang="ja">${s.kana}</span> · ${s.ru}</p><p class="txt">${s.t}</p></div><div class="foot row"><button class="alt" data-say="${s.kana}">Послушать</button><button class="go" id="nx">${k < 4 ? "Заметил" : "Заметил, хватит"}</button></div>`; $("nx").onclick = () => { buzz(8); if (k < 4) { k++; draw(); } else reward("senses"); }; }; draw(); };

/* ---------- вольный сад ---------- */
VIEWS.free = () => {
  let ops = [], tool = "rake", live = null; prac("Вольный сад", "Песок твой", "Веди граблями, ставь камни. Сохранять и показывать никому не нужно.", '<div class="row chips"><button data-t="rake">Грабли</button><button data-t="stone">Камень</button><button data-t="maple">Клён</button><button data-t="lantern">Фонарь</button><button data-t="smooth">Ладонь</button></div><div class="row"><button class="alt" id="undo">Отменить</button><button class="alt" id="clr">Разровнять</button><button class="go" id="end">Хватит</button></div>');
  const base = document.createElement("canvas"), draw = () => { const { G, g, W, H } = st, P = pal(); G.sand(P); for (const o of live ? [...ops, live] : ops) if (o.t === "rake") G.furrow(o.p, P); else if (o.t === "smooth") { g.strokeStyle = P.sand; g.lineWidth = 50; g.lineCap = g.lineJoin = "round"; g.beginPath(); o.p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); } const it = G.place(ops.filter((o) => o.x != null)); for (const o of it) if (o.k === "stone") for (const k of [1.32, 1.6]) G.groove((d) => { g.beginPath(); g.ellipse(o.X, o.Y + d, o.R * k, o.R * k * .95, 0, 0, 7); g.stroke(); }, P); it.sort((a, b) => a.Y - b.Y).forEach((o) => G.item(o, P)); G.edge(P); $("undo").disabled = $("clr").disabled = !ops.length; };
  const st = stage($("c"), draw); st.resized = (w, h) => { if (w) ops.forEach((o) => o.p?.forEach((q) => { q[0] *= st.W / w; q[1] *= st.H / h; })); };
  const pick = (t) => { tool = t; document.querySelectorAll("[data-t]").forEach((b) => b.classList.toggle("on", b.dataset.t === t)); }; document.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => pick(b.dataset.t)));
  pen($("c"), { down: (q) => { if (tool === "rake" || tool === "smooth") live = { t: tool, p: [[q[0], q[1]]] }; else { ops.push({ t: "item", k: tool, x: q[0] / st.W, y: q[1] / st.H, r: .06 + .04 * Math.random(), seed: Math.floor(Math.random() * 90) }); buzz(); draw(); } }, move: (q) => { if (!live) return; const l = live.p[live.p.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 5) { live.p.push([l[0] * .35 + q[0] * .65, l[1] * .35 + q[1] * .65]); draw(); } }, up: () => { if (live && live.p.length > 1) ops.push(live); live = null; draw(); } });
  $("undo").onclick = () => { ops.pop(); draw(); }; $("clr").onclick = () => { ops = []; draw(); }; $("end").onclick = () => (ops.length ? reward("free") : back()); pick("rake"); st.size();
};

/* ---------- слова ---------- */
VIEWS.words = () => {
  const all = [...LESSONS.map((l) => [l.jp, l.kana, l.ru]), ...WEATHER.map((w) => [w.w, w.kana, w.ru]), ...SENSES.map((s) => [s.w, s.kana, s.ru]), ...SIGNS.map((s) => [s.ex, s.exk, s.exr])]; for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  const q = all.slice(0, 8); let open = false; const draw = () => { if (!q.length) return reward("words"); const [w, kana, ru] = q[0], fit = Math.min(24, Math.floor(82 / w.length)); view.innerHTML = bar(`Слова, осталось ${q.length}`) + `<div class="mid"><div class="big" lang="ja" style="font-size:clamp(34px,${fit}vw,112px)">${w}</div>${open ? `<p class="txt"><span lang="ja">${kana}</span></p><h2>${ru}</h2>` : '<p class="soft">Вспомни чтение и смысл</p>'}</div><div class="foot row">${open ? `<button class="alt" data-say="${kana}">Послушать</button><button class="alt" id="ag">Ещё раз</button><button class="go" id="ok">Знаю</button>` : '<button class="go" id="op">Показать</button>'}</div>`; if (open) { $("ag").onclick = () => { q.push(q.shift()); open = false; draw(); }; $("ok").onclick = () => { q.shift(); open = false; draw(); }; } else $("op").onclick = () => { open = true; draw(); }; }; draw();
};

/* ---------- завершение практики ---------- */
function reward(kind, note) { const it = plant(kind, note); stack = [["home"]]; show("grown", { kind, it }); }
VIEWS.grown = ({ kind, it }) => { prac("Твой сад", `В саду прибавилось: ${GROWS[kind][1]}`, "Чувство могло остаться прежним. Дальше что-нибудь простое, руками.", '<div class="row"><button class="alt" data-go="home">В сад</button><button class="go" id="do">Одно дело</button></div>'); $("do").onclick = () => { stack = [["home"]]; show("stone", "do"); }; const o = { ...it, s: 0 }, draw = () => { st.G.scene([...BASE, ...db.garden.filter((x) => x !== it), o]); st.G.edge(pal()); }, st = stage($("c"), draw); st.size(); buzz(); tween(900, (k) => { o.s = 1 - (1 - k) ** 3; draw(); }); };

/* ---------- дневник ---------- */
VIEWS.diary = () => {
  const week = db.deeds.filter((d) => Date.now() - d.t < 7 * 864e5).length, w = (n) => (n % 10 === 1 && n % 100 !== 11 ? "дело" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "дела" : "дел");
  view.innerHTML = `<div class="page"><h1>Что я сделал</h1><p class="soft">Только дела, глаголом и мелко. Мысли здесь не хранятся, чтобы их не перечитывать.${week ? ` За неделю ${week} ${w(week)}.` : ""}</p><button class="alt" data-go="anchors" style="width:100%">Опоры дня${db.anchors.length ? `: ${db.anchors.length}` : ""}</button><form class="add" id="f"><input id="in" maxlength="80" placeholder="Вынес мусор" autocomplete="off" aria-label="Сделанное дело"><button class="go">Записать</button></form><div class="log" id="log"></div></div>`;
  const log = $("log"); if (!db.deeds.length) log.innerHTML = '<p class="soft">Первое дело появится здесь.</p>'; let last = "";
  for (const d of db.deeds) { const t = new Date(d.t), day = t.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" }); if (day !== last) { last = day; const h = document.createElement("p"); h.className = "day"; h.textContent = day; log.append(h); } const r = document.createElement("div"), s = document.createElement("span"); s.textContent = t.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }); r.append(label(d, isDark() ? "#eceae0" : "#1d2418"), s); log.append(r); }
  $("f").onsubmit = (e) => { e.preventDefault(); const v = $("in").value.trim(); if (!v) return; db.deeds.unshift({ t: Date.now(), text: v }); save(); show("diary"); };
};

/* ---------- настройки и знакомство ---------- */
VIEWS.settings = () => {
  let sure = 0; const T = { auto: "как в телефоне", light: "светлая", dark: "тёмная" }; view.innerHTML = bar("Настройки") + `<div class="page"><div><button class="set" id="th"><span>Тема</span><em>${T[db.set.theme]}</em></button><button class="set" id="po"><span>Рисовать только стилусом<br><span class="soft">Палец и ладонь не оставляют следов</span></span><em>${db.set.penOnly ? "да" : "нет"}</em></button><button class="set" id="bz"><span>Вибрация</span><em>${db.set.buzz ? "да" : "нет"}</em></button><button class="set" id="nt"><span>Напоминания<br><span class="soft">Опоры и отложенные решения, без текста решения</span></span><em>${db.set.notify ? "да" : "нет"}</em></button><button class="set" id="aa"><span>Когда спрашивать про решения</span><em>${hhmm(db.set.askAt, 0)}</em></button><button class="set" id="sh"><span>Показать, как пользоваться</span><em>30 секунд</em></button><button class="set" id="cl"><span>Стереть сад, дела и уроки</span><em id="clt">стереть</em></button></div>
  <h2>О методе</h2><p class="txt">«Аругамама» построена на идеях японской терапии Мориты. Это упражнения для обычной тревоги и привычки гонять мысли по кругу, а не лечение: доказательств у метода пока мало, и врача приложение не заменит.</p><p class="txt">Если тревога неделями мешает спать, есть или работать, сходи к врачу или психотерапевту. Если приходят мысли о том, чтобы не жить, не оставайся с ними один: позвони 112 или близкому человеку прямо сейчас.</p>
  <p class="soft">Всё хранится только на этом телефоне и никуда не отправляется. Отложенное решение удаляется после ответа, остаётся только счёт. Порядок черт: KanjiVG, © Ulrich Apel и соавторы, CC BY-SA 3.0. Голос: синтез речи телефона.</p></div>`;
  $("th").onclick = () => { db.set.theme = { auto: "light", light: "dark", dark: "auto" }[db.set.theme]; save(); theme(); show("settings"); }; $("po").onclick = () => { db.set.penOnly = !db.set.penOnly; save(); show("settings"); }; $("bz").onclick = () => { db.set.buzz = !db.set.buzz; save(); buzz(20); show("settings"); }; $("nt").onclick = () => { db.set.notify = !db.set.notify; save(); if (db.set.notify) post({ type: "askNotify" }); remind(); show("settings"); }; $("aa").onclick = () => { const o = [11, 13, 16, 19]; db.set.askAt = o[(o.indexOf(db.set.askAt) + 1) % o.length]; db.later.forEach((x) => { if (x.at > Date.now()) { const d = new Date(x.at); d.setHours(db.set.askAt, 0, 0, 0); x.at = d.getTime(); } }); save(); remind(); show("settings"); }; $("sh").onclick = startDemo;
  $("cl").onclick = () => { if (!sure++) return void ($("clt").textContent = "точно?"); db = { ...blank(), seen: true, set: db.set }; save(); remind(); $("clt").textContent = "стёрто"; sure = 0; };
};
VIEWS.intro = () => { view.className = "homev"; view.innerHTML = '<div class="hero"><canvas id="c"></canvas></div><div class="home" style="gap:14px;padding-top:12px;padding-bottom:calc(18px + var(--sb))"><h1><span lang="ja">あるがまま</span>, «как есть»</h1><p>Тревожную мысль здесь не прогоняют. Её записывают, кладут камнем в сад и идут делать что-нибудь простое. Камень остаётся, сад растёт вокруг.</p><button class="go" id="a">Показать за полминуты</button><button class="alt" id="b" style="justify-content:center">Начать сразу</button></div>'; const st = stage($("c"), () => { st.G.scene(BASE); st.G.edge(pal()); }); st.size(); const s = () => { db.seen = true; save(); }; $("a").onclick = () => { s(); startDemo(); }; $("b").onclick = () => { s(); go("home"); }; };

window.addEventListener("keydown", (e) => { if (e.key === "Escape") back(); });
night.addEventListener("change", theme);
window.__insets = (t, b) => { root.style.setProperty("--st", t + "px"); root.style.setProperty("--sb", b + "px"); };
if (window.__INSETS__) window.__insets(...window.__INSETS__);
window.__open = (v) => { if (demo) stopDemo(); if (v === "decisions") { stack = [["home"]]; show("decisions"); } else { stack = []; show("home"); } };
document.addEventListener("visibilitychange", () => { if (document.hidden || demo) return; remind(); if (now.v === "home" || now.v === "decisions") show(now.v); });
theme(); show(db.seen ? "home" : "intro"); remind(); post({ type: "ready" });
}
