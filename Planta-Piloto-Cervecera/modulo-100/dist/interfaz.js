"use strict";

const formulario = document.getElementById("entradas");
const resultado = document.getElementById("resultados");
const cajaErrores = document.getElementById("errores");

const gruposDeCampos = {
  agua: [
    ["aguaEntradaC", "Temperatura inicial (°C)"],
    ["aguaSalidaC", "Temperatura final (°C)"],
    ["mermaSo1Kg", "Merma de SO1 (kg/lote)", true],
  ],
  malta: [
    ["maltaKg", "Carga de malta (kg/lote)"],
    ["humedadMaltaPct", "Humedad (% m/m)"],
  ],
  equipo: [
    ["densidadEntradaKgL", "Densidad inicial (kg/L)"],
    ["densidadSalidaKgL", "Densidad final (kg/L)"],
    ["cpAguaKjKgK", "Cp del agua (kJ/kg·K)"],
    ["maltaC", "Temperatura de la malta (°C)"],
    ["rendimientoMolinoPct", "Rendimiento del molino (%)"],
    ["potenciaMolinoKw", "Potencia del molino (kW)"],
    ["tiempoMolinoH", "Tiempo de molienda (h)"],
  ],
  medidos: [
    ["phObjetivo", "pH objetivo"],
    ["phMedido", "pH medido en W-102"],
    ["electricidadSo1Kwh", "Electricidad medida de SO1 (kWh/lote)", true],
    ["otrosTerminosSo1Mj", "Otros términos de energía de SO1 (MJ/lote)", true],
    ["electricidadMolinoKwh", "Electricidad medida del molino (kWh/lote)", true],
    ["energiaContabilizadaMolinoMj", "Energía contabilizada del molino (MJ/lote)", true],
  ],
  tolerancias: [
    ["toleranciaMasaKg", "Masa (kg/lote)"],
    ["toleranciaEnergiaMj", "Energía (MJ/lote)"],
  ],
};

for (const [grupo, campos] of Object.entries(gruposDeCampos)) {
  const destino = document.getElementById(`campos-${grupo}`);
  for (const [id, etiqueta, anchoCompleto] of campos) {
    const campo = document.createElement("div");
    if (anchoCompleto) campo.className = "wide";
    const label = document.createElement("label");
    label.htmlFor = id;
    label.textContent = etiqueta;
    const input = document.createElement("input");
    input.id = id;
    input.name = id;
    input.inputMode = "decimal";
    if (Modulo100.campos[id].opcional) input.placeholder = "Pendiente";
    else input.required = true;
    campo.append(label, input);
    destino.append(campo);
  }
}

const formatos = new Map();

function formato(valor, decimales = 3) {
  if (!formatos.has(decimales)) {
    formatos.set(decimales, new Intl.NumberFormat("es-ES", {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
      useGrouping: false,
    }));
  }
  const umbralRedondeo = 0.5 * 10 ** -decimales;
  return formatos.get(decimales).format(Math.abs(valor) < umbralRedondeo ? 0 : valor);
}

function numeroDeCampo(valor) {
  const texto = valor.trim();
  return /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(texto) ? Number(texto.replace(",", ".")) : NaN;
}

function leerEntradas() {
  const entradas = { unidadAgua: formulario.elements.unidadAgua.value };
  for (const [id, campo] of Object.entries(Modulo100.campos)) {
    const valor = formulario.elements[id].value;
    entradas[id] = !valor.trim() && campo.opcional ? null : numeroDeCampo(valor);
  }
  return entradas;
}

function restaurarValores() {
  for (const [id, valor] of Object.entries(Modulo100.entradasBase)) {
    formulario.elements[id].value = valor === null ? "" : String(valor).replace(".", ",");
  }
  renderizar();
}

function estado(cumple) {
  const elemento = document.createElement("span");
  if (cumple === null) {
    elemento.className = "status pending";
    elemento.textContent = "Sin verificar";
  } else if (cumple) {
    elemento.className = "status good";
    elemento.textContent = "Dentro de tolerancia";
  } else {
    elemento.className = "status warn";
    elemento.textContent = "Fuera de tolerancia";
  }
  return elemento;
}

function fila(etiqueta, valores, cumple) {
  const tr = document.createElement("tr");
  const encabezado = document.createElement("th");
  encabezado.scope = "row";
  encabezado.textContent = etiqueta;
  tr.append(encabezado);
  for (const valor of valores) {
    const celda = document.createElement("td");
    celda.textContent = valor;
    tr.append(celda);
  }
  tr.insertCell().append(estado(cumple));
  return tr;
}

