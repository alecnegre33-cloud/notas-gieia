// Cálculo de notas. Sin DOM: se puede probar por separado.
// Todas las notas se normalizan a escala 0-10.
(function (global) {
  "use strict";

  const isNum = (v) => typeof v === "number" && isFinite(v);

  function combinar(regla, orig, rec) {
    if (!isNum(rec)) return orig;
    if (!isNum(orig)) return rec;
    if (regla === "mejorOMedia") return rec > orig ? rec : (orig + rec) / 2;
    return rec; // "sustituye" y "noEspecifica"
  }

  function crear(asignaturas) {
    const porId = Object.fromEntries(asignaturas.map((a) => [a.id, a]));
    const ECTS_TOTAL = asignaturas.reduce((s, a) => s + a.ects, 0);

    const clave = (asig, acto) => asig.id + "." + acto.id;
    const claveGrupo = (asig, grupo) => asig.id + "." + grupo.id;
    const maxActo = (acto) => acto.max || 10;

    // Valor 0-10 de un acto. null si no tiene nota.
    function valorActo(est, asig, acto) {
      const e = est.notas[clave(asig, acto)];
      if (!e) return null;
      const m = maxActo(acto);
      const o = isNum(e.n) ? (e.n / m) * 10 : null;
      const r = isNum(e.r) ? (e.r / m) * 10 : null;
      if (o === null && r === null) return null;
      return combinar(asig.regla, o, r);
    }

    function recGrupo(est, asig, grupo) {
      const r = est.recGrupos[claveGrupo(asig, grupo)];
      return isNum(r) ? r : null;
    }

    // Nota del grupo (0-10) poniendo x en los actos pendientes.
    function valorGrupo(est, asig, grupo, x) {
      const vals = grupo.actos.map((a) => {
        const v = valorActo(est, asig, a);
        return { v: v === null ? x : v, w: a.w || 1 };
      });
      let agg;
      if (grupo.mejores) {
        const top = vals.map((o) => o.v).sort((p, q) => q - p).slice(0, grupo.mejores);
        agg = top.reduce((s, v) => s + v, 0) / top.length;
      } else {
        const sw = vals.reduce((s, o) => s + o.w, 0);
        agg = vals.reduce((s, o) => s + o.v * o.w, 0) / sw;
      }
      const r = recGrupo(est, asig, grupo);
      return r === null ? agg : combinar(asig.regla, agg, r);
    }

    // Nota final de la asignatura con x en todo lo pendiente.
    function finalCon(est, asig, x) {
      return asig.grupos.reduce((s, g) => s + g.peso * valorGrupo(est, asig, g, x), 0);
    }

    // Peso de cada acto sobre la nota final (para el % evaluado y la media de lo hecho).
    function pesoActo(asig, grupo, acto) {
      if (grupo.mejores) return grupo.peso / grupo.actos.length;
      const sw = grupo.actos.reduce((s, a) => s + (a.w || 1), 0);
      return (grupo.peso * (acto.w || 1)) / sw;
    }

    function pendientes(est, asig) {
      const out = [];
      for (const g of asig.grupos) {
        if (recGrupo(est, asig, g) !== null) continue;
        for (const a of g.actos) if (valorActo(est, asig, a) === null) out.push({ asig, grupo: g, acto: a });
      }
      return out;
    }

    // Rendimiento en lo ya evaluado: media ponderada de lo hecho.
    function evaluado(est, asig) {
      let peso = 0, suma = 0;
      for (const g of asig.grupos) {
        const rg = recGrupo(est, asig, g);
        if (rg !== null) {
          peso += g.peso;
          suma += g.peso * valorGrupo(est, asig, g, 0);
          continue;
        }
        for (const a of g.actos) {
          const v = valorActo(est, asig, a);
          if (v === null) continue;
          const p = pesoActo(asig, g, a);
          peso += p;
          suma += p * v;
        }
      }
      return { peso, media: peso > 0 ? suma / peso : null };
    }

    // Busca la nota mínima x (0-10) en lo pendiente para llegar a "meta" con f(x).
    // Devuelve 0 si ya está asegurado, Infinity si es imposible.
    function resolver(f, meta) {
      const EPS = 1e-9;
      if (f(0) >= meta - EPS) return 0;
      if (f(10) < meta - EPS) return Infinity;
      let lo = 0, hi = 10;
      for (let i = 0; i < 50; i++) {
        const mid = (lo + hi) / 2;
        if (f(mid) >= meta - EPS) hi = mid; else lo = mid;
      }
      return Math.ceil(hi * 100 - 1e-6) / 100;
    }

    function necesita(est, asig, meta) {
      return resolver((x) => finalCon(est, asig, x), meta);
    }

    function resumen(est, asig, metaAsig) {
      const ev = evaluado(est, asig);
      const asegurada = finalCon(est, asig, 0);
      const maxima = finalCon(est, asig, 10);
      const pend = pendientes(est, asig);
      const proyectada = ev.media === null ? null : finalCon(est, asig, ev.media);
      const para5 = necesita(est, asig, 5);
      const paraMeta = isNum(metaAsig) ? necesita(est, asig, metaAsig) : null;
      const completa = pend.length === 0;
      let estado;
      if (ev.peso === 0) estado = "sin";
      else if (asegurada >= 5 - 1e-9) estado = "aprobada";
      else if (maxima < 5 - 1e-9) estado = completa ? "suspensa" : "recuperar";
      else if (proyectada < 5 || para5 > 7) estado = "riesgo";
      else estado = "camino";
      return { asig, ev, asegurada, maxima, proyectada, para5, paraMeta, pend, completa, estado };
    }

    // Puntos (sobre 10) que ya tienes seguros, por grupo y por acto.
    // tiene + perdidos + enJuego = 10.
    function puntos(est, asig) {
      const grupos = asig.grupos.map((g) => {
        const rg = recGrupo(est, asig, g);
        const actos = {};
        let tiene;
        if (rg !== null) {
          tiene = g.peso * valorGrupo(est, asig, g, 0);
        } else {
          const hechos = g.actos.map((a) => ({ a, v: valorActo(est, asig, a) })).filter((o) => o.v !== null);
          let cuentan = hechos;
          if (g.mejores && hechos.length > g.mejores) cuentan = hechos.slice().sort((p, q) => q.v - p.v).slice(0, g.mejores);
          const ids = new Set(cuentan.map((o) => o.a.id));
          for (const o of hechos) {
            const p = g.mejores ? g.peso / g.mejores : pesoActo(asig, g, o.a);
            actos[o.a.id] = ids.has(o.a.id) ? p * o.v : 0;
          }
          tiene = Object.values(actos).reduce((s, v) => s + v, 0);
        }
        return { grupo: g, max: g.peso * 10, tiene, actos, porBloque: rg !== null };
      });
      const tiene = grupos.reduce((s, o) => s + o.tiene, 0);
      const maxima = finalCon(est, asig, 10);
      return { grupos, tiene, perdidos: Math.max(0, 10 - maxima), enJuego: Math.max(0, maxima - tiene) };
    }

    // Media del curso ponderada por ECTS, con x en todo lo pendiente de todas las asignaturas.
    function mediaCon(est, x) {
      return asignaturas.reduce((s, a) => s + a.ects * finalCon(est, a, x), 0) / ECTS_TOTAL;
    }

    function curso(est) {
      const res = asignaturas.map((a) => resumen(est, a, est.metas.erasmus));
      let peso = 0, suma = 0;
      for (const r of res) {
        if (r.ev.peso === 0) continue;
        peso += r.asig.ects * r.ev.peso;
        suma += r.asig.ects * r.ev.peso * r.ev.media;
      }
      const mediaEvaluada = peso > 0 ? suma / peso : null;
      const ectsEvaluados = res.reduce((s, r) => s + r.asig.ects * r.ev.peso, 0);
      const proyeccion = mediaEvaluada === null ? null
        : res.reduce((s, r) => s + r.asig.ects * finalCon(est, r.asig, r.ev.media === null ? mediaEvaluada : r.ev.media), 0) / ECTS_TOTAL;
      const ectsAprobados = res.filter((r) => r.estado === "aprobada").reduce((s, r) => s + r.asig.ects, 0);
      const paraMedia = (meta) => resolver((x) => mediaCon(est, x), meta);
      return {
        res, mediaEvaluada, proyeccion, ectsEvaluados, ectsAprobados, ECTS_TOTAL,
        aseguradaCurso: mediaCon(est, 0),
        paraErasmus: paraMedia(est.metas.erasmus),
        paraMedia,
      };
    }

    return {
      asignaturas, porId, ECTS_TOTAL, clave, claveGrupo, maxActo, valorActo, recGrupo,
      valorGrupo, finalCon, pesoActo, pendientes, evaluado, resolver, necesita, resumen,
      mediaCon, curso, combinar, puntos,
    };
  }

  global.Calculo = { crear, combinar };
})(typeof window !== "undefined" ? window : globalThis);
