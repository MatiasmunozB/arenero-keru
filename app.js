const CONF = window.CONFIG || {};
const VACIO = { visitas: [], equipo: {}, avisos: {} };
// La clave queda en la dirección para que sobreviva al agregar el panel a la pantalla de inicio del iPhone.
const CLAVE = (() => {
  const m = location.hash.match(/^#clave=([\w-]+)/);
  try {
    if (m) { localStorage.setItem("clave", m[1]); return m[1]; }
    return localStorage.getItem("clave");
  } catch { return m && m[1]; }
})();
let D = window.DATOS || VACIO;

async function pedir(pide, extra = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
  try {
    const r = await fetch(CONF.API, { method: "POST", body: JSON.stringify({ clave: CLAVE, pide, ...extra }), signal: c.signal });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error);
    return j.datos;
  } finally { clearTimeout(t); }
}
const GATAS = { amelia: { nombre: "Amelia", foto: "img/amelia.jpg" }, lulu: { nombre: "Lulú", foto: "img/lulu.jpg" } };
const $ = (s, r = document) => r.querySelector(s);
const vista = $("#vista"), hoja = $("#hoja");
const DIA = 864e5;
let periodo = "semana", diasVisibles = 7, filtro = "todas";

/* ---------- Formatos ---------- */
const inicioDia = t => new Date(t).setHours(0, 0, 0, 0);
const masDias = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return +d; };
const hora = t => new Date(t).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dura = s => s == null ? "–" : s < 60 ? `${Math.round(s)} s` : `${Math.floor(Math.round(s) / 60)} min ${Math.round(s) % 60} s`;
const kilos = g => g ? (g / 1000).toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " kg" : "–";
const uno = n => n.toLocaleString("es-CL", { maximumFractionDigits: 1 });
const media = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const plural = (n, a) => `${n} ${a}${n === 1 ? "" : "s"}`;
const may = s => s[0].toUpperCase() + s.slice(1);
function hace(t) {
  const m = Math.max(0, Math.round((Date.now() - t) / 6e4));
  if (m < 1) return "recién"; if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60); return h < 24 ? `hace ${h} h` : `hace ${plural(Math.floor(h / 24), "día")}`;
}
function nombreDia(t) {
  const n = Math.round((inicioDia(Date.now()) - inicioDia(t)) / DIA);
  return n === 0 ? "Hoy" : n === 1 ? "Ayer" : may(new Date(t).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" }));
}
// Bajo 2 kg la gata no alcanzó a subirse entera: cuenta como visita, pero no para su peso.
const entera = v => v.peso >= 2000;
const de = g => D.visitas.filter(v => v.gata === g);
const entre = (vs, a, b) => vs.filter(v => v.inicio >= a && v.inicio < b);
const I = {
  atras: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.500 5-7 7 7 7"/></svg>',
  nivelar: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 0 16 0Z"/><path d="M4 7.500h16M8 4.500v0M16 4.500v0"/></svg>',
  arena: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10a7 7 0 0 1 14 0Z"/><path d="M8 14v.01M12 14v.01M16 14v.01M10 17v.01M14 17v.01M12 20v.01"/></svg>',
  uv: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.700"/><path d="M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600 18 18M18 6l-1.400 1.400M7.400 16.600 6 18"/></svg>',
};
const etiqueta = () => D.ejemplo ? '<span class="ejemplo">Datos de ejemplo</span>' : "";

/* ---------- Reloj de 24 horas alrededor de cada gata ---------- */
function reloj(g) {
  const punto = (h, r) => { const a = (h / 24) * 2 * Math.PI - Math.PI / 2; return [60 + r * Math.cos(a), 60 + r * Math.sin(a)].map(n => n.toFixed(2)); };
  const arco = (a, b, r) => `M${punto(a, r)}A${r} ${r} 0 ${b - a > 12 ? 1 : 0} 1 ${punto(b, r)}`;
  const h = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };
  const hoy = entre(de(g), inicioDia(Date.now()), Infinity), ya = h(Date.now());
  const marcas = hoy.map((v, i) => `<path class="marca" stroke="var(--${g})" style="animation-delay:${i * 60}ms" d="${arco(h(v.inicio) - .22, h(v.inicio) + .22, 47)}"/>`).join("");
  const horas = Array.from({ length: 24 }, (_, n) => { const [x, y] = punto(n, 56.5); return `<text x="${x}" y="${y}"${n % 6 ? ' class="chica"' : ""}>${n}</text>`; }).join("");
  const [ax, ay] = punto(ya, 47);
  return `<div class="reloj"><svg viewBox="0 0 120 120" role="img" aria-label="Visitas de hoy: ${hoy.map(v => hora(v.inicio)).reverse().join(", ") || "ninguna"}">
    <circle class="pista" cx="60" cy="60" r="47"/>${horas}${marcas}<circle class="ahora" cx="${ax}" cy="${ay}" r="1.800"/></svg><img src="${GATAS[g].foto}" alt=""></div>`;
}

