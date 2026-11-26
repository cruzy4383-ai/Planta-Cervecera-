"use strict";

const porId = id => document.getElementById(id);
const ids = Object.keys(DatosPlanta.modulos);
const moduloSolicitado = new URLSearchParams(location.search).get("modulo");
const modoAislado = ids.includes(moduloSolicitado);
const panelControles = porId("parametros");
const panelCip = porId("cip-formulario");
const etiquetas100 = {
  cantidadAgua: ["Carga de agua W-101", "según unidad"],
  maltaKg: ["Carga de malta M-101", "kg"],
  aguaEntradaC: ["Temperatura inicial de agua", "°C"],
  aguaSalidaC: ["Temperatura de W-102", "°C"],
  mermaSo1Kg: ["Merma de SO1", "kg"],
  humedadMaltaPct: ["Humedad de la malta", "% m/m"],
  densidadEntradaKgL: ["Densidad inicial de agua", "kg/L"],
  densidadSalidaKgL: ["Densidad final de agua", "kg/L"],
  cpAguaKjKgK: ["Cp de agua", "kJ/(kg·K)"],
  maltaC: ["Temperatura de malta", "°C"],
  rendimientoMolinoPct: ["Rendimiento del molino", "%"],
  potenciaMolinoKw: ["Potencia de molino", "kW"],
  tiempoMolinoH: ["Tiempo de molienda", "h"],
  phObjetivo: ["pH objetivo del agua", ""],
  phMedido: ["pH medido en W-102", ""],
  toleranciaMasaKg: ["Tolerancia de masa", "kg"],
  toleranciaEnergiaMj: ["Tolerancia de energía", "MJ"],
  electricidadSo1Kwh: ["Electricidad medida de SO1", "kWh"],
  otrosTerminosSo1Mj: ["Energía de SO1 adicional al sensible", "MJ"],
  electricidadMolinoKwh: ["Electricidad medida de molino", "kWh"],
  energiaContabilizadaMolinoMj: ["Energía contabilizada en molino", "MJ"],
};

const prioritarios = {
  M200: ["temperaturaC", "mermaPct", "potencialPct", "conversionPct"],
  M300: ["lavadoKg", "lavadoC", "lupuloKg", "hervorMin", "hervorC", "recuperacionPct"],
  M400: ["salidaFrioC", "fermentacionC", "aguaInoculoKg", "levaduraKg", "fermentablePct", "conversionPct"],
  M500: ["maduracionC", "trubKg", "sacarosaKg", "co2Kg", "retencionCo2Pct", "otrasMermasKg"],
};

function valoresIniciales() {
  return {
    M100: { ...Modulo100.entradasBase },
    ...Object.fromEntries(Object.entries(DatosPlanta.parametrosBase).map(([id, base]) => [id, { ...base }])),
    energia: Object.fromEntries(ids.slice(1).map(id => [id, { entradaMj: null, salidaMj: null }])),
    aislado: Object.fromEntries(Object.entries(PlantaCervecera.entradasAisladas).map(([id, estados]) =>
      [id, Object.fromEntries(estados.map(c => [c.id, { ...c }]))])),
  };
}

let escenario = valoresIniciales();
let seleccionado = modoAislado ? moduloSolicitado : "M100";
let equipoActivo = modoAislado ? null : "SO1";
let corrienteActiva = "W-102";
let corrientesPfd = new Map();

function el(etiqueta, texto, clase) {
  const nodo = document.createElement(etiqueta);
  if (texto !== undefined) nodo.textContent = texto;
  if (clase) nodo.className = clase;
  return nodo;
}

function poner(id, valor) {
  porId(id).textContent = valor;
}

const formatos = new Map();

function numero(valor, decimales = 3, conSigno = false) {
  if (valor === null || valor === undefined) return "—";
  if (!formatos.has(decimales)) {
    formatos.set(decimales, new Intl.NumberFormat("es-ES", {
      minimumFractionDigits: decimales, maximumFractionDigits: decimales, useGrouping: false,
    }));
  }
  const normalizado = Math.abs(valor) < 0.5 * 10 ** -decimales ? 0 : valor;
  return `${conSigno && normalizado > 0 ? "+" : ""}${formatos.get(decimales).format(normalizado)}`;
}

