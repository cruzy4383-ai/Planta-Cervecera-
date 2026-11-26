"use strict";

const PfdPlanta = (() => {
  const equipos = {
    "SO1": { x: 142, y: 78, w: 138, h: 70, nombre: "Caldera SO1", dibujo: ["SO1", "Precalentamiento"], modulos: ["M100", "M300"], entradas: ["W-101", "A-101"], salidas: ["W-102", "W-301", "Merma_SO1"] },
    "TA264D": { x: 142, y: 250, w: 138, h: 70, nombre: "Molino TA264D", dibujo: ["TA264D", "Molienda"], modulos: ["M100"], entradas: ["M-101"], salidas: ["M-102", "Merma_TA264D"] },
    "SO2": { x: 395, y: 157, w: 180, h: 100, nombre: "Tanque cocedor SO2", dibujo: ["SO2", "Maceración y hervor", "Equipo compartido"], modulos: ["M200", "M300"], entradas: ["W-102", "M-102", "S-303", "H-301"], salidas: ["S-201", "P-201", "V-301", "TR-301", "S-306"] },
    "SO3": { x: 395, y: 340, w: 180, h: 73, nombre: "Filtro SO3", dibujo: ["SO3", "Filtración y lavado"], modulos: ["M300"], entradas: ["S-201", "W-301"], salidas: ["S-303", "B-301", "P-301"] },
    "FV": { x: 653, y: 157, w: 157, h: 100, nombre: "Fermentador SO4, SO5 o SO6", dibujo: ["SO4 · SO5 · SO6", "Enfriar y fermentar", "Etapa del tanque"], modulos: ["M400"], entradas: ["S-306", "W-402", "E-02", "E-03"], salidas: ["S-01", "S-02", "S-03", "S-04"] },
    "MAD": { x: 870, y: 157, w: 158, h: 100, nombre: "Maduración en el mismo fermentador", dibujo: ["SO4 · SO5 · SO6", "Madurar y gasificar", "Mismo fermentador"], modulos: ["M500", "M400"], entradas: ["S-01", "A-501", "G-501"], salidas: ["S-502", "TR-501", "G-502"] },
    "ENV": { x: 1087, y: 169, w: 126, h: 76, nombre: "Puesto de envasado", dibujo: ["ENVASADO", "Botella o barril"], modulos: ["M500"], entradas: ["S-502"], salidas: ["S500-Fin", "P-501"] },
    "CIP": { x: 870, y: 340, w: 158, h: 73, nombre: "Circuito de limpieza CIP", dibujo: ["CIP", "Limpieza por ciclo"], modulos: [], entradas: ["CIP-ALC", "CIP-AC", "CIP-SAN", "CIP-AG"], salidas: ["CIP-EF", "CIP-RET"] },
  };

  // El identificador de corriente es el mismo que devuelve el motor de planta.
  const rutas = {
    "W-101": ["Red de agua", "SO1", "Agua potable"],
    "M-101": ["Recepción de malta", "TA264D", "Malta entera"],
    "A-101": ["Suministro de ácido", "Acondicionamiento de agua (punto pendiente)", "Ácido para ajuste de pH"],
    "W-102": ["SO1", "SO2 · empaste", "Agua acondicionada"],
    "M-102": ["TA264D", "SO2 · empaste", "Malta molida"],
    "Merma_SO1": ["SO1", "Merma de precalentamiento", "Agua de merma"],
    "Merma_TA264D": ["TA264D", "Merma de molienda", "Malta retenida o perdida"],
    "P-201": ["SO2 · maceración", "Merma de maceración", "Merma de maceración"],
    "S-201": ["SO2 · maceración", "SO3", "Macerado completo"],
    "W-301": ["SO1 · agua de lavado", "SO3", "Agua de lavado"],
    "B-301": ["SO3", "Retiro de bagazo", "Bagazo húmedo"],
    "P-301": ["SO3", "Merma de filtración", "Merma de filtración"],
    "S-303": ["SO3", "SO2 · hervor", "Mosto dulce de retorno"],
    "H-301": ["Dosificación de lúpulo", "SO2 · hervor", "Lúpulo"],
    "V-301": ["SO2 · hervor", "Salida de vapor", "Vapor de agua"],
    "S-305": ["SO2 · hervor", "Separación caliente modelada", "Mosto cocido"],
    "TR-301": ["Separación caliente modelada", "Retiro de trub", "Trub caliente opcional"],
    "S-306": ["SO2 · salida caliente", "SO4 / SO5 / SO6 · enfriamiento", "Mosto lupulado"],
    "S-401": ["Enfriamiento", "Inoculación en fermentador", "Mosto enfriado"],
    "W-402": ["Agua de hidratación", "Inoculación en fermentador", "Agua del inóculo"],
    "E-02": ["Inóculo de levadura", "Fermentador", "Levadura Ale"],
    "E-03": ["Aire filtrado", "Mosto en fermentador", "Oxígeno disuelto"],
    "S-402": ["Inoculación", "Fermentación en el mismo tanque", "Mosto e inóculo"],
    "S-04": ["Enfriamiento y trasiego", "Retención del circuito", "Retención en frío"],
    "S-02": ["Fermentador", "Venteo de fermentación", "CO₂ de fermentación"],
    "S-03": ["Fermentador", "Purga de fondo", "Purga separada"],
    "S-01": ["Fermentación", "Maduración en el mismo tanque", "Cerveza verde"],
    "TR-501": ["Maduración", "Retiro de trub", "Trub de maduración"],
    "S-501": ["Maduración", "Gasificación en el mismo tanque", "Cerveza madurada"],
    "A-501": ["Dosificación de sacarosa", "Gasificación", "Sacarosa añadida"],
    "G-501": ["Suministro de CO₂", "Gasificación", "CO₂ externo"],
    "G-502": ["Gasificación", "Venteo del tanque", "CO₂ de salida de gasificación"],
    "S-502": ["Gasificación", "Puesto de envasado", "Cerveza antes de envasar"],
    "S500-Fin": ["Puesto de envasado", "Producto terminado", "Cerveza envasada"],
    "P-501": ["Puesto de envasado", "Merma de envasado", "Merma y retenciones"],
    "CIP-ALC": ["Suministro de solución alcalina", "CIP", "Solución alcalina", "alcalinoKg"],
    "CIP-AC": ["Suministro de solución ácida", "CIP", "Solución ácida", "acidoKg"],
    "CIP-SAN": ["Suministro de sanitizante", "CIP", "Sanitizante", "sanitizanteKg"],
    "CIP-AG": ["Red de agua", "CIP", "Agua de enjuague", "enjuagueKg"],
    "CIP-EF": ["CIP", "Drenaje", "Efluente de limpieza", "efluenteKg"],
    "CIP-RET": ["CIP", "Retención del circuito", "Solución retenida", "retencionKg"],
  };

  const aristas = [
    ["W-101", "M23 113H142", 68, 100], ["M-101", "M23 284H142", 68, 271],
    ["W-102", "M280 112H349V184H395", 319, 101], ["M-102", "M280 282H335V226H395", 314, 300],
    ["W-301", "M260 148V166H302V365H395", 346, 356, "lateral"],
    ["S-201", "M435 257V340", 451, 278], ["S-303", "M522 340V257", 541, 315],
    ["H-301", "M467 77V157", 467, 64, "lateral"], ["V-301", "M545 157V77", 545, 64, "lateral"],
    ["B-301", "M395 397H318", 346, 423, "lateral"], ["S-306", "M575 207H653", 614, 191],
    ["S-02", "M733 157V77", 733, 64, "lateral"], ["S-01", "M810 207H870", 840, 191],
    ["G-501", "M950 77V157", 950, 64, "lateral"], ["TR-501", "M950 257V310", 975, 298, "lateral"],
    ["S-502", "M1028 207H1087", 1058, 191], ["S500-Fin", "M1213 207H1272", 1243, 190],
    ["CIP-EF", "M1028 377H1150", 1093, 362, "servicio"],
  ];

  const ns = "http://www.w3.org/2000/svg";
  function svg(tag, attrs = {}, contenido) {
    const nodo = document.createElementNS(ns, tag);
    for (const [nombre, valor] of Object.entries(attrs)) nodo.setAttribute(nombre, valor);
    if (contenido !== undefined) nodo.textContent = contenido;
    return nodo;
  }

  function activar(nodo, callback) {
    nodo.addEventListener("click", callback);
    nodo.addEventListener("keydown", evento => {
      if (evento.key === "Enter" || evento.key === " ") {
        evento.preventDefault();
        callback();
      }
    });
  }

  function crear(onEquipo, onCorriente) {
    const diagrama = svg("svg", { viewBox: "0 0 1295 446", class: "pfd-svg", role: "group", "aria-label": "Diagrama de flujo de equipos y corrientes de la planta piloto" });
    const defs = svg("defs");
    for (const [id, clase] of [["out", "flecha"], ["active", "flecha-activa"]]) {
      const marker = svg("marker", { id: `pfd-${id}`, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 5, markerHeight: 5, orient: "auto" });
      marker.append(svg("path", { d: "M0 0L10 5L0 10Z", class: clase }));
      defs.append(marker);
    }
    diagrama.append(defs);

    for (const [id, d, x, y, tipo = "proceso"] of aristas) {
      const ruta = rutas[id];
      const grupo = svg("g", { "data-pfd-corriente": id, role: "button", tabindex: 0, "aria-pressed": "false", "aria-label": `${id}. ${ruta[2]}. De ${ruta[0]} a ${ruta[1]}`, class: `pfd-wire ${tipo}` });
      grupo.append(svg("path", { d, class: "pfd-trazo" }), svg("path", { d, class: "pfd-hit" }), svg("text", { x, y, "text-anchor": "middle" }, id));
      activar(grupo, () => onCorriente(id));
      diagrama.append(grupo);
    }

    for (const [id, equipo] of Object.entries(equipos)) {
      const { x, y, w, h, nombre, dibujo } = equipo;
      const grupo = svg("g", { "data-pfd-equipo": id, role: "button", tabindex: 0, "aria-pressed": "false", "aria-label": nombre, class: "pfd-equipo" });
      grupo.append(svg("rect", { x, y, width: w, height: h, rx: 9 }));
      dibujo.forEach((linea, i) => grupo.append(svg("text", { x: x + 12, y: y + 22 + i * 18, class: `pfd-linea${i}` }, linea)));
      grupo.append(svg("text", { x: x + 12, y: y + h - 10, class: "pfd-equipo-dato" }));
      activar(grupo, () => onEquipo(id));
      diagrama.append(grupo);
    }
    return diagrama;
  }

  function corrientesDe(resultado, cip) {
    const corrientes = new Map();
    for (const m of resultado.modulos) {
      for (const c of [...m.entradas, ...m.producto, ...m.laterales, ...(m.internas ?? [])]) corrientes.set(c.id, c);
    }
    for (const [id, [, , nombre, campo]] of Object.entries(rutas)) {
      if (campo) corrientes.set(id, { id, nombre, masaKg: Number.isFinite(cip[campo]) && cip[campo] >= 0 ? cip[campo] : null, porCiclo: true });
    }
    return corrientes;
  }

  return { equipos, rutas, crear, corrientesDe };
})();