function tarjeta(g) {
  const vs = de(g), hoy = inicioDia(Date.now()), deHoy = entre(vs, hoy, Infinity);
  const prev = entre(vs, masDias(hoy, -30), hoy), dias = new Set(prev.map(v => inicioDia(v.inicio))).size;
  const peso = vs.find(entera)?.peso;
  return `<a class="carta gata" href="#${g}" aria-label="Ver el historial de ${GATAS[g].nombre}">${reloj(g)}
    <h2>${GATAS[g].nombre}</h2><div class="cuenta num">${deHoy.length}</div>
    <p>${deHoy.length === 1 ? "visita" : "visitas"} hoy</p>
    <dl><div><dt>Última</dt><dd>${vs[0] ? hace(vs[0].inicio) : "–"}</dd></div>
    <div><dt>Duración</dt><dd>${dura(media(deHoy.map(v => v.segundos)))}</dd></div>
    <div><dt>Peso</dt><dd>${kilos(peso)}</dd></div>
    <div><dt>Promedio</dt><dd>${dias ? uno(prev.length / dias) + " al día" : "–"}</dd></div></dl></a>`;
}

/* ---------- Filas de visitas ---------- */
function fila(v, conGata = true, conDia = false) {
  const g = GATAS[v.gata], dia = nombreDia(v.inicio), cuando = (conDia && dia !== "Hoy" ? `${dia}, ` : "") + hora(v.inicio);
  if (!g) return `<button class="fila" data-quien="${v.id}"><span class="duda">?</span><span class="txt"><b>Sin identificar</b><small>${cuando}, ${dura(v.segundos)}</small></span><span class="quien">¿Quién fue?</span></button>`;
  return `<button class="fila" data-quien="${v.id}"><img src="${g.foto}" alt=""><span class="txt"><b>${conGata ? g.nombre : hora(v.inicio)}</b><small>${conGata ? cuando : kilos(v.peso)}</small></span><span class="fin"><b>${dura(v.segundos)}</b>${conGata ? kilos(v.peso) : ""}</span></button>`;
}
function porDias(vs, conGata) {
  const grupos = new Map();
  for (const v of vs) { const k = inicioDia(v.inicio); grupos.has(k) ? grupos.get(k).push(v) : grupos.set(k, [v]); }
  const todos = [...grupos];
  if (!todos.length) return '<div class="carta vacio">Aquí aparecerán las visitas.</div>';
  return todos.slice(0, diasVisibles).map(([k, x]) => `<div class="dia-tit">${nombreDia(k)}<span>${plural(x.length, "visita")}</span></div><div class="carta lista">${x.map(v => fila(v, conGata)).join("")}</div>`).join("")
    + (todos.length > diasVisibles ? '<button class="secundario" data-mas>Ver días anteriores</button>' : "");
}