function cantidad(valor, unidad, decimales = 3, conSigno = false) {
  return valor === null || valor === undefined ? "—" : `${numero(valor, decimales, conSigno)} ${unidad}`;
}

function estado(cumple, pendiente = "Sin verificar") {
  if (cumple === null) return el("span", pendiente, "status pending");
  return cumple ? el("span", "Dentro de tolerancia", "status good") : el("span", "Fuera de tolerancia", "status warn");
}

function tabla(encabezados, filas, nombre) {
  const region = el("div", undefined, "table-scroll");
  region.tabIndex = 0;
  region.setAttribute("role", "region");
  region.setAttribute("aria-label", nombre);
  const table = el("table");
  const trHead = table.createTHead().insertRow();
  for (const nombreCol of encabezados) {
    const th = el("th", nombreCol);
    th.scope = "col";
    trHead.append(th);
  }
  const tbody = table.createTBody();
  for (const fila of filas) {
    const tr = tbody.insertRow();
    for (const [i, valor] of fila.entries()) {
      const celda = el(i ? "td" : "th");
      if (!i) celda.scope = "row";
      if (valor instanceof Node) celda.append(valor);
      else celda.textContent = valor;
      if (valor instanceof Node && valor.classList?.contains("composition")) celda.className = "composition";
      tr.append(celda);
    }
  }
  region.append(table);
  return region;
}

function control(grupo, clave, texto, unidad, valor) {
  const cont = el("div");
  const id = `${grupo}-${clave}`;
  const label = el("label", unidad ? `${texto} (${unidad})` : texto);
  label.htmlFor = id;
  const input = el("input");
  input.id = id;
  input.dataset.campo = clave;
  input.dataset.grupo = grupo;
  input.inputMode = "decimal";
  input.autocomplete = "off";
  input.value = valor === null ? "" : String(valor).replace(".", ",");
  if (valor === null) input.placeholder = "Pendiente";
  cont.append(label, input);
  return cont;
}

function grupoCampos(keys, definiciones, grupo) {
  const cont = el("div", undefined, "fields");
  for (const key of keys) {
    const [nombre, unidad] = definiciones[key];
    const valores = grupo === "energia" ? escenario.energia[seleccionado] : escenario[grupo];
    cont.append(control(grupo, key, nombre, unidad, valores[key]));
  }
  return cont;
}

function desplegable(titulo, contenido, ayuda) {
  const details = el("details");
  details.append(el("summary", titulo));
  if (ayuda) details.append(el("p", ayuda, "hint"));
  details.append(contenido);
  return details;
}

function entradasDePrueba() {
  const nombres = { temperaturaC: ["Temperatura", "°C"], agua: ["Agua", "kg"], extracto: ["Extracto", "kg"],
    solidos: ["Sólidos", "kg"], etanol: ["Etanol", "kg"], co2: ["CO₂", "kg"], oxigeno: ["O₂", "kg"],
    cpKjKgK: ["Cp", "kJ/(kg·K)"], amargorMg: ["Trazador de amargor", "mg"] };
  const grupos = Object.values(escenario.aislado[seleccionado]).map(c => {
    const field = el("fieldset");
    const grid = el("div", undefined, "fields");
    field.append(el("legend", c.id), grid);
    for (const [id, valor] of Object.entries(c)) {
      if (!nombres[id]) continue;
      const [etiqueta, unidad] = nombres[id];
      const nodo = control("aislado", `${c.id}-${id}`, etiqueta, unidad, valor);
      const input = nodo.querySelector("input");
      input.dataset.campo = id;
      input.dataset.corriente = c.id;
      grid.append(nodo);
    }
    return field;
  });
  const cont = el("div");
  cont.append(...grupos);
  return desplegable("Entradas independientes de referencia", cont, "Edita el estado de entrada de PILOTO-2024 para ejecutar este módulo por separado.");
}

