"use strict";

const VistaPlan = (() => {
  const recurso = {
    lotes: ["Lotes a programar", "1–6"], intervaloMin: ["Intervalo de llegada", "min"],
    fermentadores: ["Fermentadores disponibles", "1–3"], cupoCalor: ["Cupo simultáneo de calor", "opcional"],
    cupoFrio: ["Cupo simultáneo de frío", "opcional"],
  };
  const tipoNombre = { llenado: "Llenado", proceso: "Proceso", vaciado: "Vaciado", limpieza: "Limpieza", espera: "Espera" };
  let config;
  let ejemplo;
  let enlace;

  function tiempo(min) {
    if (min === null) return "Pendiente";
    if (min < 60) return cantidad(min, "min", 1);
    if (min < 1440) return cantidad(min / 60, "h", 2);
    return `${Math.floor(min / 1440)} d · ${cantidad((min % 1440) / 60, "h", 2)}`;
  }

  function formulario() {
    const recursos = Object.entries(recurso).map(([id, [nombre, unidad]]) => control("plan", id, nombre, unidad, config[id]));
    porId("plan-recursos").replaceChildren(...recursos);
    const grupos = Planificacion.bloques.map(bloque => {
      const field = el("fieldset");
      field.append(el("legend", bloque.nombre));
      const grid = el("div", undefined, "fields");
      for (const [id, nombre, tipo] of bloque.fases) {
        if (Planificacion.enlazados.includes(id)) continue;
        const input = control("duracion", id, `${tipoNombre[tipo]} · ${nombre}`, "min", config.duraciones[id]);
        const fuente = Planificacion.fuentes[id];
        if (fuente) input.append(el("small", fuente, "hint"));
        grid.append(input);
      }
      field.append(grid);
      return field;
    });
    porId("plan-duraciones").replaceChildren(...grupos);
  }

  function resumenSinFechas(resultado) {
    const filas = resultado.secuencia.flatMap(b => b.fases.map(f => [b.nombre, f.nombre, tipoNombre[f.tipo], tiempo(f.minutos),
      f.minutos === null ? "Duración por confirmar" : Planificacion.fuentes[f.id] ?? "Parámetro ingresado"]));
    const datos = tabla(["Operación", "Fase", "Tipo", "Duración", "Procedencia inicial"], filas, "Duraciones disponibles y faltantes");
    return [el("p", `Faltan ${resultado.faltantes.length} duraciones. El orden de fases está disponible. Las fechas y esperas se calculan al completar las duraciones.`, "notice"),
      desplegable("Ver secuencia y duraciones disponibles", datos)];
  }

  function motivos(causas) {
    return causas.map(id => id === "Calor" || id === "Frío" ? `cupo de ${id.toLowerCase()}` : `ocupación de ${id}`).join(" · ");
  }

  function gantt(resultado) {
    const grid = el("div", undefined, "gantt-grid");
    const horizonte = resultado.fin || 1;
    const escala = el("div", undefined, "gantt-row");
    const horas = el("div", undefined, "gantt-horas");
    for (const t of [0, resultado.fin / 2, resultado.fin]) horas.append(el("span", tiempo(t)));
    escala.append(el("span", "Tiempo del lote"), horas);
    grid.append(escala);
    for (const tarea of resultado.operaciones) {
      const fila = el("div", undefined, "gantt-row");
      const pista = el("div", undefined, "gantt-pista");
      pista.setAttribute("aria-hidden", "true");
      const marcas = tarea.esperaMin > 0 ? [{ nombre: "Espera", tipo: "espera", inicio: tarea.listo, fin: tarea.inicio }, ...tarea.fases] : tarea.fases;
      for (const fase of marcas.filter(f => f.fin > f.inicio)) {
        const barra = el("span", undefined, `fase fase-${fase.tipo}`);
        barra.style.left = `${100 * fase.inicio / horizonte}%`;
        barra.style.width = `${100 * (fase.fin - fase.inicio) / horizonte}%`;
        barra.title = `${fase.nombre} · ${tiempo(fase.inicio)} a ${tiempo(fase.fin)}`;
        pista.append(barra);
      }
      fila.append(el("span", `L${tarea.lote} · ${tarea.nombre}`), pista);
      grid.append(fila);
    }
    return grid;
  }

  function cronograma(resultado) {
    const leyenda = el("div", undefined, "gantt-leyenda");
    for (const [tipo, nombre] of Object.entries(tipoNombre)) leyenda.append(el("span", nombre, `fase-${tipo}`));
    const esperas = resultado.operaciones.filter(o => o.esperaMin > 1e-9);
    const filas = resultado.operaciones.map(o => [`L${o.lote} · ${o.nombre}`, o.equipos.join(" · "), tiempo(o.inicio), tiempo(o.fin),
      o.esperaMin > 1e-9 ? el("span", `${tiempo(o.esperaMin)} · ${motivos(o.causas)}`, "espera-detalle") : "—"]);
    const fases = resultado.operaciones.flatMap(o => o.fases.map(f => [`L${o.lote} · ${f.nombre}`, tipoNombre[f.tipo], tiempo(f.minutos), tiempo(f.inicio), tiempo(f.fin)]));
    const limites = [config.cupoCalor === null ? "calor sin límite declarado" : `calor ${config.cupoCalor}`,
      config.cupoFrio === null ? "frío sin límite declarado" : `frío ${config.cupoFrio}`];
    return [el("p", `${ejemplo ? "Escenario ilustrativo. " : ""}Horizonte desde la llegada del primer lote: ${tiempo(resultado.fin)}.`, ejemplo ? "notice" : "hint compact"),
      el("p", `${esperas.length} operaciones con esperas por recursos · ${limites.join(" · ")}.`, "hint"), leyenda, gantt(resultado),
      tabla(["Operación", "Equipo", "Inicio programado", "Fin programado", "Espera y causa"], filas, "Cronograma y esperas por recursos"),
      desplegable("Ver inicio, fin y duración de cada fase", tabla(["Fase", "Tipo", "Duración", "Inicio", "Fin"], fases, "Horarios exactos de las fases"))];
  }

  function pintar() {
    const resultado = Planificacion.calcular(config, enlace);
    const panel = porId("plan-resultados");
    if (resultado.error) {
      panel.replaceChildren(el("p", resultado.error, "notice error"));
      return;
    }
    const contenido = resultado.programado ? cronograma(resultado) : resumenSinFechas(resultado);
    panel.replaceChildren(...contenido);
  }

  function actualizar(escenario) {
    enlace = { molerMin: escenario.M100.tiempoMolinoH === null ? null : 60 * escenario.M100.tiempoMolinoH,
      hervorMin: escenario.M300.hervorMin };
    pintar();
  }

  function restaurar() {
    config = { ...Planificacion.base, duraciones: { ...Planificacion.base.duraciones } };
    ejemplo = false;
    formulario();
  }

  function iniciar() {
    const plan = porId("plan-form");
    plan.addEventListener("submit", e => e.preventDefault());
    plan.addEventListener("input", e => {
      const { campo, grupo } = e.target.dataset;
      if (!campo) return;
      const destino = grupo === "duracion" ? config.duraciones : config;
      destino[campo] = leerNumero(e.target.value);
      pintar();
    });
    porId("plan-demo").addEventListener("click", () => {
      config = Planificacion.demostracion();
      ejemplo = true;
      formulario();
      pintar();
    });
    restaurar();
  }

  return { iniciar, actualizar, restaurar };
})();
