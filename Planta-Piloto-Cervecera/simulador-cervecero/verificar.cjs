"use strict";

const assert = require("node:assert/strict");
const planta = require("./modelo-planta.js");
const { piloto } = require("./datos.js");
const plan = require("./planificacion.js");

function cercano(actual, esperado, tolerancia = 1e-9) {
  assert.ok(Math.abs(actual - esperado) <= tolerancia, `${actual} frente a ${esperado}`);
}

function simular(entradas) {
  const r = planta.calcular(entradas);
  assert.equal(r.error, null, r.error?.mensaje);
  assert.deepEqual(r.modulos.map(m => m.id), ["M100", "M200", "M300", "M400", "M500"]);
  for (const reporte of [...r.modulos, ...r.tramos]) assert.equal(reporte.masa.cumple, true);
  for (const m of r.modulos) {
    for (const paso of m.pasos ?? []) assert.equal(paso.balance.cumple, true);
  }
  for (let i = 0; i < r.modulos.length - 1; i++) {
    for (const [j, corriente] of r.modulos[i].producto.entries()) {
      assert.strictEqual(corriente, r.modulos[i + 1].entradas[j], `Corriente compartida: ${corriente.id}`);
    }
  }
  return r;
}

const final = r => r.modulos[4].producto[0];
const base = simular();
cercano(base.modulos[1].producto[0].masaKg, piloto.maceradoKg);
cercano(base.modulos[2].internas[0].masaKg, piloto.mostoDulceKg);
cercano(base.modulos[2].producto[0].masaKg, piloto.mostoCalienteKg);
cercano(base.tramos.at(-1).masa.entradaKg, piloto.totalKg);
cercano(base.tramos.at(-1).masa.salidaKg, piloto.totalKg);
cercano(final(base).masaKg, piloto.cervezaKg);
cercano(final(base).volumenL, piloto.cervezaL);
assert.equal(base.tramos.at(-1).fisico.cumple, null);
assert.equal(base.cip.cumple, null);
assert.equal(final(base).ibu, null);

const agua = simular({ M100: { cantidadAgua: piloto.aguaInicialKg + 1 } });
for (const [i, m] of agua.modulos.entries()) assert.ok(m.producto[0].masaKg > base.modulos[i].producto[0].masaKg);
cercano(agua.modulos[1].producto[0].masaKg, 48.642054681, 1e-8);
cercano(agua.modulos[2].internas[0].masaKg, 41.670524320, 1e-8);
cercano(final(agua).volumenL, 30.473023776, 1e-8);

const termica = simular({ M100: { aguaSalidaC: 56 }, M200: { temperaturaC: 72 } });
assert.equal(termica.modulos[1].entradas[0].temperaturaC, 56);
assert.equal(termica.modulos[2].entradas[0].temperaturaC, 72);
assert.ok(termica.modulos[1].indicadores[0].valor > base.modulos[1].indicadores[0].valor);
assert.ok(termica.modulos[2].internas[0].temperaturaC > base.modulos[2].internas[0].temperaturaC);

const malta = simular({ M100: { maltaKg: 9.1, humedadMaltaPct: 4.2 } });
assert.ok(malta.modulos[2].producto[0].composicion.extracto > base.modulos[2].producto[0].composicion.extracto);
assert.ok(final(malta).composicion.etanol > final(base).composicion.etanol);

const carbonatada = simular({ M300: { sgMedio: 1.057 }, M400: { oxigenoPpm: 10 },
  M500: { sacarosaKg: 0.3, henryGLKpa: 0.006, presionParcialCo2Kpa: 100 } });
assert.ok(final(carbonatada).ibu > 0);
cercano(final(carbonatada).carbonatacionGL, 0.6);
assert.ok(final(carbonatada).composicion.etanol > final(base).composicion.etanol);
assert.ok(carbonatada.modulos[4].laterales.find(c => c.id === "G-502").masaKg > 0);

const medida = { M100: { electricidadSo1Kwh: 2, otrosTerminosSo1Mj: 7.2 - 5.50631136, electricidadMolinoKwh: .03, energiaContabilizadaMolinoMj: .108 },
  energia: { M200: { entradaMj: 10, salidaMj: 10 }, M300: { entradaMj: 12, salidaMj: 12 },
    M400: { entradaMj: 20, salidaMj: 20 }, M500: { entradaMj: 30, salidaMj: 30 } },
  CIP: { alcalinoKg: 1, acidoKg: 2, sanitizanteKg: 3, enjuagueKg: 4, efluenteKg: 9, retencionKg: 1, energiaEntradaMj: 12, energiaSalidaMj: 12 } };