function camposActivos() {
  if (seleccionado === "M100") {
    const bloque = el("div", undefined, "fields");
    const unidad = el("div");
    const nombre = el("label", "Unidad de carga de agua");
    nombre.htmlFor = "M100-unidadAgua";
    const select = el("select");
    select.id = nombre.htmlFor;
    select.dataset.campo = "unidadAgua";
    select.dataset.grupo = "M100";
    for (const [clave, texto] of [["kg", "kg por lote"], ["L", "L por lote"]]) {
      const option = el("option", texto);
      option.value = clave;
      select.append(option);
    }
    select.value = escenario.M100.unidadAgua;
    unidad.append(nombre, select);
    bloque.append(control("M100", "cantidadAgua", "Carga de agua W-101", null, escenario.M100.cantidadAgua), unidad);
    const principales = ["maltaKg", "humedadMaltaPct", "aguaEntradaC", "aguaSalidaC", "mermaSo1Kg"];
    bloque.append(...grupoCampos(principales, etiquetas100, "M100").children);
    const energia = ["electricidadSo1Kwh", "otrosTerminosSo1Mj", "electricidadMolinoKwh", "energiaContabilizadaMolinoMj"];
    const tolerancias = ["toleranciaMasaKg", "toleranciaEnergiaMj"];
    const avanzados = Object.keys(etiquetas100).filter(k => !["cantidadAgua", ...principales, ...energia, ...tolerancias].includes(k));
    panelControles.replaceChildren(bloque,
      desplegable("Propiedades y ajuste de pH", grupoCampos(avanzados, etiquetas100, "M100")),
      desplegable("Mediciones para el balance de energía", grupoCampos(energia, etiquetas100, "M100")),
      desplegable("Tolerancias del simulador", grupoCampos(tolerancias, etiquetas100, "M100"), "±0,002 kg heredados y ±0,001 MJ provisionales para el chequeo. Ajusta según la incertidumbre de cada medición."));
    return;
  }
  const campos = DatosPlanta.campos[seleccionado];
  const principales = prioritarios[seleccionado];
  const avanzados = Object.keys(campos).filter(k => !principales.includes(k));
  const energia = { entradaMj: ["Energía total de entrada", "MJ"], salidaMj: ["Energía de salida y acumulación", "MJ"] };
  panelControles.replaceChildren(grupoCampos(principales, campos, seleccionado),
    desplegable("Propiedades, pérdidas y servicios", grupoCampos(avanzados, campos, seleccionado)),
    desplegable("Mediciones para el balance de energía", grupoCampos(Object.keys(energia), energia, "energia"),
      "Usa totales independientes por lote. Ambos términos incluyen las entalpías de las corrientes con la misma referencia."));
  if (modoAislado) panelControles.prepend(entradasDePrueba());
}

for (const id of ids) {
  const boton = el("button", id);
  boton.type = "button";
  boton.dataset.modulo = id;
  boton.setAttribute("aria-controls", "modulo-resultados");
  boton.title = DatosPlanta.modulos[id].titulo;
  boton.addEventListener("click", () => {
    equipoActivo = null;
    seleccionado = id;
    camposActivos();
    renderizar();
  });
  porId("diagrama").append(boton);
}

function leerNumero(valor) {
  const texto = valor.trim();
  if (!texto) return null;
  return /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(texto) ? Number(texto.replace(",", ".")) : NaN;
}

function actualizarCampos(evento) {
  const elemento = evento.target;
  const { campo, grupo } = elemento.dataset;
  if (!campo) return;
  const destino = grupo === "aislado" ? escenario.aislado[seleccionado][elemento.dataset.corriente]
    : grupo === "energia" ? escenario.energia[seleccionado] : escenario[grupo];
  destino[campo] = campo === "unidadAgua" ? elemento.value : leerNumero(elemento.value);
  renderizar();
}

function tablaComparaciones(comparaciones) {
  return tabla(["Magnitud", "Calculado", "Referencia", "Desviación", "Procedencia", "Evaluación"], comparaciones.map(c => {
    const decimales = c.unidad === "kWh" ? 6 : 3;
    return [c.nombre, cantidad(c.calculado, c.unidad, decimales), cantidad(c.esperado, c.unidad, decimales),
      cantidad(c.delta, c.unidad, decimales, true), c.fuente, estado(c.cumple, c.calculado === null ? "Pendiente" : "Sin tolerancia")];
  }), "Comparación con la referencia piloto");
}

const especies = { agua: "Agua", extracto: "Extracto", solidos: "Sólidos", etanol: "Etanol", co2: "CO₂", oxigeno: "O₂" };