const filasComparaciones = [
  ["aguaEntradaKg", "W-101 · Carga de agua", "kg", 3, 3],
  ["aguaSalidaKg", "W-102 · Agua acondicionada", "kg", 3, 3],
  ["mermaSo1Kg", "Merma de SO1", "kg", 3, 3],
  ["maltaEntradaKg", "M-101 · Carga de malta", "kg", 3, 3],
  ["maltaSalidaKg", "M-102 · Malta molida", "kg", 3, 3],
  ["mermaMolinoKg", "Merma de TA264D", "kg", 3, 3],
  ["calorSensibleMj", "Calor sensible de SO1", "MJ", 6, 3],
  ["electricidadMoliendaKwh", "Electricidad de molienda · P × t", "kWh", 5, 4],
];

const filasCierres = [
  ["masaSo1", "Masa · SO1", "kg", 3],
  ["masaMolino", "Masa · TA264D", "kg", 3],
  ["masaTotal", "Masa · módulo 100", "kg", 3],
  ["sensibleSo1", "Energía sensible calculada · SO1", "MJ", 6],
  ["fisicoSo1", "Energía física · SO1", "MJ", 6],
  ["fisicoMolino", "Energía física · TA264D", "MJ", 6],
  ["fisicoTotal", "Energía física · módulo 100", "MJ", 6],
];

function actualizarTablas({ comparaciones, cierres, masa }) {
  document.getElementById("comparaciones").replaceChildren(...filasComparaciones.map(([id, label, unidad, decimales, decimalesRef]) => {
    const dato = comparaciones[id];
    return fila(label, [
      `${formato(dato.esperado, decimalesRef)} ${unidad}`,
      `${formato(dato.calculado, decimales)} ${unidad}`,
      `${formato(dato.residual, decimales)} ${unidad}`,
    ], dato.cumple);
  }));
  document.getElementById("cierres").replaceChildren(...filasCierres.map(([id, label, unidad, decimales]) => {
    const dato = cierres[id];
    return fila(label, [
      dato.residual === null ? "—" : `${formato(dato.residual, decimales)} ${unidad}`,
      `±${formato(dato.tolerancia, Math.max(3, decimales))} ${unidad}`,
    ], dato.cumple);
  }));
  texto("masa-total", `Masa por lote · ${formato(masa.entradaKg)} kg de entrada · ${formato(masa.salidaKg)} kg de salida, incluidas las mermas.`);
}

function texto(id, valor) {
  document.getElementById(id).textContent = valor;
}

function mostrarCorrientes({ corrientes, energia }) {
  const aguaEntrada = corrientes["W-101"];
  const aguaSalida = corrientes["W-102"];
  const maltaEntrada = corrientes["M-101"];
  const maltaSalida = corrientes["M-102"];
  const temperaturaYMasa = ({ masaKg, temperaturaC }) => `${formato(masaKg)} kg · ${formato(temperaturaC, 1)} °C`;
  texto("flujo-agua-in", temperaturaYMasa(aguaEntrada));
  texto("flujo-agua-out", temperaturaYMasa(aguaSalida));
  texto("flujo-malta-in", temperaturaYMasa(maltaEntrada));
  texto("flujo-malta-out", temperaturaYMasa(maltaSalida));
  texto("flujo-agua-merma", `Merma de SO1 · ${formato(corrientes.Merma_SO1.masaKg)} kg`);
  texto("flujo-malta-merma", `Merma del molino · ${formato(corrientes.Merma_TA264D.masaKg)} kg`);
  texto("volumen-w102", `${formato(aguaSalida.volumenL)} L por lote`);
  const phMedido = aguaSalida.phMedido === null ? "medición pendiente" : `medido ${formato(aguaSalida.phMedido, 2)}`;
  texto("ph-w102", `pH objetivo ${formato(aguaSalida.phObjetivo, 2)} · ${phMedido}`);
  texto("secos-m102", `${formato(maltaSalida.materiaSecaKg)} kg secos`);
  texto("agua-m102", `${formato(maltaSalida.humedadKg)} kg de agua en la malta`);
  texto("energia-so1", `${formato(energia.calorSensibleSo1Mj)} MJ por lote`);
  texto("equiv-so1", `${formato(energia.equivalenteSensibleKwh)} kWh térmicos equivalentes`);
}

function renderizar() {
  const datos = Modulo100.calcular(leerEntradas());
  const errores = Object.values(datos.errores);
  for (const control of formulario.querySelectorAll("input, select")) {
    if (datos.errores[control.name]) control.setAttribute("aria-invalid", "true");
    else control.removeAttribute("aria-invalid");
  }
  resultado.hidden = errores.length > 0;
  cajaErrores.hidden = !errores.length;
  if (errores.length) {
    const lista = document.createElement("ul");
    for (const mensaje of errores) {
      const item = document.createElement("li");
      item.textContent = mensaje;
      lista.append(item);
    }
    cajaErrores.replaceChildren(lista);
    return;
  }
  mostrarCorrientes(datos);
  actualizarTablas(datos);
}

formulario.addEventListener("input", renderizar);
formulario.addEventListener("submit", event => event.preventDefault());
formulario.addEventListener("reset", event => {
  event.preventDefault();
  restaurarValores();
});

restaurarValores();