const conDatos = simular(medida);
assert.equal(conDatos.tramos.at(-1).fisico.cumple, true);
assert.equal(conDatos.cip.cumple, true);
assert.equal(conDatos.cip.energia.cumple, true);
cercano(conDatos.tramos.at(-1).masa.entradaKg, piloto.totalKg);
medida.energia.M200.entradaMj += 0.1;
medida.energia.M300.salidaMj += 0.1;
const compensada = simular(medida);
cercano(compensada.tramos.at(-1).fisico.residual, 0);
assert.equal(compensada.tramos.at(-1).fisico.cumple, false);

const invalido = planta.calcular({ M300: { bagazoPct: 100 } });
assert.equal(invalido.error.modulo, "M300");
assert.deepEqual(invalido.modulos.map(m => m.id), ["M100", "M200"]);
assert.equal(invalido.tramos.at(-1).hasta, "M200");

for (const esperado of base.modulos) {
  const aislado = planta.calcularModulo(esperado.id);
  assert.equal(aislado.error, null);
  assert.deepEqual(aislado.modulos.map(m => m.id), [esperado.id]);
  for (const [i, c] of aislado.modulos[0].producto.entries()) cercano(c.masaKg, esperado.producto[i].masaKg);
}
const solo500 = planta.calcularModulo("M500", {
  M300: { bagazoPct: 100 }, aislado: { M500: { "S-01": { agua: 32.997101251102077 } } },
});
assert.equal(solo500.error, null);
cercano(solo500.modulos[0].producto[0].masaKg, piloto.cervezaKg + 1);
assert.equal(planta.calcularModulo("M300", { aislado: { M300: { "S-201": { cpKjKgK: null } } } }).error.modulo, "M300");

const parcial = plan.calcular();
assert.equal(parcial.programado, false);
assert.equal(parcial.faltantes.length, 16);
assert.equal(parcial.secuencia.find(b => b.id === "hervir").fases.at(-1).minutos, 60);
assert.match(plan.calcular({ lotes: 0 }).error, /lotes/);

const ejemplo = plan.demostracion();
const programa = plan.calcular(ejemplo);
assert.equal(programa.programado, true);
assert.equal(programa.operaciones.length, 16);
assert.ok(programa.operaciones.some(o => o.esperaMin > 0 && o.causas.includes("Calor")));
assert.ok(programa.operaciones.some(o => o.esperaMin > 0 && o.causas.includes("SO4")));
assert.ok(programa.operaciones.some(o => o.fases.some(f => f.tipo === "limpieza")));
for (const lote of [1, 2]) {
  const delLote = programa.operaciones.filter(o => o.lote === lote);
  const frio = delLote.find(o => o.id === "frio");
  const hervor = delLote.find(o => o.id === "hervir");
  const limpieza = delLote.find(o => o.id === "limpieza");
  cercano(hervor.fin, frio.inicio);
  assert.ok(limpieza.inicio >= frio.fases[0].fin);
  assert.ok(frio.fases.filter(f => f.tipo === "llenado" || f.tipo === "vaciado").length >= 2);
}
const anterior = programa.operaciones.find(o => o.id === "frio" && o.lote === 1);
const siguiente = programa.operaciones.find(o => o.id === "frio" && o.lote === 2);
assert.ok(anterior.fin <= siguiente.inicio);
const libres = plan.calcular({ ...ejemplo, fermentadores: 2, cupoCalor: null, cupoFrio: null });
assert.ok(libres.fin < programa.fin);
assert.ok(libres.operaciones.every(o => o.causas.every(c => !["Frío", "Calor"].includes(c))));
const hervorEditado = plan.calcular(ejemplo, { molerMin: 12, hervorMin: 65 });
const hervor = hervorEditado.operaciones.find(o => o.id === "hervir");
cercano(hervor.fases.at(-1).fin - hervor.fases.at(-1).inicio, 65);
console.log("Verificados los balances, el acoplamiento, los cinco modos aislados y la programación con esperas y recursos compartidos.");