function composicion(corriente) {
  const cantidades = Object.entries(corriente.composicion).filter(([, valor]) => valor > 0).map(([id, valor]) =>
    `${especies[id]} ${cantidad(valor, "kg", valor < 0.001 ? 6 : 3)}`);
  if (corriente.phObjetivo !== null && corriente.phObjetivo !== undefined) {
    cantidades.push(`pH objet. ${numero(corriente.phObjetivo, 2)}`);
    cantidades.push(corriente.phMedido === null ? "pH medido pendiente" : `pH medido ${numero(corriente.phMedido, 2)}`);
  }
  if (corriente.volumenL !== null) cantidades.push(`Volumen ${cantidad(corriente.volumenL, "L")}`);
  return el("span", cantidades.length ? cantidades.join(" · ") : "—", "composition");
}

function fichaCorriente() {
  const [origen, destino, nombre] = PfdPlanta.rutas[corrienteActiva];
  const c = corrientesPfd.get(corrienteActiva);
  const ficha = porId("corriente-detalle");
  const header = el("p");
  header.append(el("strong", `${corrienteActiva} · ${nombre}`));
  const ruta = el("p", `Origen: ${origen} · Destino: ${destino}`);
  const props = [`Masa ${cantidad(c?.masaKg, c?.porCiclo ? "kg/ciclo" : "kg/lote")}`];
  if (c?.temperaturaC != null) props.push(`Temperatura ${cantidad(c.temperaturaC, "°C", 2)}`);
  if (c?.composicion) props.push(composicion(c).textContent);
  if (c?.extractoPct > 0) props.push(`Extracto del licor ${cantidad(c.extractoPct, "% m/m", 2)}`);
  if (c?.abv > 0) props.push(`Alcohol estimado ${cantidad(c.abv, "% vol", 3)}`);
  if (c?.carbonatacionGL > 0) props.push(`CO₂ disuelto ${cantidad(c.carbonatacionGL, "g/L", 3)}`);
  if (c?.ibu != null) props.push(`Amargor estimado ${cantidad(c.ibu, "IBU", 2)}`);
  ficha.replaceChildren(header, ruta, el("p", props.join(" · "), "hint"));
  for (const enlace of porId("pfd-canvas").querySelectorAll("[data-pfd-corriente]")) {
    enlace.setAttribute("aria-pressed", String(enlace.dataset.pfdCorriente === corrienteActiva));
  }
}

function elegirCorriente(id, desplazar = false) {
  corrienteActiva = id;
  porId("corriente-select").value = id;
  fichaCorriente();
  if (desplazar) porId("corriente-detalle").scrollIntoView({ block: "nearest" });
}

function elegirEquipo(id, modulo = null) {
  equipoActivo = id;
  const principal = modulo ?? PfdPlanta.equipos[id].modulos[0];
  if (principal) seleccionado = principal;
  camposActivos();
  renderizar();
  porId(id === "CIP" ? "cip-panel" : "equipo-detalle").scrollIntoView({ block: "nearest" });
}

function actualizarDiagrama(resultado) {
  corrientesPfd = PfdPlanta.corrientesDe(resultado, escenario.CIP);
  for (const nodo of porId("pfd-canvas").querySelectorAll("[data-pfd-equipo]")) {
    const id = nodo.dataset.pfdEquipo;
    const equipo = PfdPlanta.equipos[id];
    const c = equipo.salidas.map(s => corrientesPfd.get(s)).find(s => s?.masaKg != null);
    nodo.querySelector(".pfd-equipo-dato").textContent = c ? `${c.id} · ${cantidad(c.masaKg, "kg", 2)}` : "";
    nodo.setAttribute("aria-pressed", String(equipoActivo === id));
  }
  fichaCorriente();
}

function mostrarEquipo() {
  const cont = porId("equipo-detalle");
  cont.replaceChildren();
  if (!equipoActivo) return;
  const equipo = PfdPlanta.equipos[equipoActivo];
  const bloque = el("div", undefined, "equipo-lector");
  bloque.append(el("strong", equipo.nombre));
  if (equipo.modulos.length > 1) {
    const opciones = el("div", undefined, "equipo-opciones");
    for (const id of equipo.modulos) {
      const boton = el("button", `${id} · ${DatosPlanta.modulos[id].titulo}`);
      boton.type = "button";
      boton.disabled = id === seleccionado;
      boton.addEventListener("click", () => elegirEquipo(equipoActivo, id));
      opciones.append(boton);
    }
    bloque.append(opciones);
  }
  if (equipoActivo === "CIP") {
    const enlace = el("a", "Editar consumos y cierre del circuito CIP");
    enlace.href = "#cip-titulo";
    bloque.append(el("p"), enlace);
  }
  for (const [titulo, idsCorrientes] of [["Entradas del equipo", equipo.entradas], ["Salidas del equipo", equipo.salidas]]) {
    bloque.append(el("p", titulo, "hint compact"));
    const fila = el("div", undefined, "equipo-corrientes");
    for (const id of idsCorrientes) {
      const c = corrientesPfd.get(id);
      const boton = el("button", `${id} · ${cantidad(c?.masaKg, c?.porCiclo ? "kg/ciclo" : "kg", 3)}`);
      boton.type = "button";
      boton.addEventListener("click", () => elegirCorriente(id, true));
      fila.append(boton);
    }
    bloque.append(fila);
  }
  cont.append(bloque);
}