/* ---------- Gráficos ---------- */
function tramos(vs) {
  const hoy = inicioDia(Date.now()), r = [];
  if (periodo === "seis" || periodo === "ano") {
    const b = new Date(hoy); b.setDate(1);
    for (let i = periodo === "ano" ? 11 : 5; i >= 0; i--) {
      const a = new Date(b.getFullYear(), b.getMonth() - i, 1), z = new Date(b.getFullYear(), b.getMonth() - i + 1, 1);
      const x = entre(vs, +a, +z), dias = new Set(x.map(v => inicioDia(v.inicio))).size;
      r.push({ eje: a.toLocaleDateString("es-CL", { month: "narrow" }).toUpperCase(), cuando: may(a.toLocaleDateString("es-CL", { month: "long", year: "numeric" })), x, n: dias ? x.length / dias : 0 });
    }
  } else {
    const n = periodo === "semana" ? 7 : 30;
    for (let i = n - 1; i >= 0; i--) {
      const a = masDias(hoy, -i), x = entre(vs, a, masDias(a, 1)), d = new Date(a);
      r.push({ eje: n === 7 ? may(d.toLocaleDateString("es-CL", { weekday: "short" }).slice(0, 2)) : (i % 7 === 0 ? String(d.getDate()) : ""), cuando: nombreDia(a), x, n: x.length });
    }
  }
  return r.map(t => ({ ...t, seg: media(t.x.map(v => v.segundos)), peso: media(t.x.filter(entera).map(v => v.peso)) }));
}
const GRAFICOS = [
  { id: "n", tit: "Visitas al día", tipo: "col", fmt: v => v == null ? "–" : uno(v), eje: v => uno(v), paso: [1, 2, 5] },
  { id: "seg", tit: "Duración promedio", tipo: "col", fmt: dura, eje: v => `${v} s`, paso: [10, 20, 30, 60, 120] },
  { id: "peso", tit: "Peso", tipo: "lin", fmt: kilos, eje: v => (v / 1000).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 2 }), paso: [50, 100, 200, 500, 1000] },
];
function dibujar(caja, G, ts, g) {
  const W = caja.clientWidth - 32, H = 150, izq = 34, abajo = 22, arriba = 8, alto = H - abajo - arriba;
  const vals = ts.map(t => t[G.id]), buenos = vals.filter(v => v != null);
  const fijo = G.id === "peso" ? null : media(G.id === "n" ? ts.slice(0, MESES[periodo] ? undefined : -1).filter(t => t.x.length).map(t => t.n) : buenos);
  const reposo = G.id === "peso" ? [G.fmt(buenos.at(-1)), "Más reciente"] : [G.fmt(fijo), "Promedio del período"];
  caja.innerHTML = `<header><div><h3>${G.tit}</h3><div class="valor num">${reposo[0]}</div></div><div class="cuando">${reposo[1]}</div></header><svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${G.tit} de ${GATAS[g].nombre}: ${reposo[0]}, ${reposo[1].toLowerCase()}"></svg>`;
  if (!buenos.length) return;
  const max = Math.max(...buenos), min = G.tipo === "lin" ? Math.min(...buenos) : 0;
  const paso = G.paso.find(p => (max - min) / p <= 3) || G.paso.at(-1);
  const lo = G.tipo === "lin" ? Math.floor(min / paso) * paso : 0, hi = Math.max(lo + paso, Math.ceil(max / paso) * paso);
  const y = v => arriba + alto * (1 - (v - lo) / (hi - lo)), ancho = (W - izq) / ts.length, x = i => izq + ancho * (i + .5);
  let s = "";
  for (let v = lo; v <= hi + .001; v += paso) s += `<line class="rej" x1="${izq}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="0" y="${y(v) + 4}">${G.eje(v)}</text>`;
  ts.forEach((t, i) => { if (t.eje) s += `<text x="${x(i)}" y="${H - 3}" text-anchor="middle">${t.eje}</text>`; });
  if (G.tipo === "col") {
    const b = Math.min(24, Math.max(4, ancho * .62));
    ts.forEach((t, i) => { const v = t[G.id]; if (!v) return; const r = Math.min(4, b / 2, y(0) - y(v)), X = x(i) - b / 2;
      s += `<path class="col" data-i="${i}" fill="var(--${g})" d="M${X} ${y(0)}V${y(v) + r}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}V${y(0)}Z"/>`; });
  } else {
    const p = ts.map((t, i) => t.peso == null ? null : [x(i), y(t.peso)]).filter(Boolean), u = p.at(-1);
    s += `<path d="M${p.map(q => q.join(" ")).join("L")}" fill="none" stroke="var(--${g})" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle class="fin-linea" cx="${u[0]}" cy="${u[1]}" r="5" fill="var(--${g})" stroke="var(--carta)" stroke-width="2"/>`;
  }
  const svg = $("svg", caja); svg.innerHTML = s + '<line class="guia" hidden/>';
  const guia = $(".guia", svg), val = $(".valor", caja), cua = $(".cuando", caja);
  guia.style.display = "none";
  const tocar = e => {
    const q = svg.getBoundingClientRect(), i = Math.max(0, Math.min(ts.length - 1, Math.floor((e.clientX - q.left - izq) / ancho)));
    val.textContent = G.fmt(ts[i][G.id]); cua.textContent = ts[i].cuando;
    if (G.tipo === "col") { caja.classList.add("toca"); svg.querySelectorAll(".col").forEach(c => c.classList.toggle("act", +c.dataset.i === i)); }
    else { guia.style.display = ""; for (const [k, v] of [["x1", x(i)], ["x2", x(i)], ["y1", arriba], ["y2", H - abajo]]) guia.setAttribute(k, v); }
  };
  const soltar = () => { caja.classList.remove("toca"); guia.style.display = "none"; [val.textContent, cua.textContent] = reposo; };
  svg.onpointerdown = svg.onpointermove = tocar; svg.onpointerleave = svg.onpointercancel = soltar;
}
function graficos(g) {
  const ts = tramos(de(g));
  horario($(".horario"), g);
  document.querySelectorAll(".graf:not(.horario)").forEach((c, i) => dibujar(c, GRAFICOS[i], ts, g));
}

