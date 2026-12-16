(function () {
  "use strict";

  const C = Calculo.crear(window.ASIGNATURAS);
  const KEY = "notas-gieia-1-2026";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  // ---------- Estado ----------
  const nuevo = () => ({ v: 1, notas: {}, recGrupos: {}, metas: { erasmus: 8, propias: [] } });
  function cargar() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return nuevo();
      const e = JSON.parse(raw);
      const base = nuevo();
      return {
        v: 1,
        notas: e.notas || {},
        recGrupos: e.recGrupos || {},
        metas: { erasmus: typeof e.metas?.erasmus === "number" ? e.metas.erasmus : 8, propias: e.metas?.propias || base.metas.propias },
        semilla: e.semilla || null,
      };
    } catch (_) { return nuevo(); }
  }
  let est = cargar();
  // Notas de PoliformaT (notas-poliformat.js): se aplican una vez por versión.
  (function aplicarPoliformat() {
    const s = window.NOTAS_POLIFORMAT;
    if (!s || est.semilla === s.version) return;
    if (s.reemplazar) { est.notas = {}; est.recGrupos = {}; }
    for (const [k, v] of Object.entries(s.notas || {})) est.notas[k] = Object.assign({}, v);
    est.semilla = s.version;
    localStorage.setItem(KEY, JSON.stringify(est));
  })();
  const EN_CLAUDE = !!(window.claude && typeof window.claude.use === "function");
  let nube = null; // en Claude: documento privado de la persona (data/users/<id>/estado)
  const guardar = () => {
    try { localStorage.setItem(KEY, JSON.stringify(est)); } catch (_) {}
    if (nube) nube.guardar();
  };
  const normalizar = (e) => ({
    v: 1, notas: e.notas || {}, recGrupos: e.recGrupos || {},
    metas: { erasmus: typeof e.metas?.erasmus === "number" ? e.metas.erasmus : 8, propias: Array.isArray(e.metas?.propias) ? e.metas.propias : [] },
    semilla: e.semilla || null,
  });
  const hayDatos = (e) => Object.keys(e.notas).length > 0 || Object.keys(e.recGrupos).length > 0 || e.metas.propias.length > 0 || e.metas.erasmus !== 8;
  function estadoNube(txt, tipo) {
    const el = document.getElementById("estado-nube");
    if (!el) return;
    el.textContent = txt; el.className = "nube " + (tipo || ""); el.style.display = txt ? "" : "none";
  }
  async function conectarNube() {
    if (!EN_CLAUDE) return;
    estadoNube("Cargando tus notas…");
    const espera = setTimeout(() => estadoNube("No se pudo conectar: lo que escribas puede no guardarse", "bad"), 10000);
    try {
      const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
      if (!db || !user) { clearTimeout(espera); estadoNube("Inicia sesión en Claude para guardar tus notas", "bad"); return; }
      const id = await user.id();
      const ref = db.collection("data/users/" + id).doc("estado");
      let snap = await ref.get();
      for (let i = 0; i < 3 && !snap.exists && snap.metadata && snap.metadata.fromCache; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        snap = await ref.get();
      }
      clearTimeout(espera);
      if (!snap.exists && snap.metadata && snap.metadata.fromCache) { estadoNube("No se pudo comprobar tu cuenta: recarga la página", "bad"); return; }
      let escribiendo = false, otraVez = false, t = null;
      const escribir = async () => {
        if (escribiendo) { otraVez = true; return; }
        escribiendo = true;
        try { await ref.set({ v: 1, json: JSON.stringify(est) }); estadoNube("Guardado en tu cuenta", "ok"); }
        catch (_) { estadoNube("No se ha podido guardar", "bad"); }
        escribiendo = false;
        if (otraVez) { otraVez = false; escribir(); }
      };
      nube = { guardar: () => { estadoNube("Guardando…"); clearTimeout(t); t = setTimeout(escribir, 600); } };
      if (snap.exists) {
        try { est = normalizar(JSON.parse(snap.data().json)); } catch (_) {}
        estadoNube("Guardado en tu cuenta", "ok");
      } else if (hayDatos(est)) {
        nube.guardar();
      } else {
        estadoNube("Tus notas se guardarán en tu cuenta", "ok");
      }
      ui.faltan = null;
      render();
    } catch (_) {
      clearTimeout(espera);
      estadoNube("No se pudo conectar: lo que escribas puede no guardarse", "bad");
    }
  }
  // Diálogo propio (Claude no permite confirm())
  function confirmar(texto, si) {
    return new Promise((resolver) => {
      const m = document.createElement("div");
      m.className = "dlg-bg";
      m.innerHTML = '<div class="glass dlg" role="dialog" aria-modal="true"><p></p><div class="row" style="justify-content:flex-end;gap:10px;margin-top:18px"><button class="btn" data-r="0">Cancelar</button><button class="btn primary" data-r="1"></button></div></div>';
      m.querySelector("p").textContent = texto;
      m.querySelector('[data-r="1"]').textContent = si || "Sí";
      const fin = (v) => { m.remove(); document.removeEventListener("keydown", tecla, true); resolver(v); };
      const tecla = (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); fin(false); } };
      m.addEventListener("click", (ev) => { const b = ev.target.closest("[data-r]"); if (b) fin(b.dataset.r === "1"); else if (ev.target === m) fin(false); });
      document.addEventListener("keydown", tecla, true);
      document.body.appendChild(m);
      m.querySelector('[data-r="1"]').focus();
    });
  }
  const ui = { calc: {}, sim: {}, wiz: null };

  // ---------- Formato ----------
  const isNum = (v) => typeof v === "number" && isFinite(v);
  const fmt = (v, d = 2) => (isNum(v) ? v.toFixed(d).replace(".", ",") : "—");
  const fmtN = (v) => { // nota tal cual la escribió (máx. 2 decimales, sin ceros de sobra)
    if (!isNum(v)) return "";
    return String(Math.round(v * 100) / 100).replace(".", ",");
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const parseNota = (s) => {
    const t = String(s).trim().replace(",", ".");
    if (t === "") return "";
    if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
    return parseFloat(t);
  };
  const hoy = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const fecha = (s) => { if (!s) return null; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const fmtFecha = (s) => s ? fecha(s).toLocaleDateString("es-ES", { day: "numeric", month: "short" }).replace(".", "") : "";
  const semTxt = (a) => (a.sem === "T" ? "Anual" : "Sem. " + a.sem) + (a.optativa ? " · Optativa" : "");
  const corto = (a) => a.corto || a.nombre;

  const ESTADOS = {
    aprobada: ["ok", "Aprobada"], camino: ["ok", "En camino"], riesgo: ["warn", "Riesgo"],
    recuperar: ["bad", "A recuperar"], suspensa: ["bad", "Suspensa"], sin: ["none", "Sin datos"],
  };
  const chip = (estado) => `<span class="chip ${ESTADOS[estado][0]}">${ESTADOS[estado][1]}</span>`;
  const colorEstado = (estado) => ({ aprobada: "#4ade80", camino: "#4ade80", riesgo: "#fbbf24", recuperar: "#f87171", suspensa: "#f87171", sin: "#57534e" }[estado]);

  // "Necesitas X": 0 = ya asegurado, Infinity = imposible
  function need(v, meta) {
    if (v === 0) return `<span class="ok">ya asegurado</span>`;
    if (v === Infinity) return `<span class="bad">solo recuperando</span>`;
    return `<b class="mono">${fmt(v)}</b> en lo que queda`;
  }
  const needCorto = (v) => (v === 0 ? "asegurado" : v === Infinity ? "solo recuperando" : fmt(v));

  function ring(valor, size, meta, color, etiqueta) {
    const R = 45, CIRC = 2 * Math.PI * R;
    const off = isNum(valor) ? CIRC * (1 - Math.min(10, Math.max(0, valor)) / 10) : CIRC;
    const mark = (v, col, w) => `<line x1="50" y1="3" x2="50" y2="15" stroke="${col}" stroke-width="${w}" transform="rotate(${v * 36 + 90} 50 50)"/>`;
    const fs = size >= 120 ? 36 : size >= 90 ? 24 : 19;
    return `<div class="ring" style="width:${size}px;height:${size}px">
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="${R}" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="6"/>
        <circle class="arc" cx="50" cy="50" r="${R}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${CIRC.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"/>
        ${mark(5, "rgba(255,255,255,0.35)", 2)}
        ${isNum(meta) ? mark(meta, "#a78b71", 3) : ""}
      </svg>
      <div class="val"><span class="mono" style="font-size:${fs}px">${isNum(valor) ? fmt(valor, 1) : "–"}</span>${etiqueta ? `<span class="label" style="font-size:10px;margin-top:2px">${etiqueta}</span>` : ""}</div>
    </div>`;
  }

  // Barra segmentada: un tramo por acto, ancho = su peso; hecho = blanco según nota, pendiente = gris
  function segBar(asig, alto = 6) {
    const segs = [];
    for (const g of asig.grupos) {
      const rg = C.recGrupo(est, asig, g);
      for (const a of g.actos) {
        const v = rg !== null ? C.valorGrupo(est, asig, g, 0) : C.valorActo(est, asig, a);
        const w = C.pesoActo(asig, g, a) * 100;
        const op = v === null ? 0.1 : 0.35 + 0.65 * (v / 10);
        const last = segs[segs.length - 1];
        if (v === null && last && last.pend) last.w += w;
        else segs.push({ w, op, pend: v === null });
      }
    }
    return `<div class="seg" style="height:${alto}px">${segs.map((s) => `<i style="width:${s.w}%;background:rgba(255,255,255,${s.op.toFixed(2)})"></i>`).join("")}</div>`;
  }

  // ---------- Vistas ----------
  function vistaPanel() {
    const c = C.curso(est);
    const meta = est.metas.erasmus;
    const hayNotas = c.mediaEvaluada !== null;
    const enRiesgo = c.res.filter((r) => ["riesgo", "recuperar", "suspensa"].includes(r.estado));
    const okTodo = c.res.every((r) => ["aprobada", "camino", "sin"].includes(r.estado));

    let erasmusTxt;
    if (!hayNotas) erasmusTxt = `Necesitas <span class="mono gold">${fmt(c.paraErasmus)}</span> de media en todo el curso`;
    else if (c.paraErasmus === 0) erasmusTxt = `Ya tienes asegurada una media de ${fmt(meta, 1)}`;
    else if (c.paraErasmus === Infinity) erasmusTxt = `Con lo que queda no llegas a ${fmt(meta, 1)} sin subir nota en recuperaciones`;
    else erasmusTxt = `Necesitas <span class="mono gold">${fmt(c.paraErasmus)}</span> de media en lo que queda`;

    const cta = hayNotas ? "" : `
      <section class="glass empty-cta glow">
        <div><h2>Empieza por tus notas</h2><div class="muted" style="margin-top:4px">El asistente te pregunta una a una las notas de los exámenes y entregas que ya han pasado. Las que no tengas, las saltas.</div></div>
        <button class="btn primary" data-act="wiz">Introducir mis notas</button>
      </section>`;

    const tarjetas = c.res.map((r) => {
      const a = r.asig;
      const pct = Math.round(r.ev.peso * 100);
      return `<article class="glass subj ${r.estado === "sin" ? "empty" : ""}" data-go="#asignatura-${a.id}">
        ${chip(r.estado)}
        <div class="label">${a.ects} ECTS · ${semTxt(a)}</div>
        <h3 style="margin-top:4px">${a.nombre}</h3>
        <div class="subj-body">
          ${ring(r.proyectada, 80, meta, colorEstado(r.estado))}
          <div class="info">
            <div class="muted p13" style="margin-bottom:6px">Ya tienes <span class="mono" style="color:var(--t1)">${fmt(r.asegurada)}</span> de 10 ptos <span class="dim">· ${pct} % evaluado</span></div>
            ${segBar(a)}
            <div class="needs">
              <div>Para aprobar: ${need(r.para5)}</div>
              <div class="g gold">Para el ${fmt(meta, 1)}: ${need(r.paraMeta)}</div>
            </div>
          </div>
        </div>
      </article>`;
    }).join("");

    // Próximos actos con fecha
    const h = hoy();
    const prox = [];
    for (const r of c.res) for (const p of r.pend) {
      if (p.acto.fecha && fecha(p.acto.fecha) >= h) prox.push({ ...p, r, f: fecha(p.acto.fecha) });
    }
    prox.sort((x, y) => x.f - y.f);
    const proxHtml = prox.slice(0, 7).map((p) => {
      const peso = p.acto.max ? `vale ${fmtN(p.acto.max)} puntos` : `vale ${fmt(C.pesoActo(p.asig, p.grupo, p.acto) * 100, 1)} % de la nota`;
      return `<div class="li" data-go="#asignatura-${p.asig.id}" style="cursor:pointer">
        <div class="date"><div class="d mono">${p.f.getDate()}</div><div class="m">${p.f.toLocaleDateString("es-ES", { month: "short" }).replace(".", "")}</div></div>
        <div class="t"><div><b style="font-weight:600">${corto(p.asig)}</b> · ${esc(p.acto.nombre)}</div><div class="s">${peso}</div></div>
        <div class="small muted" style="text-align:right">Para aprobar la asignatura<br>${need(p.r.para5)}</div>
      </div>`;
    }).join("") || `<div class="li muted">No hay más fechas apuntadas en el calendario.</div>`;

    const propias = est.metas.propias.slice(0, 4).map((m) => {
      const v = valorMeta(m, c);
      return `<div class="kv p13"><span>${esc(m.nombre)}</span><span class="mono">${needCorto(v)}</span></div>`;
    }).join("");

    return `
      <section class="grid4">
        <div class="glass card">
          <div class="label" style="margin-bottom:8px">Media de lo evaluado</div>
          <div class="mono big">${fmt(c.mediaEvaluada)}</div>
          <div class="muted p13" style="margin-top:14px"><span style="color:var(--t1);font-weight:500">Proyección: <span class="mono">${fmt(c.proyeccion)}</span></span> · ${fmt(c.ectsEvaluados, 1)} de ${c.ECTS_TOTAL} ECTS evaluados</div>
        </div>
        <div class="glass card">
          <div class="label" style="margin-bottom:8px">Créditos asegurados</div>
          <div class="mono" style="font-size:38px;font-weight:700">${c.ectsAprobados}<span class="dim" style="font-size:24px">/${c.ECTS_TOTAL}</span></div>
          <div class="bar" style="margin-top:auto"><i style="width:${(c.ectsAprobados / c.ECTS_TOTAL) * 100}%"></i></div>
        </div>
        <div class="glass card glow" data-go="#metas" style="cursor:pointer">
          <div class="row" style="justify-content:space-between"><div class="label gold">Meta Erasmus ${fmt(meta, 1)}</div>
            <svg class="ico gold" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg></div>
          <div style="font-size:19px;font-weight:500;line-height:1.3;margin:10px 0 16px">${erasmusTxt}</div>
          <div class="bar" style="margin-top:auto"><i style="width:${(isNum(c.proyeccion) ? c.proyeccion : 0) * 10}%;background:rgba(167,139,113,0.6)"></i><span class="mark" style="left:${meta * 10}%"></span></div>
          <div class="small dim" style="margin-top:8px">Barra: tu proyección · marca: la meta</div>
        </div>
        <div class="glass card">
          <div class="row" style="justify-content:space-between"><div class="label">Aprobar todo</div>${hayNotas ? `<span class="chip ${okTodo ? "ok" : "warn"}">${okTodo ? "En camino" : "Atención"}</span>` : ""}</div>
          <div style="font-size:19px;font-weight:500;margin-top:10px;color:#d6d3d1">${!hayNotas ? "Aún sin notas" : enRiesgo.length ? `<span class="warn">${enRiesgo.length} ${enRiesgo.length === 1 ? "asignatura" : "asignaturas"}</span> en riesgo` : "Ninguna asignatura en riesgo"}</div>
          <div class="small muted" style="margin-top:8px">${enRiesgo.map((r) => corto(r.asig)).join(" · ")}</div>
        </div>
      </section>
      ${cta}
      <section class="glass" style="padding-bottom:8px">
        <div class="row" style="justify-content:space-between;padding:20px 24px 12px;flex-wrap:wrap;gap:8px">
          <div><h2>Puntos que ya tienes</h2><div class="small muted" style="margin-top:4px">De 10 en cada asignatura. Lo verde ya es tuyo, saques lo que saques en lo que queda.</div></div>
          ${leyendaPuntos({ tiene: c.aseguradaCurso, enJuego: c.res.reduce((s, r) => s + r.asig.ects * C.puntos(est, r.asig).enJuego, 0) / c.ECTS_TOTAL, perdidos: c.res.reduce((s, r) => s + r.asig.ects * C.puntos(est, r.asig).perdidos, 0) / c.ECTS_TOTAL }).replace('<div class="leg">', '<div class="leg"><span class="dim">Curso (por ECTS):</span>')}
        </div>
        ${c.res.map((r) => {
          const P = C.puntos(est, r.asig);
          return `<div class="pts-row" data-go="#asignatura-${r.asig.id}">
            <div><b style="font-weight:600">${r.asig.nombre}</b><div class="small dim">${r.asig.ects} ECTS · ${semTxt(r.asig)}</div></div>
            ${barraPuntos(P)}
            <div class="p13 muted" style="text-align:right">Ya tienes <b class="mono" style="color:#4ade80">${fmt(P.tiene)}</b> · en juego <span class="mono" style="color:var(--t1)">${fmt(P.enJuego)}</span>${P.perdidos > 0.005 ? ` · perdidos <span class="mono" style="color:#f87171">${fmt(P.perdidos)}</span>` : ""}</div>
          </div>`;
        }).join("")}
      </section>
      <section>
        <div class="row" style="justify-content:space-between;margin-bottom:20px"><h2>Asignaturas</h2><span class="small dim">El anillo es la nota proyectada: lo que te quede, al nivel que llevas</span></div>
        <div class="grid3">${tarjetas}</div>
      </section>
      <section class="two">
        <div class="glass">
          <div style="padding:20px 24px 8px"><h2>Próximos actos</h2></div>
          <div class="list">${proxHtml}</div>
        </div>
        <div class="glass card">
          <div class="row" style="justify-content:space-between"><h2>Tus metas</h2><a class="btn sm" href="#metas">Ver todas</a></div>
          <div class="kv p13" style="margin-top:14px"><span class="gold">Erasmus (media ${fmt(meta, 1)})</span><span class="mono gold">${needCorto(c.paraErasmus)}</span></div>
          ${propias || `<div class="small muted" style="margin-top:10px">Añade metas propias en la pestaña Metas: una media del curso o una nota en una asignatura.</div>`}
          <div class="small dim" style="margin-top:14px">Cifra = media que necesitas en todo lo que queda.</div>
        </div>
      </section>
      <footer class="note">Fórmulas: guías docentes UPV 2026 · ${EN_CLAUDE ? "Tus notas se guardan en tu cuenta de Claude y solo tú puedes verlas." : "Datos guardados solo en este navegador. Usa Exportar para tener una copia."}</footer>`;
  }

  function vistaAsignaturas() {
    const c = C.curso(est);
    const meta = est.metas.erasmus;
    const filas = c.res.map((r) => `<tr class="cl" data-go="#asignatura-${r.asig.id}">
      <td><b style="font-weight:600">${r.asig.nombre}</b></td>
      <td class="muted">${r.asig.ects}</td>
      <td class="muted">${semTxt(r.asig)}</td>
      <td class="num mono">${Math.round(r.ev.peso * 100)} %</td>
      <td class="num mono">${fmt(r.asegurada)}</td>
      <td class="num mono">${fmt(r.proyectada)}</td>
      <td class="num mono">${needCorto(r.para5)}</td>
      <td class="num mono gold">${needCorto(r.paraMeta)}</td>
      <td>${chip(r.estado)}</td>
    </tr>`).join("");
    return `<div><h1>Asignaturas</h1><div class="muted" style="margin-top:6px">${c.ECTS_TOTAL} ECTS · pulsa una fila para ver sus actos y la calculadora</div></div>
      <section class="glass" style="overflow:hidden">
        <table class="t">
          <thead><tr><th>Asignatura</th><th>ECTS</th><th>Semestre</th><th class="num">Evaluado</th><th class="num">Asegurada</th><th class="num">Proyectada</th><th class="num">Para el 5</th><th class="num">Para el ${fmt(meta, 1)}</th><th>Estado</th></tr></thead>
          <tbody>${filas}</tbody>
        </table>
      </section>
      <footer class="note">"Para el 5" y "Para el ${fmt(meta, 1)}" = nota media que necesitas en todos los actos que te quedan de esa asignatura.</footer>`;
  }

  const REGLAS = {
    mejorOMedia: "Si la recuperación es mejor, cuenta ella; si es peor, la media de ambas.",
    sustituye: "La recuperación sustituye a la nota original, aunque sea peor.",
    noEspecifica: "La guía no dice qué pasa si la recuperación es peor: se usa la nota de la recuperación.",
  };

  // ---------- Puntos ya conseguidos ----------
  function ptsCelda(pg, x) {
    if (pg.porBloque) return `<div class="pt cero">bloque</div>`;
    const v = pg.actos[x.id];
    if (v === undefined) return `<div class="pt cero">—</div>`;
    if (v === 0) return `<div class="pt cero" title="No cuenta: solo entran las mejores">0</div>`;
    return `<div class="pt mono">+${fmt(v)}</div>`;
  }
  const barraPuntos = (P, alto = 8) => `<div class="stack" style="height:${alto}px"><i class="s-ok" style="width:${P.tiene * 10}%"></i><i class="s-bad" style="width:${P.perdidos * 10}%;margin-left:auto"></i></div>`;
  const leyendaPuntos = (P) => `<div class="leg">
      <span><b style="background:#4ade80"></b>Ya tienes <span class="mono" style="color:var(--t1)">${fmt(P.tiene)}</span></span>
      <span><b style="background:rgba(255,255,255,0.15)"></b>En juego <span class="mono" style="color:var(--t1)">${fmt(P.enJuego)}</span></span>
      <span><b style="background:rgba(248,113,113,0.75)"></b>Perdidos <span class="mono" style="color:var(--t1)">${fmt(P.perdidos)}</span></span>
    </div>`;

  function vistaDetalle(id) {
    const a = C.porId[id];
    if (!a) return `<div class="muted">Asignatura no encontrada. <a class="gold" href="#panel">Volver al panel</a></div>`;
    const meta = est.metas.erasmus;
    const r = C.resumen(est, a, meta);
    const pct = Math.round(r.ev.peso * 100);
    const puntos = a.grupos.some((g) => g.actos.some((x) => x.max));

    const P = C.puntos(est, a);
    const grupos = a.grupos.map((g, gi) => {
      const pg = P.grupos[gi];
      const rg = C.recGrupo(est, a, g);
      const hechos = g.actos.map((x) => ({ x, v: C.valorActo(est, a, x) })).filter((o) => o.v !== null);
      let descartados = new Set();
      if (g.mejores && hechos.length > g.mejores) {
        hechos.slice().sort((p, q) => p.v - q.v).slice(0, hechos.length - g.mejores).forEach((o) => descartados.add(o.x.id));
      }
      const filas = g.actos.map((x) => {
        const k = C.clave(a, x);
        const e = est.notas[k] || {};
        const max = C.maxActo(x);
        const peso = puntos ? `${fmtN(x.max || (g.peso * 10))} ptos` : `${fmt(C.pesoActo(a, g, x) * 100, 1)} %`;
        return `<div class="act ${descartados.has(x.id) ? "drop" : ""}">
          <div><div class="n">${esc(x.nombre)}</div>${x.fechaRec ? `<div class="p">Recuperación: ${fmtFecha(x.fechaRec)}</div>` : ""}</div>
          <div class="p" style="text-align:right">${peso}</div>
          <div class="dt">${x.fecha ? fmtFecha(x.fecha) : "<span class='dim'>sin fecha</span>"}</div>
          <div class="cell"><input class="g" data-k="${k}" data-f="n" data-max="${max}" value="${fmtN(e.n)}" placeholder="—" inputmode="decimal" aria-label="Nota de ${esc(x.nombre)}">${max !== 10 ? `<small>sobre ${fmtN(max)}</small>` : ""}</div>
          <div class="cell">${x.rec ? `<input class="g r" data-k="${k}" data-f="r" data-max="${max}" value="${fmtN(e.r)}" placeholder="rec." inputmode="decimal" aria-label="Recuperación de ${esc(x.nombre)}">` : ""}</div>
          ${ptsCelda(pg, x)}
        </div>`;
      }).join("");
      const regla = g.mejores ? `cuentan las ${g.mejores} mejores de ${g.actos.length}` : "";
      return `<section class="glass grp">
        <div class="grp-h"><div class="gt">${g.nombre} <span>· ${fmt(g.peso * 100, 0)} %${regla ? " · " + regla : ""}</span></div>
          <div class="small muted" style="text-align:right">Llevas <b class="mono" style="color:#4ade80">${fmt(pg.tiene)}</b> de ${fmtN(pg.max)} ptos${hechos.length || rg !== null ? ` · media <b class="mono" style="color:var(--t1)">${fmt(rg !== null ? C.valorGrupo(est, a, g, 0) : grupoMediaHechos(a, g))}</b>` : ""}</div></div>
        <div class="act act-h"><div>Acto</div><div style="text-align:right">Peso</div><div style="text-align:right">Fecha</div><div style="text-align:center">Nota</div><div style="text-align:center">Recuperación</div><div style="text-align:right">Puntos</div></div>
        ${filas}
        ${g.supuesto ? `<div class="small dim" style="padding:8px 20px 12px">${g.supuesto}</div>` : ""}
        ${g.recGrupo ? `<div class="grp-rec"><span class="muted">Recuperación de todo el bloque «${g.nombre}» (una sola prueba)</span>
          <input class="g r" data-g="${C.claveGrupo(a, g)}" data-max="10" value="${fmtN(rg)}" placeholder="rec." inputmode="decimal" aria-label="Recuperación de ${esc(g.nombre)}"></div>` : ""}
      </section>`;
    }).join("");

    // Calculadora
    const sel = ui.calc[id] || { tipo: "5", valor: 9 };
    const metaCalc = sel.tipo === "5" ? 5 : sel.tipo === "eras" ? meta : sel.valor;
    const n = C.necesita(est, a, metaCalc);
    let calcTxt;
    if (n === 0) calcTxt = `Ya tienes asegurado el <span class="mono">${fmt(metaCalc, 1)}</span>`;
    else if (n === Infinity) calcTxt = r.completa ? `Ya no quedan actos: tu nota es <span class="mono">${fmt(r.asegurada)}</span>` : `Aunque saques 10 en todo lo que queda, llegas a <span class="mono">${fmt(r.maxima)}</span>. Solo subiría yendo a recuperación`;
    else calcTxt = `Necesitas <span class="mono">${fmt(n)}</span> de media en lo que queda`;

    // Simulador
    const pend = r.pend;
    let simHtml = `<div class="small muted">No te quedan actos pendientes en esta asignatura.</div>`;
    if (pend.length) {
      const s = ui.sim[id] && pend.find((p) => p.acto.id === ui.sim[id].acto) ? ui.sim[id] : { acto: pend[0].acto.id, v: Math.round(C.maxActo(pend[0].acto) * 0.5 * 10) / 10 };
      ui.sim[id] = s;
      const p = pend.find((q) => q.acto.id === s.acto);
      const max = C.maxActo(p.acto);
      const res = simular(a, p.acto, s.v);
      simHtml = `<select class="s" data-sim-sel="${id}">${pend.map((q) => `<option value="${q.acto.id}" ${q.acto.id === s.acto ? "selected" : ""}>${esc(q.acto.nombre)}</option>`).join("")}</select>
        <div class="kv p13" style="margin-top:12px"><span class="muted">Nota en ${esc(p.acto.id)}</span><b class="mono"><span data-sim-out="v">${fmtN(s.v)}</span>${max !== 10 ? " / " + fmtN(max) : ""}</b></div>
        <input type="range" min="0" max="${max}" step="${max <= 3 ? 0.05 : 0.1}" value="${s.v}" data-sim-range="${id}">
        <div class="kv small dim"><span>0</span><span>${fmtN(max)}</span></div>
        <div class="kv p13" style="margin-top:10px"><span class="muted">Nota final si el resto lo sacas a tu nivel (<span data-sim-out="nivel">${fmt(res.nivel)}</span>)</span><b class="mono" data-sim-out="final">${fmt(res.final)}</b></div>
        <div class="kv p13"><span class="muted">Para aprobar necesitarías en el resto</span><b class="mono" data-sim-out="para5">${needCorto(res.para5)}</b></div>`;
    }

    return `
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="crumbs p13"><a href="#panel">Panel</a><span class="dim">›</span><a href="#asignaturas">Asignaturas</a><span class="dim">›</span><span style="color:var(--t1)">${a.nombre}</span></div>
        <div class="row" style="justify-content:space-between;align-items:flex-end">
          <div><div class="row" style="margin-bottom:8px"><h1>${a.nombre}</h1>${chip(r.estado)}</div>
            <div class="label">${a.ects} ECTS · ${semTxt(a)}${a.profes ? " · " + a.profes : ""} · Código ${a.codigo}</div></div>
          <a class="btn" target="_blank" rel="noopener" href="https://www.upv.es/pls/soalu/sic_asi.ficha_asig?p_asi=${a.codigo}&p_caca=2026">Guía docente ↗</a>
        </div>
      </div>
      ${a.aviso ? `<div class="warnbox">${a.aviso}</div>` : ""}
      <section class="glass dhead">
        ${ring(r.proyectada, 128, meta, colorEstado(r.estado), "Proyectada")}
        <div class="mid">
          <div class="kv" style="margin:0 0 12px">
            <div><div class="label" style="margin-bottom:4px">Ya tienes</div><div style="font-size:20px"><b class="mono">${fmt(r.asegurada)}</b> / 10 ptos</div></div>
            <div><div class="label" style="margin-bottom:4px">Máximo posible</div><div style="font-size:20px" class="mono">${fmt(r.maxima)}</div></div>
            <div style="text-align:right"><div class="label" style="margin-bottom:4px">% evaluado</div><div style="font-size:20px" class="mono">${pct} %</div></div>
          </div>
          ${segBar(a, 8)}
        </div>
        <div class="form"><div class="label">Fórmula oficial <span class="dim" style="text-transform:none;letter-spacing:0">· Guía docente UPV 2026</span></div><pre class="f mono">${a.formula}</pre></div>
      </section>
      <div class="cols">
        <div style="display:flex;flex-direction:column;gap:20px">${grupos}
          <div class="small dim">Escribe la nota y pulsa Intro o cambia de casilla. Deja la casilla vacía si aún no la tienes. ${puntos ? "En esta asignatura las notas van en puntos." : ""}</div>
        </div>
        <aside class="side">
          <div class="glass card">
            <div class="label" style="margin-bottom:8px">Puntos que ya tienes</div>
            <div style="font-size:22px;font-weight:500">Ya tienes <b class="mono" style="color:#4ade80">${fmt(P.tiene)}</b> de 10</div>
            <div class="small muted" style="margin:4px 0 12px">Seguros, saques lo que saques en lo que queda</div>
            ${barraPuntos(P)}
            <div style="margin-top:10px">${leyendaPuntos(P)}</div>
            <div class="hr"></div>
            ${P.grupos.map((o) => `<div class="kv p13"><span class="muted">${esc(o.grupo.nombre)}</span><span class="mono">${fmt(o.tiene)} <span class="dim">/ ${fmtN(o.max)}</span></span></div>`).join("")}
          </div>
          <div class="glass card glow">
            <div class="row"><svg class="ico gold" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2"/></svg><b>Calculadora</b></div>
            <div class="pills" style="margin-top:14px">
              <button data-calc="5" class="${sel.tipo === "5" ? "on" : ""}">5 Aprobar</button>
              <button data-calc="eras" class="${sel.tipo === "eras" ? "on" : ""}">${fmt(meta, 1)} Erasmus</button>
              <button data-calc="custom" class="${sel.tipo === "custom" ? "on" : ""}">${sel.tipo === "custom" ? `<input data-calc-val value="${fmtN(sel.valor)}" inputmode="decimal" aria-label="Nota objetivo">` : "Otra"}</button>
            </div>
            <div class="calc-res">${calcTxt}</div>
            <div class="small dim">Media de lo evaluado hasta ahora: <span class="mono">${fmt(r.ev.media)}</span></div>
            <div class="hr"></div>
            <div class="label" style="margin-bottom:10px">Simulador</div>
            ${simHtml}
          </div>
          <div class="glass card">
            <div class="row" style="margin-bottom:8px"><svg class="ico muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg><b>Recuperaciones</b></div>
            <div class="p13 muted">${a.notaRec}</div>
            <div class="small dim" style="margin-top:8px">Cálculo: ${REGLAS[a.regla]}</div>
          </div>
        </aside>
      </div>`;
  }

  function grupoMediaHechos(a, g) {
    const hechos = g.actos.map((x) => ({ x, v: C.valorActo(est, a, x) })).filter((o) => o.v !== null);
    if (!hechos.length) return null;
    if (g.mejores) {
      const top = hechos.map((o) => o.v).sort((p, q) => q - p).slice(0, g.mejores);
      return top.reduce((s, v) => s + v, 0) / top.length;
    }
    const sw = hechos.reduce((s, o) => s + (o.x.w || 1), 0);
    return hechos.reduce((s, o) => s + o.v * (o.x.w || 1), 0) / sw;
  }

  // Copia del estado con una nota de prueba en un acto
  function conNota(asig, acto, valorEscala) {
    const e2 = JSON.parse(JSON.stringify(est));
    const k = C.clave(asig, acto);
    e2.notas[k] = Object.assign({}, e2.notas[k], { n: valorEscala });
    return e2;
  }
  function simular(asig, acto, v) {
    const e2 = conNota(asig, acto, v);
    const ev = C.evaluado(e2, asig);
    const nivel = ev.media;
    return { nivel, final: C.finalCon(e2, asig, nivel), para5: C.necesita(e2, asig, 5) };
  }

  function valorMeta(m, c) {
    if (m.tipo === "media") return c.paraMedia(m.valor);
    const a = C.porId[m.asig];
    return a ? C.necesita(est, a, m.valor) : null;
  }

  function vistaMetas() {
    const c = C.curso(est);
    const meta = est.metas.erasmus;
    const info = window.ERASMUS_INFO;
    const aprobar = c.res.map((r) => `<div class="kv p13"><span>${corto(r.asig)}</span><span class="row" style="gap:10px"><span class="mono">${needCorto(r.para5)}</span>${chip(r.estado)}</span></div>`).join("");

    const propias = est.metas.propias.map((m, i) => {
      const v = valorMeta(m, c);
      const que = m.tipo === "media" ? `Media del curso ≥ ${fmt(m.valor, 1)}` : `${C.porId[m.asig] ? C.porId[m.asig].nombre : "?"} ≥ ${fmt(m.valor, 1)}`;
      const res = v === 0 ? `<span class="ok">Ya la tienes asegurada</span>` : v === Infinity ? `<span class="bad">Con lo que queda no llegas: solo subiendo nota en una recuperación</span>` : `Necesitas <span class="mono gold">${fmt(v)}</span> de media en lo que queda${m.tipo === "asignatura" ? " de la asignatura" : ""}`;
      return `<div class="glass meta">
        <div class="h"><div><div class="label">${que}</div><h3 style="margin-top:4px">${esc(m.nombre)}</h3></div>
          <button class="btn sm text" data-del="${i}" title="Borrar meta">Borrar</button></div>
        <div class="res">${res}</div>
      </div>`;
    }).join("");

    const erasRes = c.paraErasmus === 0 ? `<span class="ok">Ya tienes asegurada esa media</span>`
      : c.paraErasmus === Infinity ? `<span class="bad">Con lo que queda no llegas: solo subiendo nota en recuperaciones</span>`
      : `Necesitas <span class="mono gold">${fmt(c.paraErasmus)}</span> de media en todo lo que queda`;

    return `<div><h1>Metas</h1><div class="muted" style="margin-top:6px">Cada cifra es la nota media que necesitas sacar en todo lo que te queda.</div></div>
      <section class="grid3" style="grid-template-columns:1.3fr 1fr">
        <div class="glass meta glow">
          <div class="h"><div><div class="label gold">Erasmus · media del curso</div><h3 style="margin-top:4px">Meta Erasmus</h3></div>
            <label class="row small muted">Media objetivo <input class="g" style="width:80px" data-meta-eras value="${fmtN(meta)}" inputmode="decimal"></label></div>
          <div class="res">${erasRes}</div>
          <div class="small muted">Media de lo evaluado <span class="mono">${fmt(c.mediaEvaluada)}</span> · proyección <span class="mono">${fmt(c.proyeccion)}</span> · media ponderada por ECTS de las ${c.res.length} asignaturas (${c.ECTS_TOTAL} ECTS)</div>
          <div class="hr" style="margin:8px 0"></div>
          <div class="label">Qué dicen las bases</div>
          <ul class="src">${info.puntos.map((p) => `<li>${p}</li>`).join("")}</ul>
          <div class="small dim">Fuente: <a class="gold" target="_blank" rel="noopener" href="${info.url}">${info.fuente} ↗</a>. Dato no verificado: si la UPV cuenta las suspensas en la media del expediente; aquí cuentan todas las asignaturas.</div>
        </div>
        <div class="glass meta">
          <div class="label">Aprobar todo</div><h3>Nota que necesitas para el 5</h3>
          <div style="margin-top:6px">${aprobar}</div>
        </div>
      </section>
      <section>
        <div class="row" style="justify-content:space-between;margin-bottom:16px"><h2>Metas propias</h2></div>
        <div class="grid3">${propias || `<div class="muted">Todavía no tienes metas propias.</div>`}</div>
      </section>
      <section class="glass addform">
        <label>Nombre<input id="m-nombre" placeholder="Ej.: Matrícula en Mates" maxlength="60"></label>
        <label>Tipo<select id="m-tipo"><option value="media">Media del curso</option><option value="asignatura">Nota en una asignatura</option></select></label>
        <label id="m-asig-l" style="display:none">Asignatura<select id="m-asig">${C.asignaturas.map((a) => `<option value="${a.id}">${a.nombre}</option>`).join("")}</select></label>
        <label>Nota objetivo<input id="m-valor" placeholder="7,5" inputmode="decimal" style="min-width:90px;width:90px"></label>
        <button class="btn primary" id="m-add">Añadir meta</button>
      </section>
      <section class="glass addform" style="justify-content:space-between;align-items:center">
        <div><b>Tus datos</b><div class="small muted">${EN_CLAUDE ? "Se guardan en tu cuenta de Claude, en un espacio privado: nadie más puede verlas, ni quien comparte la página. Exportar copia la pone en el portapapeles." : "Se guardan solo en este navegador. Si borras los datos del navegador, se pierden: exporta una copia de vez en cuando."}</div></div>
        <div class="row"><button class="btn" data-act="export">Exportar copia</button><button class="btn" data-act="import">Importar copia</button><button class="btn text bad" data-act="reset">Borrar todo</button></div>
      </section>`;
  }

  // ---------- Notas que faltan ----------
  // La lista se fija al entrar en la pestaña: lo que escribes se queda a la vista (con ✓) hasta que sales.
  function vistaFaltan() {
    if (!ui.faltan) {
      const ya = construirCola(false);
      const clavesYa = new Set(ya.map((o) => o.a + "." + o.x));
      const luego = construirCola(true).filter((o) => !clavesYa.has(o.a + "." + o.x));
      // Notas ya puestas al entrar (se quedan a la vista aunque las borres, hasta salir)
      const puestas = [];
      for (const a of C.asignaturas) for (const g of a.grupos) {
        for (const x of g.actos) {
          const e = est.notas[C.clave(a, x)];
          if (e && (isNum(e.n) || isNum(e.r))) puestas.push({ a: a.id, x: x.id });
        }
        if (g.recGrupo && isNum(est.recGrupos[C.claveGrupo(a, g)])) puestas.push({ a: a.id, g: g.id });
      }
      ui.faltan = { ya, luego, puestas };
    }
    const fila = (o) => {
      const a = C.porId[o.a];
      const g = a.grupos.find((gg) => gg.actos.some((x) => x.id === o.x));
      const x = g.actos.find((y) => y.id === o.x);
      const k = C.clave(a, x);
      const e = est.notas[k] || {};
      const max = C.maxActo(x);
      const tiene = isNum(e.n) || isNum(e.r);
      const P = tiene ? C.puntos(est, a).grupos.find((pg) => pg.grupo === g) : null;
      const pts = P && P.actos[x.id] !== undefined ? `<span class="ok mono">✓ +${fmt(P.actos[x.id])} ptos</span>` : tiene ? `<span class="ok">✓ guardada</span>` : "";
      const peso = x.max ? `vale ${fmtN(x.max)} puntos` : `vale ${fmt(C.pesoActo(a, g, x) * 100, 1)} %`;
      return `<div class="fl ${tiene ? "hecha" : ""}">
        <div><div class="small dim">${esc(corto(a))}</div><div class="n">${esc(x.nombre)}</div></div>
        <div class="small muted">${x.fecha ? fmtFecha(x.fecha) : "<span class='dim'>sin fecha</span>"}</div>
        <div class="small muted">${peso}</div>
        <div class="cell"><input class="g" data-k="${k}" data-f="n" data-max="${max}" value="${fmtN(e.n)}" placeholder="—" inputmode="decimal" aria-label="Nota de ${esc(x.nombre)} (${esc(a.nombre)})">${max !== 10 ? `<small>sobre ${fmtN(max)}</small>` : ""}</div>
        <div class="small" style="text-align:right">${pts}</div>
      </div>`;
    };
    const filaPuesta = (o) => {
      const a = C.porId[o.a];
      if (o.g) {
        const g = a.grupos.find((gg) => gg.id === o.g);
        const rg = est.recGrupos[C.claveGrupo(a, g)];
        return `<div class="fl fl-p">
          <div><div class="small dim">${esc(corto(a))}</div><div class="n">Recuperación del bloque «${esc(g.nombre)}»</div></div>
          <div class="small muted"></div>
          <div class="small muted">vale ${fmt(g.peso * 100, 0)} %</div>
          <div></div>
          <div class="cell"><input class="g r" data-g="${C.claveGrupo(a, g)}" data-max="10" value="${fmtN(rg)}" placeholder="rec." inputmode="decimal" aria-label="Recuperación de ${esc(g.nombre)} (${esc(a.nombre)})"></div>
        </div>`;
      }
      const g = a.grupos.find((gg) => gg.actos.some((x) => x.id === o.x));
      const x = g.actos.find((y) => y.id === o.x);
      const k = C.clave(a, x);
      const e = est.notas[k] || {};
      const max = C.maxActo(x);
      const peso = x.max ? `vale ${fmtN(x.max)} puntos` : `vale ${fmt(C.pesoActo(a, g, x) * 100, 1)} %`;
      return `<div class="fl fl-p">
        <div><div class="small dim">${esc(corto(a))}</div><div class="n">${esc(x.nombre)}</div></div>
        <div class="small muted">${x.fecha ? fmtFecha(x.fecha) : "<span class='dim'>sin fecha</span>"}</div>
        <div class="small muted">${peso}</div>
        <div class="cell"><input class="g" data-k="${k}" data-f="n" data-max="${max}" value="${fmtN(e.n)}" placeholder="—" inputmode="decimal" aria-label="Nota de ${esc(x.nombre)} (${esc(a.nombre)})">${max !== 10 ? `<small>sobre ${fmtN(max)}</small>` : ""}</div>
        <div class="cell">${x.rec || isNum(e.r) ? `<input class="g r" data-k="${k}" data-f="r" data-max="${max}" value="${fmtN(e.r)}" placeholder="rec." inputmode="decimal" aria-label="Recuperación de ${esc(x.nombre)} (${esc(a.nombre)})">` : ""}</div>
      </div>`;
    };
    const puestasHtml = `<section class="glass">
        <div style="padding:20px 24px 8px"><h2>Notas que ya tienes puestas (${ui.faltan.puestas.length})</h2>
          <div class="small muted" style="margin-top:4px">Si alguna está mal, cámbiala aquí y pulsa Intro o Tab. Para quitarla, borra la casilla.</div></div>
        <div class="fl fl-h"><div>Acto</div><div>Fecha</div><div>Peso</div><div style="text-align:center">Nota</div><div style="text-align:center">Recuperación</div></div>
        ${ui.faltan.puestas.map(filaPuesta).join("") || `<div class="fl"><div class="muted">Todavía no hay ninguna nota puesta.</div></div>`}
      </section>`;
    const quedan = ui.faltan.ya.filter((o) => !est.notas[o.a + "." + o.x]).length;
    const lista = ui.faltan.ya.map(fila).join("") || `<div class="fl"><div class="muted">No te falta ninguna nota de lo que ya ha pasado.</div></div>`;
    return `<div><h1>Notas que faltan</h1>
        <div class="muted" style="margin-top:6px">${quedan ? `Te ${quedan === 1 ? "falta 1 nota" : `faltan ${quedan} notas`} de exámenes y entregas que ya han pasado.` : "Lo que ya ha pasado está completo."} Escribe la nota y pulsa Intro o Tab: se guarda al momento y se suma a todo el programa.</div></div>
      <section class="glass">
        <div class="fl fl-h"><div>Acto</div><div>Fecha</div><div>Peso</div><div style="text-align:center">Nota</div><div></div></div>
        ${lista}
      </section>
      ${ui.faltan.luego.length ? `<details class="glass fl-more" ${ui.faltanAbierto ? "open" : ""}>
        <summary>Todavía no han llegado (${ui.faltan.luego.length}) · por si ya tienes alguna</summary>
        ${ui.faltan.luego.map(fila).join("")}
      </details>` : ""}
      ${puestasHtml}
      <footer class="note">Las notas de recuperación se escriben en la ficha de la asignatura, en la columna Recuperación, o aquí abajo si la nota original ya está puesta.</footer>`;
  }

  // ---------- Asistente ----------
  function construirCola(todo) {
    const h = hoy();
    const mes = h.getMonth(); // 0 = enero
    const activos = mes >= 1 && mes <= 6 ? ["A", "T", "B"] : ["A", "T"];
    const cola = [];
    for (const a of C.asignaturas) for (const p of C.pendientes(est, a)) {
      const f = fecha(p.acto.fecha);
      const pasado = f ? f <= h : activos.includes(p.acto.sem || a.sem);
      if (todo || pasado) cola.push({ a: a.id, x: p.acto.id, f: f ? f.getTime() : Infinity, o: cola.length });
    }
    cola.sort((p, q) => (p.f - q.f) || (p.o - q.o));
    return cola;
  }
  function abrirAsistente() {
    ui.wiz = { todo: false, cola: construirCola(false), i: 0, hechos: new Set(), saltados: new Set(), guardadas: 0, fin: false };
    pintarAsistente();
  }
  function itemWiz(it) {
    const a = C.porId[it.a];
    for (const g of a.grupos) for (const x of g.actos) if (x.id === it.x) return { a, g, x };
  }
  function pintarAsistente(valorPrevio) {
    const w = ui.wiz;
    const modal = $("#modal");
    if (!w) { modal.innerHTML = ""; return; }
    const n = w.cola.length;
    const pasos = w.cola.map((it, i) => {
      const { a, x } = itemWiz(it);
      const k = it.a + "." + it.x;
      const cls = i === w.i && !w.fin ? "cur" : w.hechos.has(k) ? "done" : w.saltados.has(k) ? "skip" : "";
      return `<div class="st ${cls}" data-step="${i}">${w.hechos.has(k) ? `<svg class="ico ok" style="width:13px;height:13px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg>` : `<span class="dot"></span>`}${corto(a)} · ${x.id}</div>`;
    }).join("");

    let cuerpo;
    if (!n || w.fin) {
      cuerpo = `<div class="row" style="justify-content:space-between"><div class="label">Añadir notas</div><button class="x" data-wiz="close" aria-label="Cerrar">✕</button></div>
        <div class="q" style="margin-top:40px">${!n ? "No hay notas pendientes de actos ya realizados" : "Listo"}</div>
        <div class="muted">${!n ? "Todo lo que ya ha pasado tiene nota. Marca «Mostrar también lo que aún no ha pasado» si quieres apuntar algo más." : `Has guardado ${w.guardadas} ${w.guardadas === 1 ? "nota" : "notas"}${w.saltados.size ? ` y saltado ${w.saltados.size}` : ""}.`}</div>
        <div class="foot"><span></span><button class="btn primary" data-wiz="close">Ver el panel</button></div>`;
    } else {
      const { a, g, x } = itemWiz(w.cola[w.i]);
      const k = C.clave(a, x);
      const max = C.maxActo(x);
      const r = C.resumen(est, a, est.metas.erasmus);
      const vale = x.max ? `Vale ${fmtN(x.max)} puntos de 10` : `Vale ${fmt(C.pesoActo(a, g, x) * 100, 1)} % de la nota de ${a.nombre}`;
      const actual = est.notas[k] && isNum(est.notas[k].n) ? est.notas[k].n : "";
      const v = valorPrevio !== undefined ? valorPrevio : fmtN(actual);
      cuerpo = `<div class="row" style="justify-content:space-between">
          <div class="row"><span class="label">Añadir notas</span><span class="small muted">Paso ${w.i + 1} de ${n}</span><div class="progress"><i style="width:${((w.i) / n) * 100}%"></i></div></div>
          <button class="x" data-wiz="close" aria-label="Cerrar">✕</button></div>
        <div class="row" style="margin-top:22px"><span class="small" style="font-weight:600">${a.nombre}</span>${chip(r.estado)}</div>
        <div class="q">¿Ya tienes la nota de ${esc(x.nombre)}?</div>
        <div class="muted p13">${vale}${x.fecha ? " · " + fmtFecha(x.fecha) : ""}${g.mejores ? ` · cuentan las ${g.mejores} mejores de ${g.actos.length}` : ""}</div>
        <div class="bigin"><input id="wiz-in" value="${esc(v)}" inputmode="decimal" placeholder="—" autocomplete="off" aria-label="Nota"><span class="of">/ ${fmtN(max)}</span></div>
        <div class="small dim" style="text-align:center" id="wiz-hint">Puedes usar coma: ${max === 10 ? "7,5" : "1,75"}</div>
        <div class="effect" id="wiz-eff"></div>
        <div class="foot">
          <button class="btn text" data-wiz="back" ${w.i === 0 ? "disabled" : ""}>Atrás</button>
          <div class="row"><button class="btn text" data-wiz="skipasig">Saltar ${corto(a)}</button><button class="btn" data-wiz="skip">Aún no la tengo</button><button class="btn primary" data-wiz="save">Guardar y seguir</button></div>
        </div>`;
    }
    modal.innerHTML = `<div class="overlay" data-wiz-bg>
      <div class="glass wiz" role="dialog" aria-modal="true" aria-label="Añadir notas">
        <div class="steps"><label class="toggle"><input type="checkbox" data-wiz-todo ${w.todo ? "checked" : ""}> Mostrar también lo que aún no ha pasado</label>
          <div class="label" style="padding:0 10px 8px">Pendientes (${n})</div>${pasos || `<div class="small dim" style="padding:0 10px">Nada pendiente</div>`}</div>
        <div class="main">${cuerpo}</div>
      </div></div>`;
    const inp = $("#wiz-in");
    if (inp) { inp.focus(); inp.select(); efectoAsistente(); }
    const cur = $(".wiz .st.cur"); if (cur) cur.scrollIntoView({ block: "nearest" });
  }
  function efectoAsistente() {
    const w = ui.wiz; const box = $("#wiz-eff"); const inp = $("#wiz-in");
    if (!w || !box || !inp) return;
    const { a, x } = itemWiz(w.cola[w.i]);
    const max = C.maxActo(x);
    const v = parseNota(inp.value);
    const meta = est.metas.erasmus;
    const antes = C.resumen(est, a, meta), cAntes = C.curso(est);
    if (v === "" || isNaN(v) || v > max) {
      inp.style.borderBottomColor = v === "" ? "" : "var(--bad)";
      box.innerHTML = v === "" ? `<span class="muted">Escribe la nota para ver cómo cambia todo.</span>` : `<span class="bad">La nota tiene que estar entre 0 y ${fmtN(max)}.</span>`;
      return;
    }
    inp.style.borderBottomColor = "";
    const e2 = conNota(a, x, v);
    const despues = C.resumen(e2, a, meta), cDesp = C.curso(e2);
    const fl = (p, q, d = 2) => `<span class="mono dim">${fmt(p, d)}</span> → <b class="mono">${fmt(q, d)}</b>`;
    box.innerHTML = `<div class="kv" style="margin-top:0"><span>${a.nombre}, nota proyectada</span><span>${fl(antes.proyectada, despues.proyectada)}</span></div>
      <div class="kv"><span class="muted">Para aprobar ${a.nombre}, en lo que queda</span><span><span class="mono dim">${needCorto(antes.para5)}</span> → <b class="mono">${needCorto(despues.para5)}</b></span></div>
      <div class="kv"><span class="muted">Tu media de lo evaluado</span><span>${fl(cAntes.mediaEvaluada, cDesp.mediaEvaluada)}</span></div>
      <div class="kv"><span class="gold">Meta Erasmus ${fmt(meta, 1)}: necesitas en lo que queda</span><span><span class="mono dim">${needCorto(cAntes.paraErasmus)}</span> → <b class="mono gold">${needCorto(cDesp.paraErasmus)}</b></span></div>`;
  }
  function accionAsistente(acc) {
    const w = ui.wiz; if (!w) return;
    if (acc === "close") { ui.wiz = null; pintarAsistente(); render(); return; }
    const it = w.cola[w.i]; const k = it ? it.a + "." + it.x : null;
    if (acc === "save") {
      const { a, x } = itemWiz(it);
      const v = parseNota($("#wiz-in").value);
      const max = C.maxActo(x);
      if (v === "") { accionAsistente("skip"); return; }
      if (isNaN(v) || v < 0 || v > max) { toast(`La nota tiene que estar entre 0 y ${fmtN(max)}`); $("#wiz-in").focus(); return; }
      est.notas[k] = Object.assign({}, est.notas[k], { n: v });
      guardar();
      w.hechos.add(k); w.saltados.delete(k); w.guardadas++;
      avanzar();
    } else if (acc === "skip") {
      w.saltados.add(k); avanzar();
    } else if (acc === "skipasig") {
      const asigId = it.a;
      w.cola.forEach((c) => { if (c.a === asigId && !w.hechos.has(c.a + "." + c.x)) w.saltados.add(c.a + "." + c.x); });
      let j = w.i; while (j < w.cola.length && w.cola[j].a === asigId) j++;
      // siguiente paso de otra asignatura que no esté hecho ni saltado
      let sig = w.cola.findIndex((c, idx) => idx > w.i && c.a !== asigId && !w.hechos.has(c.a + "." + c.x) && !w.saltados.has(c.a + "." + c.x));
      if (sig === -1) w.fin = true; else w.i = sig;
      pintarAsistente();
    } else if (acc === "back") {
      if (w.i > 0) { w.i--; w.fin = false; pintarAsistente(); }
    }
    render();
  }
  function avanzar() {
    const w = ui.wiz;
    const sig = w.cola.findIndex((c, idx) => idx > w.i && !w.hechos.has(c.a + "." + c.x) && !w.saltados.has(c.a + "." + c.x));
    if (sig === -1) w.fin = true; else w.i = sig;
    pintarAsistente();
  }

  // ---------- Exportar / importar ----------
  function exportar() {
    const datos = Object.assign({ app: "notas-gieia-1", exportado: new Date().toISOString() }, est);
    if (EN_CLAUDE) {
      const txt = JSON.stringify(datos, null, 2);
      navigator.clipboard.writeText(txt).then(() => toast("Copia copiada: pégala en un archivo de texto y guárdalo"), () => toast("No se pudo copiar"));
      return;
    }
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a");
    el.href = url; el.download = "notas-gieia-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(el); el.click(); el.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Copia descargada");
  }
  function importar(file) {
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const e = JSON.parse(rd.result);
        if (!e || typeof e.notas !== "object") throw new Error("formato");
        confirmar("¿Sustituir tus notas actuales por las de la copia?", "Sustituir").then((ok) => {
          if (!ok) return;
          est = { v: 1, notas: e.notas, recGrupos: e.recGrupos || {}, metas: { erasmus: isNum(e.metas?.erasmus) ? e.metas.erasmus : 8, propias: Array.isArray(e.metas?.propias) ? e.metas.propias : [] }, semilla: e.semilla || (window.NOTAS_POLIFORMAT ? window.NOTAS_POLIFORMAT.version : null) };
          guardar(); render(); toast("Copia importada");
        });
      } catch (_) { toast("Ese archivo no es una copia válida"); }
    };
    rd.readAsText(file);
  }

  // ---------- Render y eventos ----------
  let toastT;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2200);
  }

  function ruta() {
    const h = (location.hash || "#panel").replace(/^#\/?/, "");
    return h.includes("/") ? h.split("/") : h.split("-");
  }
  function render() {
    const [r, id] = ruta();
    const app = $("#app");
    let html;
    if (r === "asignatura") html = vistaDetalle(id);
    else if (r === "asignaturas") html = vistaAsignaturas();
    else if (r === "metas") html = vistaMetas();
    else if (r === "faltan") html = vistaFaltan();
    else html = vistaPanel();
    app.innerHTML = html;
    const tab = r === "asignatura" ? "asignaturas" : (["asignaturas", "metas", "faltan"].includes(r) ? r : "panel");
    $$("#tabs a").forEach((a) => a.classList.toggle("on", a.dataset.t === tab));
    const nFaltan = construirCola(false).length;
    const badge = $("#badge-faltan");
    if (badge) { badge.textContent = nFaltan; badge.style.display = nFaltan ? "" : "none"; }
    const tipo = $("#m-tipo");
    if (tipo) tipo.addEventListener("change", () => { $("#m-asig-l").style.display = tipo.value === "asignatura" ? "" : "none"; });
  }
  function renderManteniendoFoco() {
    setTimeout(() => {
      const a = document.activeElement;
      let sel = null;
      if (a && a.dataset) {
        if (a.dataset.k) sel = `[data-k="${a.dataset.k}"][data-f="${a.dataset.f}"]`;
        else if (a.dataset.g) sel = `[data-g="${a.dataset.g}"]`;
      }
      render();
      if (sel) { const el = $(sel); if (el) { el.focus(); el.select && el.select(); } }
    }, 0);
  }

  document.addEventListener("toggle", (ev) => { if (ev.target.matches && ev.target.matches(".fl-more")) ui.faltanAbierto = ev.target.open; }, true);
  window.addEventListener("hashchange", () => { ui.faltan = null; render(); window.scrollTo(0, 0); });

  document.addEventListener("click", (ev) => {
    const t = ev.target;
    const wz = t.closest("[data-wiz]");
    if (wz) { accionAsistente(wz.dataset.wiz); return; }
    const step = t.closest("[data-step]");
    if (step && ui.wiz) { ui.wiz.i = +step.dataset.step; ui.wiz.fin = false; pintarAsistente(); return; }
    if (t.matches("[data-wiz-bg]")) { accionAsistente("close"); return; }
    if (t.closest("#btn-wiz") || t.closest("[data-act=wiz]")) { abrirAsistente(); return; }
    if (t.closest("#btn-export") || t.closest("[data-act=export]")) { exportar(); return; }
    if (t.closest("[data-act=import]")) { $("#file-import").click(); return; }
    if (t.closest("[data-act=reset]")) {
      confirmar("¿Borrar todas tus notas y metas? No se puede deshacer, salvo que tengas una copia exportada.", "Borrar todo").then((ok) => {
        if (ok) { est = nuevo(); est.semilla = window.NOTAS_POLIFORMAT ? window.NOTAS_POLIFORMAT.version : null; guardar(); render(); toast("Datos borrados"); }
      });
      return;
    }
    const calc = t.closest("[data-calc]");
    if (calc && !t.matches("[data-calc-val]")) {
      const id = ruta()[1];
      const prev = ui.calc[id] || { tipo: "5", valor: 9 };
      ui.calc[id] = { tipo: calc.dataset.calc, valor: prev.valor };
      render();
      if (calc.dataset.calc === "custom") { const i = $("[data-calc-val]"); if (i) { i.focus(); i.select(); } }
      return;
    }
    const del = t.closest("[data-del]");
    if (del) { est.metas.propias.splice(+del.dataset.del, 1); guardar(); render(); return; }
    if (t.closest("#m-add")) {
      const nombre = $("#m-nombre").value.trim();
      const tipo = $("#m-tipo").value;
      const valor = parseNota($("#m-valor").value);
      if (valor === "" || isNaN(valor) || valor < 0 || valor > 10) { toast("Pon una nota objetivo entre 0 y 10"); return; }
      const asig = tipo === "asignatura" ? $("#m-asig").value : null;
      const def = tipo === "media" ? "Media de " + fmt(valor, 1) : (C.porId[asig].nombre + ": " + fmt(valor, 1));
      est.metas.propias.push({ nombre: nombre || def, tipo, asig, valor });
      guardar(); render(); toast("Meta añadida");
      return;
    }
    const go = t.closest("[data-go]");
    if (go && !t.closest("a, button, input, select")) { location.hash = go.dataset.go; }
  });

  document.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.matches("input.g[data-k]")) {
      const v = parseNota(t.value); const max = +t.dataset.max;
      if (v !== "" && (isNaN(v) || v < 0 || v > max)) { t.classList.add("err"); toast(`La nota tiene que estar entre 0 y ${fmtN(max)}`); return; }
      const k = t.dataset.k, f = t.dataset.f;
      const e = Object.assign({}, est.notas[k]);
      if (v === "") delete e[f]; else e[f] = v;
      if (!isNum(e.n) && !isNum(e.r)) delete est.notas[k]; else est.notas[k] = e;
      guardar(); renderManteniendoFoco(); return;
    }
    if (t.matches("input.g[data-g]")) {
      const v = parseNota(t.value);
      if (v !== "" && (isNaN(v) || v < 0 || v > 10)) { t.classList.add("err"); toast("La nota tiene que estar entre 0 y 10"); return; }
      if (v === "") delete est.recGrupos[t.dataset.g]; else est.recGrupos[t.dataset.g] = v;
      guardar(); renderManteniendoFoco(); return;
    }
    if (t.matches("[data-meta-eras]")) {
      const v = parseNota(t.value);
      if (v === "" || isNaN(v) || v < 5 || v > 10) { toast("La meta Erasmus tiene que estar entre 5 y 10"); t.value = fmtN(est.metas.erasmus); return; }
      est.metas.erasmus = v; guardar(); render(); toast("Meta Erasmus: " + fmt(v, 1)); return;
    }
    if (t.matches("[data-calc-val]")) {
      const v = parseNota(t.value); const id = ruta()[1];
      if (v === "" || isNaN(v) || v < 0 || v > 10) { toast("Pon una nota entre 0 y 10"); return; }
      ui.calc[id] = { tipo: "custom", valor: v }; render(); return;
    }
    if (t.matches("[data-sim-sel]")) {
      const id = t.dataset.simSel; const a = C.porId[id];
      const x = a.grupos.flatMap((g) => g.actos).find((q) => q.id === t.value);
      ui.sim[id] = { acto: t.value, v: Math.round(C.maxActo(x) * 0.5 * 10) / 10 }; render(); return;
    }
    if (t.matches("[data-wiz-todo]") && ui.wiz) {
      ui.wiz.todo = t.checked; ui.wiz.cola = construirCola(t.checked); ui.wiz.i = 0; ui.wiz.fin = false;
      const sig = ui.wiz.cola.findIndex((c) => !ui.wiz.hechos.has(c.a + "." + c.x) && !ui.wiz.saltados.has(c.a + "." + c.x));
      if (sig === -1) ui.wiz.fin = ui.wiz.cola.length > 0; else ui.wiz.i = sig;
      pintarAsistente(); return;
    }
    if (t.id === "file-import" && t.files[0]) { importar(t.files[0]); t.value = ""; }
  });

  document.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.id === "wiz-in") { efectoAsistente(); return; }
    if (t.matches("[data-sim-range]")) {
      const id = t.dataset.simRange;
      const v = parseFloat(t.value);
      ui.sim[id] = { acto: ui.sim[id].acto, v };
      // Sin render(): redibujar quitaría el deslizador mientras se arrastra.
      const a = C.porId[id];
      const acto = a.grupos.flatMap((g) => g.actos).find((q) => q.id === ui.sim[id].acto);
      const res = simular(a, acto, v);
      const out = (k, html) => { const el = $(`[data-sim-out="${k}"]`); if (el) el.innerHTML = html; };
      out("v", fmtN(v)); out("nivel", fmt(res.nivel)); out("final", fmt(res.final)); out("para5", needCorto(res.para5));
      return;
    }
    if (t.matches("input.g")) t.classList.remove("err");
  });

  document.addEventListener("keydown", (ev) => {
    if (ui.wiz) {
      if (ev.key === "Escape") { accionAsistente("close"); return; }
      if (ev.key === "Enter" && ev.target.id === "wiz-in") { ev.preventDefault(); accionAsistente("save"); return; }
    }
    if (ev.key === "Enter" && ev.target.matches("input.g, [data-calc-val], #m-valor")) {
      ev.preventDefault();
      if (ev.target.id === "m-valor") { $("#m-add").click(); return; }
      ev.target.blur();
    }
  });

  render();
  conectarNube();
})();