function tablaCorrientes(modulo) {
  const grupos = [["Entrada", modulo.entradas], ["Salida principal", modulo.producto], ["Lateral", modulo.laterales], ["Interna", modulo.internas ?? []]];
  const filas = grupos.flatMap(([rol, corrientes]) => corrientes.map(c => {
    const nombre = el("span", c.id);
    if (!modoAislado && PfdPlanta.rutas[c.id]) {
      const boton = el("button", c.id);
      boton.type = "button";
      boton.addEventListener("click", () => elegirCorriente(c.id, true));
      nombre.replaceChildren(boton);
    }
    nombre.append(el("small", c.nombre, "flow-label"));
    return [nombre, rol, cantidad(c.masaKg, "kg", c.masaKg > 0 && c.masaKg < 0.1 ? 5 : 3),
      cantidad(c.temperaturaC, "°C", 2), composicion(c)];
  }));
  for (const c of modulo.pendientes ?? []) {
    const nombre = el("span", c.id);
    nombre.append(el("small", c.nombre, "flow-label"));
    filas.push([nombre, "Pendiente", "—", "—", el("span", c.nota, "composition")]);
  }
  return tabla(["Corriente", "Rol", "Masa por lote", "Temperatura", "Composición y estado"], filas, "Corrientes del módulo seleccionado");
}

function graficaSalidas(modulo) {
  const listado = el("ul", undefined, "grafica-corrientes");
  listado.setAttribute("aria-label", "Gráfica de masa de las corrientes de salida en kg por lote");
  const salidas = [...modulo.producto, ...modulo.laterales];
  const escala = Math.max(0.001, ...salidas.map(c => c.masaKg));
  for (const [i, c] of salidas.entries()) {
    const fila = el("li");
    const pista = el("span", undefined, "pista");
    pista.setAttribute("aria-hidden", "true");
    const barra = el("span", undefined, i < modulo.producto.length ? "barra" : "barra lateral");
    barra.style.width = `${100 * c.masaKg / escala}%`;
    pista.append(barra);
    fila.append(el("span", c.id), pista, el("span", cantidad(c.masaKg, "kg"), "valor"));
    listado.append(fila);
  }
  return listado;
}

function mostrarModulo(modulo) {
  const origen = DatosPlanta.modulos[seleccionado];
  poner("modulo-titulo", `${seleccionado} · ${origen.titulo}`);
  poner("modulo-equipo", origen.equipo);
  poner("modulo-resumen", origen.resumen);
  const cont = porId("modulo-resultados");
  const badge = estado(modulo?.masa.cumple ?? null, "Pendiente de cálculo");
  badge.id = "modulo-estado";
  porId("modulo-estado").replaceWith(badge);
  if (!modulo) {
    cont.replaceChildren(el("p", "Corrige los datos del tramo anterior para obtener resultados de este módulo.", "notice"));
    return;
  }

  const lecturas = el("dl", undefined, "process-readings");
  for (const indicador of modulo.indicadores ?? []) {
    const lector = el("div");
    lector.append(el("dt", indicador.nombre), el("dd", cantidad(indicador.valor, indicador.unidad)));
    lecturas.append(lector);
  }
  const comparaciones = [...modulo.referencias, modulo.energia.contraste];
  const calor = tabla(["Carga térmica estimada", "MJ/lote"], modulo.energia.cargas.map(c => [c.nombre, numero(c.mj, 3, true)]), "Cargas térmicas del módulo");
  const contenido = [lecturas, el("h3", "Masa de las corrientes de salida"), graficaSalidas(modulo),
    el("h3", "Corrientes del lote"), tablaCorrientes(modulo)];
  if (modulo.pasos?.length) {
    const pasos = modulo.pasos.map(p => [p.nombre, numero(p.balance.entradaKg), numero(p.balance.salidaKg), numero(p.balance.residual, 4), estado(p.balance.cumple)]);
    contenido.push(el("h3", "Cierre de masa por operación"), tabla(["Operación", "Entrada kg", "Salida kg", "Residual kg", "Evaluación"], pasos, "Balance de las operaciones del módulo"));
  }
  contenido.push(el("h3", "Energía del módulo"), calor,
    el("p", "Signo positivo para calor aportado y negativo para calor retirado. El cierre físico aparece en el balance consolidado.", "hint compact"),
    el("h3", "Comparación con el lote de referencia"), tablaComparaciones(comparaciones));
  cont.replaceChildren(...contenido);
}