/* ---------- Horario: cada visita como una marca en su hora, un renglón por día ---------- */
const PERIODOS = [["semana", "Semana"], ["mes", "Mes"], ["seis", "6 meses"], ["ano", "Año"]];
const DIAS = { semana: 7, mes: 30, seis: 182, ano: 365 }, MESES = { seis: 1, ano: 1 };
function cadaCuanto(ms) {
  if (ms == null) return "–";
  const m = Math.round(ms / 6e4 / (ms < 36e5 ? 1 : 10)) * (ms < 36e5 ? 1 : 10), h = Math.floor(m / 60);
  return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
}
function horario(caja, g) {
  const n = DIAS[periodo], hoy = inicioDia(Date.now()), desde = masDias(hoy, 1 - n);
  const vs = entre(de(g), desde, Infinity).sort((a, b) => a.inicio - b.inicio);
  const saltos = vs.slice(1).map((v, i) => v.inicio - vs[i].inicio).sort((a, b) => a - b);
  const tipico = saltos.length ? saltos[Math.floor(saltos.length / 2)] : null;
  const reposo = [cadaCuanto(tipico), "Entre una visita y otra"];
  caja.innerHTML = `<header><div><h3>Va cada</h3><div class="valor num">${reposo[0]}</div></div><div class="cuando">${reposo[1]}</div></header><svg></svg><p class="nota-graf">Cada marca es una visita. Toca un día o una hora para ver el detalle.</p>`;
  const W = caja.clientWidth - 32, izq = 34, fila = { semana: 20, mes: 6, seis: 1.2, ano: .6 }[periodo], alto = n * fila, sep = 14, barras = 44, H = alto + sep + barras + 20;
  const x = h => izq + (W - izq) * h / 24, y = i => i * fila;   // fila 0 = hoy, arriba
  const horaDe = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };
  const filaDe = t => Math.round((hoy - inicioDia(t)) / DIA);
  let s = "";
  for (const h of [0, 6, 12, 18, 24]) s += `<line class="rej" x1="${x(h)}" x2="${x(h)}" y1="0" y2="${alto}"/><text x="${x(h)}" y="${H - 3}" text-anchor="middle">${h}</text>`;
  for (let i = 0; i < n; i++) {
    const d = new Date(masDias(hoy, -i)); let t = "";
    if (periodo === "semana") t = i === 0 ? "Hoy" : may(d.toLocaleDateString("es-CL", { weekday: "short" }).slice(0, 2));
    else if (periodo === "mes" && i % 7 === 0) t = i === 0 ? "Hoy" : String(d.getDate());
    else if (MESES[periodo] && d.getDate() === 1) t = d.toLocaleDateString("es-CL", { month: "narrow" }).toUpperCase();
    if (t) s += `<text x="0" y="${y(i) + Math.max(fila, 1) / 2 + 4}">${t}</text>`;
    if (periodo === "semana") s += `<line class="rej" x1="${izq}" x2="${W}" y1="${y(i) + fila / 2}" y2="${y(i) + fila / 2}"/>`;
  }
  const alta = periodo === "semana" ? 12 : Math.max(1, fila), ancho = periodo === "semana" ? 4 : 3;
  for (const v of vs) s += `<rect class="vis" fill="var(--${g})" x="${(x(horaDe(v.inicio)) - ancho / 2).toFixed(1)}" y="${(y(filaDe(v.inicio)) + (Math.max(fila, 1) - alta) / 2).toFixed(1)}" width="${ancho}" height="${alta}" rx="${Math.min(2, alta / 2)}"/>`;
  // Debajo: cuántas visitas caen en cada hora del día durante el período
  const porHora = Array(24).fill(0); vs.forEach(v => porHora[Math.floor(horaDe(v.inicio))]++);
  const tope = Math.max(1, ...porHora), base = alto + sep + barras, col = (W - izq) / 24;
  porHora.forEach((c, h) => { if (!c) return; const a = Math.max(2, barras * c / tope), r = Math.min(3, a / 2);
    s += `<path class="col" data-i="${h}" fill="var(--${g})" d="M${x(h) + 1} ${base}V${base - a + r}q0 ${-r} ${r} ${-r}h${col - 2 - 2 * r}q${r} 0 ${r} ${r}V${base}Z"/>`; });
  s += `<line class="rej" x1="${izq}" x2="${W}" y1="${base}" y2="${base}"/><rect class="marco" hidden/>`;
  const svg = $("svg", caja); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
  svg.setAttribute("role", "img"); svg.setAttribute("aria-label", `Horario de ${GATAS[g].nombre}: va cada ${reposo[0]}`);
  svg.innerHTML = s;
  const val = $(".valor", caja), cua = $(".cuando", caja), marco = $(".marco", svg);
  const soltar = () => { caja.classList.remove("toca"); marco.style.display = "none"; [val.textContent, cua.textContent] = reposo; };
  svg.onpointerdown = svg.onpointermove = e => {
    const q = svg.getBoundingClientRect(), px = (e.clientX - q.left) * W / q.width, py = (e.clientY - q.top) * H / q.height;
    if (py <= alto + sep / 2) {   // un día: sus visitas y a qué hora
      const i = Math.max(0, Math.min(n - 1, Math.floor(py / fila))), a = masDias(hoy, -i), x2 = entre(vs, a, masDias(a, 1));
      val.textContent = x2.length ? x2.map(v => hora(v.inicio)).join(" · ") : "Sin visitas"; cua.textContent = nombreDia(a);
      caja.classList.remove("toca"); marco.style.display = "";
      const m = periodo === "semana" ? fila : Math.max(fila, 3);
      for (const [k, v] of [["x", izq], ["y", y(i) + fila / 2 - m / 2], ["width", W - izq], ["height", m]]) marco.setAttribute(k, v);
    } else {                      // una hora: cuántas veces fue a esa hora
      const h = Math.max(0, Math.min(23, Math.floor((px - izq) / col)));
      val.textContent = plural(porHora[h], "visita"); cua.textContent = `Entre las ${h} y las ${h + 1} h`;
      marco.style.display = "none"; caja.classList.add("toca"); svg.querySelectorAll(".col").forEach(c => c.classList.toggle("act", +c.dataset.i === h));
    }
  };
  svg.onpointerleave = svg.onpointercancel = soltar; soltar();
}

