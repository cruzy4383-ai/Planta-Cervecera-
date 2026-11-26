"use strict";

const Planificacion = (() => {
  // Bloques no interrumpibles. Cada fase puede ocupar un servicio durante su ventana.
  const bloques = [
    { id: "agua", nombre: "Agua de empaste", equipos: ["SO1"], despues: [], fases: [
      ["cargaAgua", "Cargar SO1", "llenado"], ["calentarAgua", "Precalentar agua", "proceso", "Calor"], ["descargaAgua", "Entregar agua a empaste", "vaciado"],
    ] },
    { id: "moler", nombre: "Molienda", equipos: ["TA264D"], despues: [], fases: [
      ["cargaMalta", "Cargar molino", "llenado"], ["molerMin", "Moler malta", "proceso"], ["descargaMalta", "Descargar malta", "vaciado"],
    ] },
    { id: "macerar", nombre: "Maceración", equipos: ["SO2"], despues: ["agua", "moler"], fases: [
      ["cargaEmpaste", "Preparar carga del empaste", "llenado"], ["rampas", "Rampas de maceración", "proceso", "Calor"],
      ["reposos", "Reposos de maceración", "proceso", "Calor"], ["descargaMacerado", "Trasegar macerado a SO3", "vaciado"],
    ] },
    { id: "lavado", nombre: "Agua de lavado", equipos: ["SO1"], despues: ["agua"], fases: [
      ["prepLavado", "Preparar agua de lavado", "proceso", "Calor"],
    ] },
    { id: "filtrar", nombre: "Filtración", equipos: ["SO3"], despues: ["macerar", "lavado"], fases: [
      ["filtrarLavar", "Filtrar y lavar bagazo", "proceso"], ["retornoMosto", "Retornar mosto a SO2", "vaciado", "SO2"],
    ] },
    { id: "hervir", nombre: "Hervor", equipos: ["SO2"], despues: ["filtrar"], fases: [
      ["rampaHervor", "Calentar hasta hervor", "proceso", "Calor"], ["hervorMin", "Hervir y lupular", "proceso", "Calor"],
    ] },
    { id: "frio", nombre: "Bloque frío y envasado", equipos: [], despues: ["hervir"], fases: [
      ["llenadoFrio", "Trasegar y llenar fermentador", "llenado", "SO2"], ["preFermentacion", "Enfriar y airear", "proceso", "Frío"],
      ["fermentacion", "Fermentar", "proceso", "Frío"], ["maduracion", "Madurar", "proceso", "Frío"],
      ["gasificacion", "Gasificar", "proceso", "Frío"], ["envasado", "Vaciar y envasar", "vaciado", "Envasado"],
      ["cipFrio", "Limpiar fermentador", "limpieza", "CIP"],
    ] },
    { id: "limpieza", nombre: "Limpieza del lado caliente", equipos: ["SO1", "SO2", "SO3", "CIP"], despues: ["frio"], fases: [
      ["cipCaliente", "Limpiar equipos calientes", "limpieza"],
    ] },
  ];

  const fuentes = {
    molerMin: "Tiempo de uso de molino, tabla 6 de la tesis",
    reposos: "15 + 30 + 15 min, tabla 11 de la tesis",
    hervorMin: "Duración de hervor del módulo 300, tabla 11 como base",
    preFermentacion: "Tabla 11 de la tesis",
    fermentacion: "5 días, tabla 11 de la tesis",
    maduracion: "2 días, tabla 11 de la tesis",
    gasificacion: "3 días, tabla 11 de la tesis",
  };
  const enlazados = ["molerMin", "hervorMin"];
  const porFase = bloques.flatMap(b => b.fases);
  const duracionesBase = Object.fromEntries(porFase.map(([id]) => [id, null]));
  Object.assign(duracionesBase, { reposos: 60, preFermentacion: 30, fermentacion: 7200, maduracion: 2880, gasificacion: 4320 });
  const base = { lotes: 1, intervaloMin: 60, fermentadores: 1, cupoCalor: null, cupoFrio: null, duraciones: duracionesBase };

  function demostracion() {
    const duraciones = Object.fromEntries(Object.entries(duracionesBase).map(([id, valor]) => [id, valor ?? 10]));
    return { ...base, lotes: 2, cupoCalor: 1, cupoFrio: 1, duraciones };
  }

  function revisar(cfg, enlace) {
    for (const [id, min, max] of [["lotes", 1, 6], ["fermentadores", 1, 3], ["cupoCalor", 1, 6], ["cupoFrio", 1, 6]]) {
      const n = cfg[id];
      if (n === null && id.startsWith("cupo")) continue;
      if (!Number.isInteger(n) || n < min || n > max) throw new RangeError(`${id} debe ser un entero de ${min} a ${max}.`);
    }
    if (!Number.isFinite(cfg.intervaloMin) || cfg.intervaloMin < 0 || cfg.intervaloMin > 100000) {
      throw new RangeError("El intervalo entre lotes debe estar entre 0 y 100.000 min.");
    }
    const minutos = { ...duracionesBase, ...cfg.duraciones, ...enlace };
    for (const [id, nombre] of porFase) {
      const t = minutos[id];
      if (t !== null && (!Number.isFinite(t) || t < 0 || t > 100000)) {
        throw new RangeError(`${nombre} debe estar entre 0 y 100.000 min.`);
      }
    }
    return minutos;
  }

  function choque(intervalos, inicio, fin, cupo) {
    const cruces = intervalos.filter(i => i.fin > inicio && i.inicio < fin);
    const pruebas = [inicio, ...cruces.map(i => i.inicio).filter(t => t > inicio)].sort((a, b) => a - b);
    for (const instante of pruebas) {
      const enUso = cruces.filter(i => i.inicio <= instante && i.fin > instante);
      if (enUso.length >= cupo) return Math.min(...enUso.map(i => i.fin));
    }
    return null;
  }

  function ubicar(minimo, ventanas, agenda, capacidad) {
    const causas = new Set();
    let inicio = minimo;
    // Cada conflicto avanza hasta el fin de una reserva ya existente.
    for (;;) {
      let siguiente = inicio;
      for (const v of ventanas) {
        const cupo = capacidad(v.recurso);
        if (cupo === null || v.fin === v.inicio) continue;
        const bloqueo = choque(agenda.get(v.recurso) ?? [], inicio + v.inicio, inicio + v.fin, cupo);
        if (bloqueo === null) continue;
        causas.add(v.recurso);
        siguiente = Math.max(siguiente, bloqueo - v.inicio);
      }
      if (siguiente <= inicio + 1e-9) return { inicio, causas: [...causas] };
      inicio = siguiente;
    }
  }

  function calcular(config = {}, enlace = {}) {
    const cfg = { ...base, ...config };
    let minutos;
    try { minutos = revisar(cfg, { molerMin: 10.2, hervorMin: 60, ...enlace }); }
    catch (error) { if (!(error instanceof RangeError)) throw error; return { error: error.message }; }
    const secuencia = bloques.map(bloque => ({ ...bloque, fases: bloque.fases.map(([id, nombre, tipo, recurso]) =>
      ({ id, nombre, tipo, recurso, minutos: minutos[id] })) }));
    const faltantes = secuencia.flatMap(b => b.fases.filter(f => f.minutos === null));
    if (faltantes.length) return { secuencia, faltantes, programado: false };

    const agenda = new Map();
    const operaciones = [];
    const capacidad = recurso => recurso === "Calor" ? cfg.cupoCalor : recurso === "Frío" ? cfg.cupoFrio : 1;
    const buscar = id => secuencia.find(b => b.id === id);
    const pasos = [buscar("macerar"), buscar("filtrar"), buscar("hervir"), buscar("frio")];
    // De empaste al vaciado del fermentador se programa una secuencia continua.
    // Así los recipientes quedan reservados durante los trasiegos y el mosto no
    // necesita un pulmón intermedio mientras el siguiente recipiente está ocupado.
    const programa = [[buscar("agua")], [buscar("moler")], [buscar("lavado")], pasos, [buscar("limpieza")]];
    for (let lote = 1; lote <= cfg.lotes; lote++) {
      const listos = {};
      const llegada = (lote - 1) * cfg.intervaloMin;
      for (const subbloques of programa) {
        const id = subbloques[0].id;
        const unir = id === "macerar";
        const anteriores = unir ? ["agua", "moler", "lavado"] : id === "limpieza" ? ["entregaFrio"] : subbloques[0].despues;
        const listo = Math.max(llegada, ...anteriores.map(anterior => listos[anterior]));
        let duracion = 0;
        const segmentos = subbloques.map(bloque => {
          const inicio = duracion;
          const fases = bloque.fases.map(fase => {
            const desde = duracion;
            duracion += fase.minutos;
            return { ...fase, inicio: desde, fin: duracion };
          });
          return { bloque, inicio, fin: duracion, fases };
        });
        const opciones = unir ? Array.from({ length: cfg.fermentadores }, (_, i) => `SO${4 + i}`) : [null];
        const turnos = opciones.map(tanque => {
          const ventanas = segmentos.flatMap(({ bloque, fases }) => fases.flatMap(f => {
            const equipos = bloque.id === "frio" ? [tanque] : bloque.equipos;
            const recursos = new Set([...equipos, f.recurso, f.id === "descargaMacerado" ? "SO3" : null]);
            return [...recursos].filter(Boolean).map(recurso => ({ recurso, inicio: f.inicio, fin: f.fin }));
          }));
          return { tanque, ventanas, ...ubicar(listo, ventanas, agenda, capacidad) };
        });
        const turno = turnos.reduce((a, b) => a.inicio <= b.inicio ? a : b);
        for (const v of turno.ventanas) {
          if (capacidad(v.recurso) === null || v.fin === v.inicio) continue;
          if (!agenda.has(v.recurso)) agenda.set(v.recurso, []);
          agenda.get(v.recurso).push({ inicio: turno.inicio + v.inicio, fin: turno.inicio + v.fin, lote });
        }
        for (const [i, s] of segmentos.entries()) {
          const { bloque } = s;
          const inicio = turno.inicio + s.inicio;
          const fin = turno.inicio + s.fin;
          const fases = s.fases.map(f => ({ ...f, inicio: turno.inicio + f.inicio, fin: turno.inicio + f.fin }));
          listos[bloque.id] = fin;
          if (bloque.id === "frio") listos.entregaFrio = fases[0].fin;
          operaciones.push({ lote, id: bloque.id, nombre: bloque.nombre,
            equipos: bloque.id === "frio" ? [turno.tanque] : bloque.equipos,
            listo: i === 0 ? listo : inicio, inicio, fin, esperaMin: i === 0 ? inicio - listo : 0,
            causas: i === 0 ? turno.causas : [], fases });
        }
      }
    }
    return { secuencia, programado: true, operaciones, fin: Math.max(...operaciones.map(o => o.fin)) };
  }

  return { base, bloques, fuentes, enlazados, demostracion, calcular };
})();

if (typeof module !== "undefined") module.exports = Planificacion;