function etiquetaTramo(hasta) {
  return hasta === "M100" ? "M100" : `M100 a ${hasta}`;
}

function mostrarBalances(resultado) {
  const cont = porId("balances");
  const trama = (id, masa, fisico, kwh) => [id, numero(masa.entradaKg), numero(masa.salidaKg), numero(masa.residual, 4),
    estado(masa.cumple), numero(kwh, 5), numero(fisico.residual, 4), estado(fisico.cumple)];
  const titulos = ["Frontera", "Entrada kg", "Salida kg", "Residual kg", "Cierre masa", "Electricidad kWh", "Residual físico MJ", "Cierre energía"];
  const acumulados = resultado.tramos.map(t => trama(etiquetaTramo(t.hasta), t.masa, t.fisico, t.electricidadKwh));
  const modulos = resultado.modulos.map(m => trama(m.id, m.masa, m.energia.fisico, m.energia.electricidadKwh));
  cont.replaceChildren(el("h3", "Módulos individuales"), tabla(titulos, modulos, "Balances individuales"),
    el("h3", "Tramos desde M100"), tabla(titulos, acumulados, "Balances acumulados"),
    el("p", `Tolerancia absoluta de masa ${cantidad(escenario.M100.toleranciaMasaKg, "kg", 4)} · energía ${cantidad(escenario.M100.toleranciaEnergiaMj, "MJ", 4)}`, "hint compact"));
  porId("global-referencias").replaceChildren(resultado.referencias ? tablaComparaciones(resultado.referencias)
    : el("p", "La comparación global se habilita al calcular los cinco módulos.", "hint"));
}

function mostrarResumen(resultado) {
  const t = resultado.tramos.at(-1);
  const cerveza = resultado.modulos.find(m => m.id === "M500")?.producto[0];
  poner("lote-volumen", cantidad(cerveza?.volumenL, "L"));
  poner("lote-masa", cerveza ? `${cantidad(cerveza.masaKg, "kg")} · ${cantidad(cerveza.abv, "% vol estimado", 2)}` : "Producto pendiente");
  poner("lote-cierre", cantidad(t?.masa.residual, "kg", 4));
  poner("lote-cierre-detalle", t ? `${etiquetaTramo(t.hasta)} · ${t.masa.cumple ? "dentro de tolerancia" : "fuera de tolerancia"}` : "Sin cálculo");
  poner("lote-calor", t ? `${cantidad(t.calorAportadoMj, "MJ", 2)} aportados` : "—");
  poner("lote-frio", t ? `${cantidad(t.calorRetiradoMj, "MJ", 2)} retirados · estimación parcial` : "");
  poner("lote-energia", t?.fisico.residual != null ? cantidad(t.fisico.residual, "MJ", 4) : "Sin verificar");
  poner("lote-energia-detalle", t ? `${cantidad(t.electricidadKwh, "kWh", 3)} eléctricos estimados en el tramo` : "Faltan resultados del tramo");
}

function mostrarCip(cip) {
  const nodo = porId("cip-balance");
  if (cip.error) {
    nodo.replaceChildren(el("span", cip.error, "status warn"));
    return;
  }
  nodo.replaceChildren(estado(cip.cumple), document.createTextNode(
    ` · Entrada ${cantidad(cip.entradaKg, "kg")} · Salida o acumulación ${cantidad(cip.salidaKg, "kg")} · Residual ${cantidad(cip.residual, "kg", 4)}. `),
  document.createTextNode(`Energía física ${cantidad(cip.energia.residual, "MJ", 4)} `), estado(cip.energia.cumple));
}