/* ---------- Recordatorios fijos: vaciar el depósito y agregar arena ---------- */
// Misma regla que el servidor: cada X días e Y horas desde la fecha de inicio, entregados entre 9 y 21 h.
function entrega(t) {
  const d = new Date(t), h = d.getHours();
  if (h >= 9 && h < 21) return t;
  if (h >= 21) d.setDate(d.getDate() + 1);
  return d.setHours(9, 0, 0, 0);
}
function proximo(base, cada) {   // vence X días e Y horas después de la última vez que se hizo
  return !base || cada < 6 * 36e5 ? null : entrega(base + cada);
}
function cuandoSera(t) {
  const n = Math.round((inicioDia(t) - inicioDia(Date.now())) / DIA), h = hora(t);
  return n === 0 ? `hoy a las ${h}` : n === 1 ? `mañana a las ${h}` : `el ${new Date(t).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" })} a las ${h}`;
}

/* ---------- Pantallas ---------- */
const PANTALLAS = {
  inicio() {
    const fecha = may(new Date().toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" }));
    vista.innerHTML = `<header class="cab"><div><h1>Hoy</h1><p>${fecha}</p></div>${etiqueta()}</header>${enMarcha()}
      <div class="gatas">${tarjeta("amelia")}${tarjeta("lulu")}</div>
      <div class="titulo"><h2>Últimas visitas</h2><a href="#historial">Ver todas</a></div>
      <div class="carta lista">${D.visitas.slice(0, 5).map(v => fila(v, true, true)).join("") || '<div class="vacio">Aquí aparecerán las visitas.</div>'}</div>`;
  },
  historial() {
    const op = [["todas", "Todas"], ["amelia", "Amelia"], ["lulu", "Lulú"], ["duda", "Sin identificar"]];
    const vs = D.visitas.filter(v => filtro === "todas" || (filtro === "duda" ? !v.gata : v.gata === filtro));
    vista.innerHTML = `<a class="volver" href="#inicio">${I.atras}Hoy</a><header class="cab"><h1>Historial</h1>${etiqueta()}</header>
      <div class="segmento" style="grid-auto-columns:auto">${op.map(([k, t]) => `<button data-filtro="${k}" aria-pressed="${filtro === k}">${t}</button>`).join("")}</div>${porDias(vs, true)}`;
  },
  gata(g) {
    const vs = de(g), ult = vs.find(entera);
    vista.innerHTML = `<a class="volver" href="#inicio">${I.atras}Hoy</a>
      <header class="perfil"><img src="${GATAS[g].foto}" alt=""><div><h1>${GATAS[g].nombre}</h1><p>${kilos(ult?.peso)}${vs[0] ? `, última visita ${hace(vs[0].inicio)}` : ""}</p></div></header>
      <div class="segmento">${PERIODOS.map(([k, t]) => `<button data-periodo="${k}" aria-pressed="${periodo === k}">${t}</button>`).join("")}</div>
      <section class="carta graf horario"></section>${'<section class="carta graf"></section>'.repeat(3)}
      <div class="titulo"><h2>Todas sus visitas</h2><span>${vs.length.toLocaleString("es-CL")}</span></div>${porDias(vs, false)}`;
    graficos(g);
  },
  arenero() {
    const e = D.equipo, limpia = e.estado === "limpiando", uv = e.estado === "esterilizando", viva = D.ejemplo || (e.enLinea && Date.now() - e.visto < 15 * 6e4);
    const llave = (k, t, s = "") => `<label class="fila"><span class="txt"><b>${t}</b>${s ? `<small>${s}</small>` : ""}</span><input class="sw" type="checkbox" data-equipo="${k}" ${e[k] ? "checked" : ""}></label>`;
    const ops = [...new Set([30, 60, 120, 180, 210, 300, 420, 600, e.retraso].filter(n => n != null))].sort((a, b) => a - b);
    vista.innerHTML = `<header class="cab"><h1>Arenero</h1>${etiqueta()}</header>
      <section class="carta equipo ${limpia ? "limpiando" : uv ? "uv" : ""}"><svg viewBox="0 0 120 112" aria-hidden="true"><path d="M20 88h80l6 14a5 5 0 0 1-5 6H19a5 5 0 0 1-5-6Z" fill="var(--hundido)"/><g class="giro"><circle cx="60" cy="54" r="48" fill="var(--hundido)"/><circle cx="60" cy="54" r="48" fill="none" stroke="var(--linea)" stroke-width="2"/><path d="M60 6v12M60 90v12" stroke="var(--tinta3)" stroke-width="2" stroke-linecap="round"/><circle cx="60" cy="54" r="29" fill="var(--tinta)"/><path d="M36 70a29 29 0 0 0 48 0Z" fill="var(--tinta3)"/></g></svg>
        <div><h2>${!viva ? "Sin conexión" : limpia ? "Limpiando" : uv ? "Esterilizando" : e.estado === "ocupado" ? "Gata cerca" : "Listo para usar"}</h2><p>${!viva ? (e.visto ? `Último dato ${hace(e.visto)}` : "Aún no llegan datos del arenero") : limpia ? "Toma cerca de dos minutos" : uv ? `Luz UV encendida${e.desde ? `, lleva ${lleva(e.desde)}` : ""}. Te aviso por Telegram cuando termine.` : e.limpieza ? `Última limpieza ${hace(e.limpieza)}` : ""}</p></div></section>
      <button class="principal" data-accion="limpiar">Limpiar ahora</button>
      ${D.ejemplo ? `<div class="acciones"><button data-accion="nivelar">${I.nivelar}Nivelar arena</button><button data-accion="arena">${I.arena}Cambiar arena</button><button data-accion="uv">${I.uv}Esterilizar</button></div>` : `<div class="acciones una">${uv ? `<button data-accion="detener">${I.uv}Detener esterilización</button>` : `<button data-accion="uv" ${limpia ? "disabled" : ""}>${I.uv}Esterilizar con luz UV</button>`}</div>`}
      <div class="titulo"><h2>Automático</h2></div><div class="carta lista simple">${llave("auto", "Limpieza automática", "Después de cada visita")}
        <label class="fila"><span class="txt"><b>Esperar antes de limpiar</b></span><select data-retraso>${ops.map(o => `<option value="${o}" ${o === e.retraso ? "selected" : ""}>${o < 60 ? o + " s" : o % 60 ? `${Math.floor(o / 60)} min ${o % 60} s` : o / 60 + " min"}</option>`).join("")}</select></label>
        ${D.ejemplo ? llave("limpiezaProg", "Limpieza programada") + llave("esterilProg", "Esterilización programada") : ""}</div>
      <div class="titulo"><h2>Ajustes</h2></div><div class="carta lista simple">${llave("luz", "Luz del depósito")}${D.ejemplo ? llave("noMolestar", "No molestar") + llave("bloqueo", "Bloqueo infantil") : ""}
        ${e.desodorante == null ? "" : `<div class="fila"><span class="txt"><b>Desodorizante</b></span><span class="fin">Quedan ${plural(e.desodorante, "día")}</span></div>`}</div>`;
  },
  avisos() {
    const a = D.avisos, sel = (k, n, txt, def) => `<select data-num="${k}" aria-label="${txt}">${Array.from({ length: n }, (_, i) => `<option ${i === (a[k] ?? def) ? "selected" : ""} value="${i}">${plural(i, txt)}</option>`).join("")}</select>`;
    const rec = (k, t, tarea, sufijo, def) => {
      const base = (a.mantencion || {})[tarea], cada = ((a["dias" + sufijo] ?? def) * 24 + (a["horas" + sufijo] ?? 0)) * 36e5, p = proximo(base, cada);
      const s = a[k] === false ? "Apagado" : cada < 6 * 36e5 ? "Elige al menos 6 horas" : !p ? "Aún sin fecha de inicio" : p <= Date.now() ? "Pendiente: te lo recuerdo cada 2 horas" : `Próximo: ${cuandoSera(p)}`;
      return `${f(k, t, s)}<div class="fila"><span class="txt"><b>Cada</b></span><span class="dos">${sel("dias" + sufijo, 31, "día", def)}${sel("horas" + sufijo, 24, "hora", 0)}</span></div>
        <div class="fila"><span class="txt"><b>Última vez</b><small>${base ? `${nombreDia(base)} a las ${hora(base)}` : "Sin registro"}</small></span><button class="chico" data-hecho="${tarea}">Ya lo hice</button></div>`;
    };
    const f = (k, t, s) => `<label class="fila"><span class="txt"><b>${t}</b><small>${s}</small></span><input class="sw" type="checkbox" data-aviso="${k}" ${a[k] ? "checked" : ""}></label>`;
    vista.innerHTML = `<header class="cab"><div><h1>Avisos</h1><p>Llegan a tu Telegram</p></div>${etiqueta()}</header>
      <div class="titulo" style="margin-top:0"><h2>Salud</h2></div><div class="carta lista simple">
        ${f("ausencia", "Mucho tiempo sin ir", "Cuando una gata no usa el arenero")}
        <label class="fila"><span class="txt"><b>Avisar después de</b></span><select data-horas>${[12, 18, 24, 36].map(h => `<option ${h === a.horas ? "selected" : ""} value="${h}">${h} horas</option>`).join("")}</select></label>
        ${f("frecuencia", "Va más de lo normal", "Comparado con su propio promedio")}${f("peso", "Cambio de peso", "Si sube o baja más de 5% en un mes")}</div>
      <div class="titulo"><h2>Arenero</h2></div><div class="carta lista simple">
        ${f("lleno", "Depósito lleno", "Hay que vaciarlo")}${f("falla", "Falla o caja fuera de lugar", "El arenero dejó de limpiar")}${f("conexion", "Sin conexión", "No se están registrando visitas")}${f("desodorante", "Desodorizante por acabarse", "Cuando queden 3 días")}</div>
      <div class="titulo"><h2>Recordatorios</h2></div><div class="carta lista simple">
        ${rec("vaciar", "Vaciar el depósito", "vaciado", "Vaciar", 4)}${rec("rellenar", "Agregar arena", "arena", "Arena", 7)}</div>
      <p class="nota">Llegan entre las 9:00 y las 21:00. Si uno cae de noche, llega a las 9:00 del día siguiente.</p>
      <div class="titulo"><h2>Día a día</h2></div><div class="carta lista simple">
        ${f("visita", "Cada visita", "Quién fue, cuánto estuvo y su peso")}${f("duda", "Visita sin identificar", "Para decir quién fue")}${f("limpieza", "Limpieza terminada", "Después de cada ciclo")}${f("uv", "Esterilización terminada", "Cuando se apaga la luz UV")}${f("resumen", "Resumen del día", "Todas las noches a las 21:00")}</div>`;
  },
};
function pintar(arriba) {
  const r = location.hash.slice(1) || "inicio";
  GATAS[r] ? PANTALLAS.gata(r) : (PANTALLAS[r] || PANTALLAS.inicio)();
  const sec = ["arenero", "avisos"].includes(r) ? r : "inicio";
  document.querySelectorAll(".barra a").forEach(a => a.dataset.sec === sec ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  if (arriba) scrollTo(0, 0);
}

/* ---------- Acciones ---------- */
let reloj2;
function avisar(t, ms = 2600) { const a = $("#aviso"); a.textContent = t; a.classList.add("ver"); clearTimeout(reloj2); reloj2 = setTimeout(() => a.classList.remove("ver"), ms); }
const ACCIONES = {
  limpiar: ["¿Limpiar ahora?", "Revisa que ninguna gata esté adentro.", "Limpiar", "Limpieza iniciada"],
  nivelar: ["¿Nivelar la arena?", "El arenero gira un poco para emparejarla.", "Nivelar", "Nivelando la arena"],
  arena: ["¿Cambiar la arena?", "El arenero botará toda la arena al depósito.", "Vaciar arena", "Vaciando la arena"],
  detener: ["¿Detener la esterilización?", "Apaga la luz UV y deja el arenero listo para usar.", "Detener", "Esterilización detenida"],
  uv: ["¿Esterilizar ahora?", "Enciende la luz UV dentro del tambor por unos minutos. Revisa que ninguna gata esté adentro; si una se acerca, se apaga.", "Esterilizar", "Esterilización iniciada"],
};
/** Manda una orden y espera la respuesta del arenero antes de darla por hecha. */
async function ordenar(accion, valor, ok) {
  avisar("Enviando al arenero…", 60000);
  try {
    const id = await pedir("orden", { accion, valor });
    for (let i = 0; i < 15; i++) {
      await new Promise(r => setTimeout(r, 2000));
      const o = await pedir("orden_estado", { id }).catch(() => ({}));   // una consulta fallida no significa que la orden fallara
      if (o.estado === "lista") { avisar(ok); return cargar(); }
      if (o.estado === "error" || o.estado === "vencida") throw Object.assign(new Error(), { texto: o.detalle });
    }
    throw new Error("sin respuesta");
  } catch (err) { avisar(err.texto || "El arenero no respondió. Intenta otra vez.", 4500); cargar(); }
}
function lleva(t) { const m = Math.floor((Date.now() - t) / 6e4); return m < 1 ? "menos de un minuto" : m === 1 ? "1 minuto" : `${m} minutos`; }
function enMarcha() {   // franja en Inicio mientras el arenero trabaja
  const e = D.equipo || {}, uv = e.estado === "esterilizando";
  if (!uv && e.estado !== "limpiando") return "";
  return `<a class="en-marcha ${uv ? "uv" : ""}" href="#arenero"><span class="punto"></span><b>${uv ? "Esterilizando con luz UV" : "Limpiando"}</b>${e.desde ? `<span>${lleva(e.desde)}</span>` : ""}</a>`;
}
async function marcarHecho(tarea, b) {
  b.disabled = true;
  try {
    const m = D.ejemplo ? { ...D.avisos.mantencion, [tarea]: Date.now() } : await pedir("hecho", { tarea });
    D.avisos.mantencion = m; pintar(); avisar(D.ejemplo ? "Anotado (ejemplo)" : "Anotado. Desde ahora vuelve a contar.");
  } catch { b.disabled = false; avisar("No se pudo guardar. Intenta otra vez."); }
}
function abrirAccion(k) {
  const [t, p, b, ok] = ACCIONES[k];
  hoja.innerHTML = `<h2 id="hoja-titulo">${t}</h2><p>${p}</p><button class="principal" data-si>${b}</button><button class="secundario" data-cerrar>Cancelar</button>`;
  $("[data-si]", hoja).onclick = () => {
    hoja.close();
    if (!D.ejemplo) return ordenar({ uv: "esterilizar", detener: "detener" }[k] || "limpiar", true, ok);
    avisar(`${ok} (ejemplo)`);
    if (k === "detener") { D.equipo.estado = "espera"; pintar(); }
    if (k === "uv") { D.equipo.estado = "esterilizando"; D.equipo.desde = Date.now(); pintar(); setTimeout(() => { D.equipo.estado = "espera"; if (location.hash === "#arenero") pintar(); }, 6000); }
    if (k === "limpiar") { D.equipo.estado = "limpiando"; pintar(); setTimeout(() => { Object.assign(D.equipo, { estado: "espera", limpieza: Date.now() }); if (location.hash === "#arenero") pintar(); }, 6000); }
  };
  hoja.showModal();
}
function abrirQuien(v) {
  hoja.innerHTML = `<h2 id="hoja-titulo">¿Quién fue?</h2><p>${nombreDia(v.inicio)} a las ${hora(v.inicio)}, ${dura(v.segundos)}${v.peso ? `, ${kilos(v.peso)}` : ""}</p>
    <div class="opciones">${Object.entries(GATAS).map(([k, g]) => `<button data-es="${k}"><img src="${g.foto}" alt="">${g.nombre}</button>`).join("")}</div><button class="secundario" data-cerrar>Cancelar</button>`;
  hoja.querySelectorAll("[data-es]").forEach(b => b.onclick = async () => {
    const antes = v.gata; v.gata = b.dataset.es; hoja.close(); pintar();
    try { if (!D.ejemplo) await pedir("asignar", { id: v.id, gata: v.gata }); avisar(`Visita guardada para ${GATAS[v.gata].nombre}`); }
    catch { v.gata = antes; pintar(); avisar("No se pudo guardar. Intenta otra vez."); }
  });
  hoja.showModal();
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-quien],[data-accion],[data-periodo],[data-filtro],[data-mas],[data-cerrar],[data-hecho]");
  if (e.target === hoja) return hoja.close();
  if (!b) return;
  const d = b.dataset;
  if (d.quien) abrirQuien(D.visitas.find(v => v.id == d.quien));
  else if (d.accion) abrirAccion(d.accion);
  else if (d.hecho) marcarHecho(d.hecho, b);
  else if (d.periodo) { periodo = d.periodo; document.querySelectorAll("[data-periodo]").forEach(x => x.setAttribute("aria-pressed", x === b)); graficos(location.hash.slice(1)); }
  else if (d.filtro) { filtro = d.filtro; diasVisibles = 7; pintar(); }
  else if ("mas" in d) { diasVisibles += 14; pintar(); }
  else hoja.close();
});
document.addEventListener("change", async e => {
  const d = e.target.dataset, x = e.target;
  if (d.equipo || "retraso" in d) {
    const k = d.equipo || "retraso", valor = d.equipo ? x.checked : +x.value;
    D.equipo[k] = valor;
    return D.ejemplo ? avisar("Cambio guardado (ejemplo)") : ordenar(k, valor, "Cambio guardado");
  }
  if (!d.aviso && !d.num && !("horas" in d)) return;
  const k = d.aviso || d.num || "horas", valor = d.aviso ? x.checked : +x.value, antes = D.avisos[k];
  D.avisos[k] = valor; if (d.num) pintar();
  try { if (!D.ejemplo) await pedir("aviso", { nombre: k, valor }); avisar(D.ejemplo ? "Cambio guardado (ejemplo)" : "Cambio guardado"); }
  catch { D.avisos[k] = antes; pintar(); avisar("No se pudo guardar. Intenta otra vez."); }
});
addEventListener("hashchange", () => { diasVisibles = 7; pintar(true); });
let anchoPrevio = innerWidth;
addEventListener("resize", () => { if (innerWidth !== anchoPrevio) { anchoPrevio = innerWidth; const g = location.hash.slice(1); if (GATAS[g]) graficos(g); } });
async function cargar() {
  try {
    const n = await pedir("datos"), cambio = JSON.stringify(n) !== JSON.stringify(D);
    D = n;
    try { localStorage.setItem("datos", JSON.stringify(n)); } catch {}
    if (cambio && !hoja.open) pintar();
  } catch (err) {
    if (D === VACIO) vista.innerHTML = `<div class="carta vacio">${CLAVE && err.message !== "Clave incorrecta" ? "No se pudo cargar. Revisa tu conexión." : "Abre el panel con tu enlace privado."}</div>`;
    else avisar("Sin conexión. Se muestran los últimos datos.");
  }
}
if (D !== VACIO) pintar(true);
else {
  try { const g = JSON.parse(localStorage.getItem("datos")); if (CLAVE && g) D = g; } catch {}
  if (D !== VACIO) pintar(true); else vista.innerHTML = '<div class="carta vacio">Cargando…</div>';
  cargar();
  setInterval(() => document.hidden || cargar(), 60000);
  setInterval(() => !document.hidden && ["limpiando", "esterilizando"].includes(D.equipo?.estado) && cargar(), 15000);   // más seguido mientras trabaja
  document.addEventListener("visibilitychange", () => document.hidden || cargar());
}
