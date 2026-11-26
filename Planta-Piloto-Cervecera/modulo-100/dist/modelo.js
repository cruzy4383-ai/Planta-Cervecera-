"use strict";

const Modulo100 = (() => {
  const MJ_POR_KWH = 3.6;
  const KJ_POR_MJ = 1000;

  const referencia = Object.freeze({
    id: "PILOTO-2024",
    cervezaEnvasadaL: 29.780,
    aguaEntradaKg: 39.880,
    aguaSalidaKg: 39.480,
    mermaSo1Kg: 0.400,
    maltaEntradaKg: 8.800,
    maltaSalidaKg: 8.800,
    mermaMolinoKg: 0,
    calorSensibleMj: 5.506,
    electricidadMoliendaKwh: 0.0273,
  });

  const entradasBase = Object.freeze({
    cantidadAgua: referencia.aguaEntradaKg,
    unidadAgua: "kg",
    maltaKg: referencia.maltaEntradaKg,
    aguaEntradaC: 20,
    aguaSalidaC: 53,
    maltaC: 20,
    mermaSo1Kg: referencia.mermaSo1Kg,
    densidadEntradaKgL: 0.997,
    densidadSalidaKgL: 0.987,
    cpAguaKjKgK: 4.184,
    humedadMaltaPct: 4,
    rendimientoMolinoPct: 100,
    potenciaMolinoKw: 0.164,
    tiempoMolinoH: 0.17,
    phObjetivo: 6,
    phMedido: null,
    electricidadSo1Kwh: null,
    otrosTerminosSo1Mj: null,
    electricidadMolinoKwh: null,
    energiaContabilizadaMolinoMj: null,
    toleranciaMasaKg: 0.002,
    toleranciaEnergiaMj: 0.001,
  });

  const campos = Object.freeze({
    cantidadAgua: { etiqueta: "Cantidad de agua", min: 0 },
    maltaKg: { etiqueta: "Carga de malta", min: 0 },
    aguaEntradaC: { etiqueta: "Temperatura inicial del agua", min: 0, max: 100, excluirMax: true },
    aguaSalidaC: { etiqueta: "Temperatura final del agua", min: 0, max: 100, excluirMax: true },
    maltaC: { etiqueta: "Temperatura de la malta", min: 0 },
    mermaSo1Kg: { etiqueta: "Merma de SO1", min: 0 },
    densidadEntradaKgL: { etiqueta: "Densidad inicial del agua", min: 0, excluirMin: true },
    densidadSalidaKgL: { etiqueta: "Densidad final del agua", min: 0, excluirMin: true },
    cpAguaKjKgK: { etiqueta: "Calor específico del agua", min: 0, excluirMin: true },
    humedadMaltaPct: { etiqueta: "Humedad de la malta", min: 0, max: 100 },
    rendimientoMolinoPct: { etiqueta: "Rendimiento del molino", min: 0, max: 100 },
    potenciaMolinoKw: { etiqueta: "Potencia del molino", min: 0 },
    tiempoMolinoH: { etiqueta: "Tiempo de molienda", min: 0 },
    phObjetivo: { etiqueta: "pH objetivo", min: 0, max: 14 },
    phMedido: { etiqueta: "pH medido", min: 0, max: 14, opcional: true },
    electricidadSo1Kwh: { etiqueta: "Electricidad medida en SO1", min: 0, opcional: true },
    otrosTerminosSo1Mj: { etiqueta: "Otros términos de energía de SO1", opcional: true },
    electricidadMolinoKwh: { etiqueta: "Electricidad medida en el molino", min: 0, opcional: true },
    energiaContabilizadaMolinoMj: { etiqueta: "Energía contabilizada del molino", opcional: true },
    toleranciaMasaKg: { etiqueta: "Tolerancia de masa", min: 0, excluirMin: true },
    toleranciaEnergiaMj: { etiqueta: "Tolerancia de energía", min: 0, excluirMin: true },
  });

  function validar(entradas) {
    const errores = {};
    for (const [id, campo] of Object.entries(campos)) {
      const valor = entradas[id];
      if (valor === null && campo.opcional) continue;

      if (!Number.isFinite(valor)) {
        errores[id] = `${campo.etiqueta}: introduce un número válido.`;
      } else if (valor < campo.min || (campo.excluirMin && valor === campo.min)) {
        const operador = campo.excluirMin ? "mayor que" : "mayor o igual a";
        errores[id] = `${campo.etiqueta}: usa un valor ${operador} ${campo.min}.`;
      } else if (valor > campo.max || (campo.excluirMax && valor === campo.max)) {
        const operador = campo.excluirMax ? "menor que" : "menor o igual a";
        errores[id] = `${campo.etiqueta}: usa un valor ${operador} ${campo.max}.`;
      }
    }

    if (!["kg", "L"].includes(entradas.unidadAgua)) {
      errores.unidadAgua = "La cantidad de agua debe expresarse en kg o L.";
    }
    if (!errores.aguaEntradaC && !errores.aguaSalidaC && entradas.aguaSalidaC < entradas.aguaEntradaC) {
      errores.aguaSalidaC = "La temperatura final debe ser mayor o igual a la inicial.";
    }
    return errores;
  }

  function balance(residual, tolerancia) {
    return {
      residual,
      tolerancia,
      cumple: residual === null ? null : Math.abs(residual) <= tolerancia,
    };
  }

  function comparar(calculado, esperado, tolerancia) {
    return { calculado, esperado, ...balance(calculado - esperado, tolerancia) };
  }

  function calcular(entradas) {
    const errores = validar(entradas);
    if (Object.keys(errores).length) return { errores };

    const masaAgua = entradas.unidadAgua === "L"
      ? entradas.cantidadAgua * entradas.densidadEntradaKgL
      : entradas.cantidadAgua;
    if (entradas.mermaSo1Kg > masaAgua) {
      return { errores: { mermaSo1Kg: "La merma de SO1 no puede superar la masa de agua cargada." } };
    }

    const humedadMalta = entradas.humedadMaltaPct / 100;
    const maltaEntrada = entradas.maltaKg;
    const maltaMolida = maltaEntrada * (entradas.rendimientoMolinoPct / 100);
    const mermaMolino = maltaEntrada - maltaMolida;
    const aguaAcondicionada = masaAgua - entradas.mermaSo1Kg;
    const volumenAguaEntrada = masaAgua / entradas.densidadEntradaKgL;
    const volumenAguaSalida = aguaAcondicionada / entradas.densidadSalidaKgL;
    const sensiblePorKgKj = entradas.cpAguaKjKgK * (entradas.aguaSalidaC - entradas.aguaEntradaC);
    const calorSensibleSo1Mj = masaAgua * sensiblePorKgKj / KJ_POR_MJ;
    const calorEnW102Mj = aguaAcondicionada * sensiblePorKgKj / KJ_POR_MJ;
    const calorEnMermaMj = entradas.mermaSo1Kg * sensiblePorKgKj / KJ_POR_MJ;
    const moliendaEstimadaKwh = entradas.potenciaMolinoKw * entradas.tiempoMolinoH;

    const masaResiduoSo1 = masaAgua - (aguaAcondicionada + entradas.mermaSo1Kg);
    const masaResiduoMolino = maltaEntrada - (maltaMolida + mermaMolino);
    const masaTotalEntradaKg = masaAgua + maltaEntrada;
    const masaTotalSalidaKg = aguaAcondicionada + maltaMolida + entradas.mermaSo1Kg + mermaMolino;
    const sensibleResidualMj = calorSensibleSo1Mj - (calorEnW102Mj + calorEnMermaMj);
    const fisicoSo1Mj = entradas.electricidadSo1Kwh === null || entradas.otrosTerminosSo1Mj === null
      ? null
      : entradas.electricidadSo1Kwh * MJ_POR_KWH - (calorSensibleSo1Mj + entradas.otrosTerminosSo1Mj);
    const fisicoMolinoMj = entradas.electricidadMolinoKwh === null || entradas.energiaContabilizadaMolinoMj === null
      ? null
      : entradas.electricidadMolinoKwh * MJ_POR_KWH - entradas.energiaContabilizadaMolinoMj;

    const fisicoTotalMj = fisicoSo1Mj === null || fisicoMolinoMj === null ? null : fisicoSo1Mj + fisicoMolinoMj;
    const magnitudes = [masaTotalEntradaKg, masaTotalSalidaKg, volumenAguaEntrada, volumenAguaSalida,
      calorSensibleSo1Mj, moliendaEstimadaKwh, fisicoSo1Mj, fisicoMolinoMj, fisicoTotalMj];
    if (magnitudes.some(valor => valor !== null && !Number.isFinite(valor))) {
      return { errores: { escala: "Las cantidades exceden el rango de cálculo. Revisa los valores introducidos." } };
    }

    const tolM = entradas.toleranciaMasaKg;
    const tolE = entradas.toleranciaEnergiaMj;
    const fisicoTotal = balance(fisicoTotalMj, tolE);
    if (fisicoTotalMj !== null) {
      fisicoTotal.cumple = fisicoTotal.cumple && Math.abs(fisicoSo1Mj) <= tolE && Math.abs(fisicoMolinoMj) <= tolE;
    }

    return {
      errores: {},
      masa: { entradaKg: masaTotalEntradaKg, salidaKg: masaTotalSalidaKg },
      corrientes: {
        "W-101": { masaKg: masaAgua, volumenL: volumenAguaEntrada, temperaturaC: entradas.aguaEntradaC },
        "W-102": { masaKg: aguaAcondicionada, volumenL: volumenAguaSalida, temperaturaC: entradas.aguaSalidaC, phMedido: entradas.phMedido, phObjetivo: entradas.phObjetivo },
        "M-101": { masaKg: maltaEntrada, temperaturaC: entradas.maltaC, materiaSecaKg: maltaEntrada * (1 - humedadMalta), humedadKg: maltaEntrada * humedadMalta },
        "M-102": { masaKg: maltaMolida, temperaturaC: entradas.maltaC, materiaSecaKg: maltaMolida * (1 - humedadMalta), humedadKg: maltaMolida * humedadMalta },
        "Merma_SO1": { masaKg: entradas.mermaSo1Kg },
        "Merma_TA264D": { masaKg: mermaMolino, materiaSecaKg: mermaMolino * (1 - humedadMalta), humedadKg: mermaMolino * humedadMalta },
      },
      energia: {
        calorSensibleSo1Mj,
        equivalenteSensibleKwh: calorSensibleSo1Mj / MJ_POR_KWH,
        calorEnW102Mj,
        calorEnMermaMj,
        moliendaEstimadaKwh,
      },
      cierres: {
        masaSo1: balance(masaResiduoSo1, tolM),
        masaMolino: balance(masaResiduoMolino, tolM),
        masaTotal: balance(masaTotalEntradaKg - masaTotalSalidaKg, tolM),
        sensibleSo1: balance(sensibleResidualMj, tolE),
        fisicoSo1: balance(fisicoSo1Mj, tolE),
        fisicoMolino: balance(fisicoMolinoMj, tolE),
        fisicoTotal,
      },
      comparaciones: {
        aguaEntradaKg: comparar(masaAgua, referencia.aguaEntradaKg, tolM),
        aguaSalidaKg: comparar(aguaAcondicionada, referencia.aguaSalidaKg, tolM),
        mermaSo1Kg: comparar(entradas.mermaSo1Kg, referencia.mermaSo1Kg, tolM),
        maltaEntradaKg: comparar(maltaEntrada, referencia.maltaEntradaKg, tolM),
        maltaSalidaKg: comparar(maltaMolida, referencia.maltaSalidaKg, tolM),
        mermaMolinoKg: comparar(mermaMolino, referencia.mermaMolinoKg, tolM),
        calorSensibleMj: comparar(calorSensibleSo1Mj, referencia.calorSensibleMj, tolE),
        electricidadMoliendaKwh: comparar(moliendaEstimadaKwh, referencia.electricidadMoliendaKwh, tolE / MJ_POR_KWH),
      },
    };
  }

  return { entradasBase, referencia, campos, calcular };
})();

if (typeof module !== "undefined") module.exports = Modulo100;
