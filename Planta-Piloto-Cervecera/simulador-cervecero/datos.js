"use strict";

const DatosPlanta = (() => {
  const piloto = Object.freeze({
    id: "PILOTO-2024",
    cervezaL: 29.780,
    aguaInicialKg: 39.880,
    maltaKg: 8.800,
    empasteKg: 48.280,
    mermaMaceracionKg: 0.625,
    maceradoKg: 47.655,
    lavadoKg: 3.920,
    bagazoKg: 9.159,
    mermaFiltroKg: 1.528,
    mostoDulceKg: 40.888,
    lupuloKg: 0.02497,
    vaporKg: 3.69882,
    mostoCalienteKg: 37.21415,
    inoculoKg: 0.63827,
    levaduraKg: 0.040,
    co2InyectadoKg: 0.07454,
    trubFrioKg: 5.76349,
    trubSecoKg: 0.5090281,
    mermaFriaConjuntaKg: 1.57941,
    cervezaKg: 30.58406,
    cervezaAbv: 5.692,
    cervezaIbu: 21.6,
    totalKg: 53.33778,
    electricidadKwh: 397.43,
  });

  // Unidades SI por lote. Los valores son fracciones/coeficientes de calibración,
  // salvo las cargas explícitas. La bitácora identifica el origen de cada grupo.
  const extraccionPotencialPct = 100 * 226.94 / (295.50 * 0.96);
  const conversionMaceradoPct = 100 * 225.67 / 226.94;
  const recuperacionFiltroPct = 87.29;
  const extractoFermentablePct = 65;
  const conversionFermentablePct = 85;
  const extractoPilotoKg = piloto.maltaKg * 0.96 * (extraccionPotencialPct / 100) *
    (conversionMaceradoPct / 100) * (piloto.maceradoKg / piloto.empasteKg) * (recuperacionFiltroPct / 100);
  const co2PilotoModeloKg = extractoPilotoKg * (extractoFermentablePct / 100) * (conversionFermentablePct / 100) * 0.489;

  // Cada campo define etiqueta, unidad, valor inicial y límites.
  // El máximo se omite en magnitudes cuya capacidad física aún no se conoce.
  const campos = {
    M200: {
      mermaPct: ["Merma del empaste", "% de carga", 100 * piloto.mermaMaceracionKg / piloto.empasteKg, 0, 100],
      temperaturaC: ["Temperatura final de maceración", "°C", 70, 0, 99],
      cpMalta: ["Cp de sólidos de malta", "kJ/(kg·K)", 1.674, 0.001],
      potencialPct: ["Potencial de extracto sobre malta seca", "% m/m", extraccionPotencialPct, 0, 100],
      conversionPct: ["Conversión aparente del potencial", "%", conversionMaceradoPct, 0, 100],
      potenciaKw: ["Potencia eléctrica histórica", "kW", 6.25, 0],
      usoH: ["Tiempo de uso eléctrico", "h", 1.93, 0],
    },
    M300: {
      lavadoKg: ["Agua de lavado W-301", "kg", piloto.lavadoKg, 0],
      lavadoC: ["Temperatura del agua de lavado", "°C", 75, 0, 99],
      caidaFiltroC: ["Descenso térmico ajustado en el filtro", "K", 5, 0],
      mermaFiltroPct: ["Merma de filtración", "% de carga", 100 * piloto.mermaFiltroKg / (piloto.maceradoKg + piloto.lavadoKg), 0, 100],
      bagazoPct: ["Bagazo húmedo", "% de carga", 100 * piloto.bagazoKg / (piloto.maceradoKg + piloto.lavadoKg), 0, 100],
      recuperacionPct: ["Recuperación de extracto en el filtro", "%", recuperacionFiltroPct, 0, 100],
      lupuloKg: ["Lúpulo H-301", "kg", piloto.lupuloKg, 0],
      alfaAcidosPct: ["Alfa-ácidos del lúpulo", "% m/m", 8, 0, 100],
      hervorC: ["Temperatura de hervor", "°C", 92, 0, 100],
      hervorMin: ["Duración del hervor", "min", 60, 0],
      evaporacionPctHora: ["Evaporación del mosto dulce", "%/h", 100 * piloto.vaporKg / piloto.mostoDulceKg, 0, 100],
      calorLatente: ["Calor latente de vaporización", "kJ/kg", 2270, 0],
      trubCalienteKg: ["Trub caliente separado TR-301", "kg", 0, 0],
      sgMedio: ["Densidad relativa media de hervor para IBU", "SG", null, 1, 2],
      potenciaKw: ["Potencia eléctrica histórica", "kW", 6.25, 0],
      usoH: ["Tiempo de uso eléctrico", "h", 1.42, 0],
    },
    M400: {
      salidaFrioC: ["Temperatura de salida del enfriamiento", "°C", 20, 0, 99],
      fermentacionC: ["Temperatura de fermentación", "°C", 17, 0, 99],
      retencionPct: ["Retención en enfriamiento o trasiego", "% de mosto", 0, 0, 100],
      aguaInoculoKg: ["Agua del inóculo", "kg", piloto.inoculoKg - piloto.levaduraKg, 0],
      levaduraKg: ["Levadura E-02", "kg", piloto.levaduraKg, 0],
      oxigenoPpm: ["Oxígeno disuelto E-03 registrado", "ppm m/m", 0, 0, 100],
      fermentablePct: ["Fracción fermentable del extracto", "%", extractoFermentablePct, 0, 100],
      conversionPct: ["Conversión de la fracción fermentable", "%", conversionFermentablePct, 0, 100],
      purgaKg: ["Purga separada S-03", "kg", 0, 0],
      calorFermentacion: ["Calor de fermentación por kg convertido", "kJ/kg", null, 0],
      potenciaKw: ["Potencia eléctrica histórica", "kW", 5.34, 0],
      usoEnfriamientoH: ["Uso eléctrico de pre-fermentación", "h", 0.5, 0],
      usoFermentacionH: ["Uso eléctrico de fermentación", "h", 20, 0],
    },
    M500: {
      maduracionC: ["Temperatura de maduración", "°C", 4, 0, 99],
      trubKg: ["Trub húmedo de maduración", "kg", piloto.trubFrioKg, 0],
      trubSecoPct: ["Materia seca del trub", "% m/m", 100 * piloto.trubSecoKg / piloto.trubFrioKg, 0, 100],
      otrasMermasKg: ["Merma de envasado y retenciones ajustada", "kg", piloto.mermaFriaConjuntaKg - co2PilotoModeloKg, 0],
      sacarosaKg: ["Sacarosa para refermentación", "kg", 0, 0],
      conversionSacarosaPct: ["Sacarosa añadida que reacciona", "%", 100, 0, 100],
      co2Kg: ["CO₂ externo para presurización", "kg", piloto.co2InyectadoKg, 0],
      retencionCo2Pct: ["CO₂ retenido durante gasificación", "%", 100, 0, 100],
      henryGLKpa: ["Coeficiente de Henry a la temperatura de maduración", "g/(L·kPa)", null, 0],
      presionParcialCo2Kpa: ["Presión parcial absoluta de CO₂", "kPa", null, 0],
      densidadKgL: ["Densidad de cerveza para calcular volumen", "kg/L", 1.027, 0.001, 2],
      potenciaKw: ["Potencia eléctrica histórica", "kW", 5.34, 0],
      usoMaduracionH: ["Uso eléctrico de maduración", "h", 14, 0],
      usoGasificacionH: ["Uso eléctrico de gasificación", "h", 36, 0],
    },
    CIP: {
      alcalinoKg: ["Solución alcalina fresca", "kg", null, 0],
      acidoKg: ["Solución ácida fresca", "kg", null, 0],
      sanitizanteKg: ["Solución sanitizante fresca", "kg", null, 0],
      enjuagueKg: ["Agua de enjuague", "kg", null, 0],
      efluenteKg: ["Efluente al drenaje", "kg", null, 0],
      retencionKg: ["Retención o acumulación de solución", "kg", null, 0],
      energiaEntradaMj: ["Energía de entrada del ciclo", "MJ", null, 0],
      energiaSalidaMj: ["Energía de salida y acumulación del ciclo", "MJ", null, 0],
    },
  };

  const estado = (titulo, equipo, resumen) => ({ titulo, equipo, resumen });
  const modulos = {
    M100: estado("Agua y molienda", "SO1 · TA264D", "Precalentamiento del agua y preparación de la malta."),
    M200: estado("Maceración", "SO2", "Empaste y perfil piloto de 50, 60 y 70 °C. La conversión aparente y el calor específico de la malta son estimaciones."),
    M300: estado("Filtrado y hervor", "SO3 · retorno a SO2", "El filtro separa bagazo húmedo. El mosto dulce vuelve a SO2. La separación caliente de trub es opcional en el modelo."),
    M400: estado("Fermentación", "SO4 / SO5 / SO6", "Enfriamiento, aireación e inoculación. La cerveza verde pasa como estado calculado al siguiente paso del mismo fermentador."),
    M500: estado("Maduración y envasado", "Fermentador · envasado", "Maduración, gasificación, trub y envasado. La limpieza CIP se contabiliza como servicio por ciclo."),
  };

  const electricidadPilotoKwh = { M100: 0.0273, M200: 12.0833, M300: 8.8542, M400: 109.47, M500: 267 };

  const parametrosBase = Object.fromEntries(Object.entries(campos).map(([id, grupo]) => [id,
    Object.fromEntries(Object.entries(grupo).map(([clave, [, , valor]]) => [clave, valor])),
  ]));

  return { piloto, campos, parametrosBase, modulos, electricidadPilotoKwh };
})();

if (typeof module !== "undefined") module.exports = DatosPlanta;