function renderizar() {
  const resultado = modoAislado ? PlantaCervecera.calcularModulo(seleccionado, escenario) : PlantaCervecera.calcular(escenario);
  const error = porId("error-proceso");
  error.hidden = !resultado.error;
  if (resultado.error) error.textContent = `${resultado.error.modulo}. ${resultado.error.mensaje}`;
  for (const boton of porId("diagrama").querySelectorAll("button")) {
    const id = boton.dataset.modulo;
    boton.setAttribute("aria-pressed", String(id === seleccionado));
  }
  const modo = porId("modo-enlace");
  modo.href = modoAislado ? "index.html" : `?modulo=${seleccionado}`;
  modo.textContent = modoAislado ? "Volver a la planta completa" : `Ejecutar ${seleccionado} por separado`;
  if (!modoAislado) {
    mostrarResumen(resultado);
    actualizarDiagrama(resultado);
    mostrarEquipo();
    mostrarBalances(resultado);
    mostrarCip(resultado.cip);
    VistaPlan.actualizar(escenario);
  }
  mostrarModulo(resultado.modulos.find(m => m.id === seleccionado));
  return !resultado.error;
}

function prepararPruebaReferencia() {
  const a = PlantaCervecera.calcular();
  const b = PlantaCervecera.calcular({ M100: { cantidadAgua: Modulo100.entradasBase.cantidadAgua + 1 } });
  const filaPrueba = (etiqueta, antes, despues, unidad) => [etiqueta, cantidad(antes, unidad), cantidad(despues, unidad), cantidad(despues - antes, unidad, 3, true)];
  const filas = a.modulos.flatMap((m, i) => {
    const interfaces = m.id === "M300" ? [m.internas[0], ...m.producto] : m.producto;
    const opciones = [...b.modulos[i].producto, ...b.modulos[i].internas ?? []];
    return interfaces.map(antes => filaPrueba(`${m.id} · ${antes.id}`, antes.masaKg, opciones.find(c => c.id === antes.id).masaKg, "kg"));
  });
  filas.push(filaPrueba("M500 · Volumen envasado", a.modulos.at(-1).producto[0].volumenL, b.modulos.at(-1).producto[0].volumenL, "L"));
  porId("prueba-propagacion").replaceChildren(tabla(["Interfaz", "Caso base", "Agua +1 kg", "Cambio"], filas, "Prueba de propagación entre módulos"));
}

function cargarFormularios() {
  camposActivos();
  if (!modoAislado) panelCip.replaceChildren(...grupoCampos(Object.keys(DatosPlanta.campos.CIP), DatosPlanta.campos.CIP, "CIP").children);
}

for (const panel of [panelControles, panelCip]) {
  panel.addEventListener("input", actualizarCampos);
  panel.addEventListener("submit", evento => evento.preventDefault());
}
porId("restaurar").addEventListener("click", () => {
  escenario = valoresIniciales();
  cargarFormularios();
  if (!modoAislado) VistaPlan.restaurar();
  renderizar();
  poner("estado-corrida", "Caso de referencia restaurado.");
});
porId("recalcular").addEventListener("click", () => {
  poner("estado-corrida", renderizar() ? "Resultados recalculados." : "Revisa los datos del módulo indicado.");
});

cargarFormularios();
if (modoAislado) {
  for (const id of ["pfd-visual", "resumen-planta", "consolidado", "plan-panel", "cip-panel"]) porId(id).hidden = true;
  poner("diagrama-titulo", "Ejecución independiente");
  poner("modo-descripcion", "Corrida con entradas propias del módulo seleccionado");
} else {
  porId("pfd-canvas").append(PfdPlanta.crear(elegirEquipo, id => elegirCorriente(id, true)));
  for (const [id, [, , nombre]] of Object.entries(PfdPlanta.rutas)) {
    const option = el("option", `${id} · ${nombre}`);
    option.value = id;
    porId("corriente-select").append(option);
  }
  porId("corriente-select").value = corrienteActiva;
  porId("corriente-select").addEventListener("change", e => elegirCorriente(e.target.value));
  VistaPlan.iniciar();
  prepararPruebaReferencia();
}
renderizar();
