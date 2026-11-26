"use strict";

const PlantaCervecera = ((motor100, datos) => {
  const fraccion = porcentaje => porcentaje / 100;
  const sumar = valores => valores.reduce((a, b) => a + b, 0);
  const especies = ["agua", "extracto", "solidos", "etanol", "co2", "oxigeno"];
  const piloto = datos.piloto;

  function exigir(condicion, mensaje) {
    if (!condicion) throw new RangeError(mensaje);
  }

  function componentes(valores) {
    return Object.fromEntries(especies.map(id => [id, valores[id] ?? 0]));
  }

  function flujo(id, nombre, temperaturaC, valores, propiedades = {}) {
    const composicion = componentes(valores);
    for (const cantidad of Object.values(composicion)) {
      exigir(Number.isFinite(cantidad) && cantidad >= 0, `Composición no válida en ${id}. Revisa las cargas y los repartos.`);
    }
    const masaKg = sumar(Object.values(composicion));
    exigir(Number.isFinite(masaKg), `La masa de ${id} excede el rango de cálculo.`);
    const densidad = propiedades.densidadKgL ?? null;
    const volumenL = densidad === null ? null : masaKg / densidad;
    const amargorMg = propiedades.amargorMg ?? null;
    const licorKg = masaKg - composicion.solidos;
    return {
      id, nombre, temperaturaC, masaKg, composicion, volumenL, ...propiedades,
      extractoPct: licorKg > 0 ? 100 * composicion.extracto / licorKg : null,
      abv: volumenL > 0 ? 100 * composicion.etanol / 0.78924 / volumenL : null,
      carbonatacionGL: volumenL > 0 ? 1000 * composicion.co2 / volumenL : null,
      ibu: volumenL > 0 && amargorMg !== null ? amargorMg / volumenL : null,
    };
  }

  function combinar(...corrientes) {
    return Object.fromEntries(especies.map(id => [id, sumar(corrientes.map(c => c.composicion[id]))]));
  }

  function repartir(composicion, masaSeparadaKg, descripcion) {
    const total = sumar(Object.values(composicion));
    exigir(masaSeparadaKg >= 0 && masaSeparadaKg <= total, `${descripcion} supera el material disponible.`);
    const proporcion = total === 0 ? 0 : masaSeparadaKg / total;
    const retiro = Object.fromEntries(especies.map(id => [id, composicion[id] * proporcion]));
    const remanente = Object.fromEntries(especies.map(id => [id, composicion[id] - retiro[id]]));
    return { retiro, remanente, proporcion };
  }

  function comprobar(residual, tolerancia) {
    return { residual, tolerancia, cumple: residual === null ? null : Math.abs(residual) <= tolerancia };
  }

  function balanceMasa(entradas, salidas, tolerancia) {
    const entradaKg = sumar(entradas.map(c => c.masaKg));
    const salidaKg = sumar(salidas.map(c => c.masaKg));
    exigir(Number.isFinite(entradaKg) && Number.isFinite(salidaKg), "La masa rebasa el rango de cálculo.");
    return { entradaKg, salidaKg, ...comprobar(entradaKg - salidaKg, tolerancia) };
  }

  function comparar(nombre, calculado, esperado, unidad, fuente, tolerancia = null) {
    exigir(calculado === null || Number.isFinite(calculado), `Resultado fuera del rango de cálculo en ${nombre}.`);
    const delta = calculado === null ? null : calculado - esperado;
    return { nombre, calculado, esperado, unidad, fuente, delta,
      cumple: delta === null || tolerancia === null ? null : Math.abs(delta) <= tolerancia };
  }

  function energia(id, cargas, electricidadKwh, tolEnergia, medido) {
    for (const carga of cargas) exigir(Number.isFinite(carga.mj), `Carga térmica fuera del rango de cálculo en ${id}.`);
    const tolKwh = tolEnergia / 3.6;
    const referencia = datos.electricidadPilotoKwh[id];
    const contraste = comparar("Electricidad estimada", electricidadKwh, referencia, "kWh", "T, tabla 6", tolKwh);
    const { entradaMj = null, salidaMj = null } = medido ?? {};
    for (const valor of [entradaMj, salidaMj]) {
      exigir(valor === null || (Number.isFinite(valor) && valor >= 0), "Las magnitudes de energía deben ser números no negativos en MJ.");
    }
    const residual = entradaMj === null || salidaMj === null ? null : entradaMj - salidaMj;
    return { cargas, electricidadKwh, contraste, fisico: comprobar(residual, tolEnergia) };
  }

  function paso(nombre, entradas, salidas, tol) {
    return { nombre, balance: balanceMasa(entradas, salidas, tol) };
  }

  function validarParametros(id, p) {
    for (const [clave, [nombre, unidad, inicial, min, max]] of Object.entries(datos.campos[id])) {
      const valor = p[clave];
      if (valor === null && inicial === null) continue;
      const rango = max === undefined ? `≥ ${min}` : `entre ${min} y ${max}`;
      exigir(Number.isFinite(valor) && valor >= min && !(valor > max), `${nombre} debe estar ${rango} ${unidad}.`);
    }
  }

  function macerar(agua, malta, p, cpAgua, tol) {
    const mezclaKg = agua.masaKg + malta.masaKg;
    const aguaMezclaKg = agua.composicion.agua + malta.composicion.agua;
    const secaKg = malta.composicion.solidos;
    const capacidadAgua = agua.masaKg * cpAgua;
    const capacidadMalta = secaKg * p.cpMalta + malta.composicion.agua * cpAgua;
    const capacidadKjK = capacidadAgua + capacidadMalta;
    exigir(capacidadKjK > 0 && Number.isFinite(capacidadKjK), "Introduce una carga de agua o malta que permita calcular el empaste.");
    const mezclaC = (capacidadAgua * agua.temperaturaC + capacidadMalta * malta.temperaturaC) / capacidadKjK;
    exigir(p.temperaturaC >= mezclaC, "La temperatura de maceración debe ser al menos la temperatura calculada del empaste.");
    const extractoKg = secaKg * fraccion(p.potencialPct) * fraccion(p.conversionPct);
    const reparto = repartir(componentes({ agua: aguaMezclaKg, extracto: extractoKg, solidos: secaKg - extractoKg }),
      mezclaKg * fraccion(p.mermaPct), "La merma de maceración");
    const merma = flujo("P-201", "Merma de maceración", null, reparto.retiro);
    const macerado = flujo("S-201", "Macerado completo", p.temperaturaC, reparto.remanente, {
      cpKjKgK: capacidadKjK / mezclaKg,
    });
    return {
      entradas: [agua, malta], producto: [macerado], laterales: [merma],
      cargas: [{ nombre: "Calor sensible del empaste", mj: capacidadKjK * (p.temperaturaC - mezclaC) / 1000 }],
      electricidadKwh: p.potenciaKw * p.usoH,
      indicadores: [{ nombre: "Temperatura de empaste", valor: mezclaC, unidad: "°C" },
        { nombre: "Extracto transferido en S-201", valor: macerado.composicion.extracto, unidad: "kg" }],
      referencias: [
        comparar("Empaste", mezclaKg, piloto.empasteKg, "kg", "T, tabla 2", tol),
        comparar("Merma de SO2", merma.masaKg, piloto.mermaMaceracionKg, "kg", "T, tabla 2", tol),
        comparar("Macerado S-201", macerado.masaKg, piloto.maceradoKg, "kg", "T, tabla 2", tol),
        comparar("Temperatura de empaste frente a consigna virtual", mezclaC, 50.15, "°C", "M, §3"),
      ],
    };
  }

  function filtrarYHervir(macerado, p, cpAgua, aguaInicialC, tol) {
    const lavado = flujo("W-301", "Agua de lavado", p.lavadoC, { agua: p.lavadoKg });
    const carga = combinar(macerado, lavado);
    const cargaKg = macerado.masaKg + lavado.masaKg;
    const bagazoKg = cargaKg * fraccion(p.bagazoPct);
    const perdidaKg = cargaKg * fraccion(p.mermaFiltroPct);
    const mostoDulceKg = cargaKg - bagazoKg - perdidaKg;
    const mostoExtracto = carga.extracto * fraccion(p.recuperacionPct);
    const licorBagazo = bagazoKg - carga.solidos;
    const retencionKg = licorBagazo + perdidaKg;
    const extractoRetenido = carga.extracto - mostoExtracto;
    exigir(cargaKg > 0 && mostoDulceKg > 0 && licorBagazo >= 0 && mostoDulceKg >= mostoExtracto && retencionKg >= extractoRetenido,
      "El reparto en filtro no admite los sólidos o el extracto disponible. Ajusta fracciones, merma o agua de lavado.");
    const extractoBagazo = retencionKg > 0 ? extractoRetenido * (licorBagazo / retencionKg) : 0;
    const extractoPerdido = extractoRetenido - extractoBagazo;
    const capacidadMacerado = macerado.cpKjKgK * macerado.masaKg;
    const capacidadLavado = cpAgua * lavado.masaKg;
    const mezclaC = (capacidadMacerado * macerado.temperaturaC + capacidadLavado * lavado.temperaturaC) / (capacidadMacerado + capacidadLavado);
    const filtradoC = mezclaC - p.caidaFiltroC;
    exigir(filtradoC >= 0 && p.hervorC >= filtradoC && p.lavadoC >= aguaInicialC,
      "Revisa las consignas de lavado, filtrado y hervor. El lavado caliente requiere una consigna al menos igual a la temperatura del agua de red.");

    const bagazo = flujo("B-301", "Bagazo húmedo", filtradoC,
      { agua: licorBagazo - extractoBagazo, extracto: extractoBagazo, solidos: carga.solidos });
    const perdida = flujo("P-301", "Merma de filtración", filtradoC,
      { agua: perdidaKg - extractoPerdido, extracto: extractoPerdido });
    const dulce = flujo("S-303", "Mosto dulce de SO3 a SO2", filtradoC,
      { agua: mostoDulceKg - mostoExtracto, extracto: mostoExtracto });
    const lupulo = flujo("H-301", "Lúpulo", 20, { solidos: p.lupuloKg });
    const evaporadoKg = dulce.masaKg * fraccion(p.evaporacionPctHora) * (p.hervorMin / 60);
    exigir(evaporadoKg < dulce.composicion.agua, "El hervor evaporaría toda el agua disponible. Reduce tiempo o tasa de evaporación.");
    const vapor = flujo("V-301", "Vapor de agua", p.hervorC, { agua: evaporadoKg });
    const cocidoComp = combinar(dulce, lupulo);
    cocidoComp.agua -= evaporadoKg;
    const utilizacion = p.sgMedio === null ? null
      : 1.65 * 0.000125 ** (p.sgMedio - 1) * (1 - Math.exp(-0.04 * p.hervorMin)) / 4.15;
    const amargorMg = utilizacion === null ? null : p.lupuloKg * fraccion(p.alfaAcidosPct) * 1e6 * utilizacion;
    const cocido = flujo("S-305", "Mosto cocido", p.hervorC, cocidoComp, { amargorMg });
    const separacion = repartir(cocido.composicion, p.trubCalienteKg, "El trub caliente");
    const trub = flujo("TR-301", "Trub caliente opcional", p.hervorC, separacion.retiro);
    const claro = flujo("S-306", "Mosto lupulado a bloque frío", p.hervorC, separacion.remanente, {
      amargorMg: escalarTrazador(amargorMg, separacion.proporcion),
    });
    exigir(claro.masaKg > 0, "La separación caliente debe dejar mosto para el bloque frío.");
    return {
      entradas: [macerado, lavado, lupulo], producto: [claro], laterales: [bagazo, perdida, vapor, trub],
      internas: [dulce, cocido],
      pasos: [paso("Filtración y lavado", [macerado, lavado], [dulce, bagazo, perdida], tol),
        paso("Hervor y lupulación", [dulce, lupulo], [cocido, vapor], tol),
        paso("Separación caliente", [cocido], [claro, trub], tol)],
      cargas: [
        { nombre: "Agua de lavado calentada en SO1", mj: lavado.masaKg * cpAgua * (lavado.temperaturaC - aguaInicialC) / 1000 },
        { nombre: "Descenso sensible estimado en filtro", mj: -(capacidadMacerado + capacidadLavado) * p.caidaFiltroC / 1000 },
        { nombre: "Calor sensible de mosto hasta hervor", mj: dulce.masaKg * cpMosto(dulce, cpAgua) * (p.hervorC - dulce.temperaturaC) / 1000 },
        { nombre: "Calor latente de evaporación", mj: vapor.masaKg * p.calorLatente / 1000 },
      ],
      electricidadKwh: p.potenciaKw * p.usoH,
      indicadores: [{ nombre: "Extracto del mosto antes del hervor", valor: dulce.extractoPct, unidad: "% m/m" },
        { nombre: "Extracto del mosto lupulado", valor: claro.extractoPct, unidad: "% m/m" }],
      referencias: [
        comparar("Bagazo húmedo", bagazo.masaKg, piloto.bagazoKg, "kg", "T, tabla 2", tol),
        comparar("Merma de filtrado", perdida.masaKg, piloto.mermaFiltroKg, "kg", "T, tabla 2", tol),
        comparar("Mosto dulce S-303", dulce.masaKg, piloto.mostoDulceKg, "kg", "T, tabla 2", tol),
        comparar("Evaporación", vapor.masaKg, piloto.vaporKg, "kg", "T, tabla 5", tol),
        comparar("Mosto lupulado S-306", claro.masaKg, piloto.mostoCalienteKg, "kg", "T, tablas 3 y 5", tol),
      ],
    };
  }

  function cpMosto(corriente, cpAgua) {
    // Aproximación de la ec. 4 de T, con extracto análogo al °Brix.
    return cpAgua * (1 - 0.8 * fraccion(corriente.extractoPct ?? 0));
  }

  function escalarTrazador(amargorMg, retiro) {
    return amargorMg === null ? null : amargorMg * (1 - retiro);
  }

  function enfriarYFermentar(mosto, p, cpAgua, tol) {
    exigir(p.salidaFrioC <= mosto.temperaturaC && p.fermentacionC <= p.salidaFrioC,
      "El enfriamiento y la fermentación deben usar temperaturas sucesivamente menores o iguales.");
    const retencion = repartir(mosto.composicion, mosto.masaKg * fraccion(p.retencionPct), "La retención en frío");
    const perdida = flujo("S-04", "Retención en enfriamiento", p.salidaFrioC, retencion.retiro);
    const frio = flujo("S-401", "Mosto tras enfriamiento", p.salidaFrioC, retencion.remanente, {
      amargorMg: escalarTrazador(mosto.amargorMg, retencion.proporcion),
    });
    exigir(frio.masaKg > 0, "La retención debe dejar mosto disponible para fermentar.");
    const aguaInoculo = flujo("W-402", "Agua de hidratación del inóculo", 20, { agua: p.aguaInoculoKg });
    const levadura = flujo("E-02", "Levadura Ale", 20, { solidos: p.levaduraKg });
    const oxigeno = flujo("E-03", "Oxígeno transferido al líquido", null, { oxigeno: frio.masaKg * p.oxigenoPpm / 1e6 });
    const sustrato = flujo("S-402", "Mosto e inóculo", p.salidaFrioC, combinar(frio, aguaInoculo, levadura, oxigeno));
    const convertido = sustrato.composicion.extracto * fraccion(p.fermentablePct) * fraccion(p.conversionPct);
    const venteo = flujo("S-02", "CO₂ venteado en fermentación", p.fermentacionC, { co2: convertido * 0.489 });
    const fermentado = { ...sustrato.composicion };
    fermentado.extracto -= convertido;
    fermentado.etanol += convertido * 0.511;
    const reparto = repartir(fermentado, p.purgaKg, "La purga de fermentación");
    const purga = flujo("S-03", "Purga de fondo de fermentación", p.fermentacionC, reparto.retiro);
    const verde = flujo("S-01", "Cerveza verde a maduración", p.fermentacionC, reparto.remanente, {
      amargorMg: escalarTrazador(frio.amargorMg, reparto.proporcion),
    });
    exigir(verde.masaKg > 0, "La purga debe dejar cerveza verde para maduración.");
    return {
      entradas: [mosto, aguaInoculo, levadura, oxigeno], producto: [verde], laterales: [perdida, venteo, purga],
      internas: [frio, sustrato],
      pasos: [paso("Enfriamiento y retención", [mosto], [frio, perdida], tol),
        paso("Fermentación y purga", [frio, aguaInoculo, levadura, oxigeno], [verde, venteo, purga], tol)],
      cargas: [
        { nombre: "Abatimiento sensible del mosto", mj: mosto.masaKg * cpMosto(mosto, cpAgua) * (p.salidaFrioC - mosto.temperaturaC) / 1000 },
        { nombre: "Ajuste sensible a fermentación", mj: sustrato.masaKg * cpMosto(sustrato, cpAgua) * (p.fermentacionC - p.salidaFrioC) / 1000 },
        ...(p.calorFermentacion === null ? [] : [{ nombre: "Calor de fermentación a retirar", mj: -convertido * p.calorFermentacion / 1000 }]),
      ],
      electricidadKwh: p.potenciaKw * (p.usoEnfriamientoH + p.usoFermentacionH),
      indicadores: [{ nombre: "Extracto fermentado", valor: convertido, unidad: "kg" },
        { nombre: "Etanol transferido en S-01", valor: verde.composicion.etanol, unidad: "kg" }],
      referencias: [comparar("Mosto e inóculo antes de fermentar", sustrato.masaKg, piloto.mostoCalienteKg + piloto.inoculoKg, "kg", "T, tablas 4 y 5", tol)],
    };
  }

  function madurarYEnvasar(verde, p, cpAgua, tol) {
    exigir(p.maduracionC <= verde.temperaturaC, "La temperatura de maduración debe ser menor o igual a la temperatura de fermentación.");
    const trubSecoKg = p.trubKg * fraccion(p.trubSecoPct);
    const solidosRetirados = Math.min(trubSecoKg, verde.composicion.solidos);
    const extractoRetirado = trubSecoKg - solidosRetirados;
    exigir(extractoRetirado <= verde.composicion.extracto, "Los sólidos secos del trub superan el material disponible.");
    const liquido = { ...verde.composicion };
    liquido.solidos -= solidosRetirados;
    liquido.extracto -= extractoRetirado;
    const reposo = repartir(liquido, p.trubKg - trubSecoKg, "El licor retenido en el trub");
    reposo.retiro.solidos += solidosRetirados;
    reposo.retiro.extracto += extractoRetirado;
    const trub = flujo("TR-501", "Trub húmedo de maduración", p.maduracionC, reposo.retiro, { materiaSecaKg: trubSecoKg });
    const madurada = flujo("S-501", "Cerveza tras purga de maduración", p.maduracionC, reposo.remanente, {
      amargorMg: escalarTrazador(verde.amargorMg, reposo.proporcion),
    });
    exigir(madurada.masaKg > 0, "La clarificación debe dejar cerveza para gasificación y envasado.");
    const azucar = flujo("A-501", "Sacarosa añadida", null, { extracto: p.sacarosaKg });
    const gas = flujo("G-501", "CO₂ externo", null, { co2: p.co2Kg });
    const composta = combinar(madurada, azucar, gas);
    const sacarosaConvertida = p.sacarosaKg * fraccion(p.conversionSacarosaPct);
    const aguaReaccion = sacarosaConvertida * (18 / 342);
    exigir(aguaReaccion <= composta.agua, "No hay agua suficiente para la cantidad de sacarosa que reacciona.");
    composta.agua -= aguaReaccion;
    composta.extracto -= sacarosaConvertida;
    composta.etanol += sacarosaConvertida * (184 / 342);
    composta.co2 += sacarosaConvertida * (176 / 342);
    const limiteCo2GL = p.henryGLKpa === null || p.presionParcialCo2Kpa === null ? null : p.henryGLKpa * p.presionParcialCo2Kpa;
    let retenidoKg = composta.co2 * fraccion(p.retencionCo2Pct);
    if (limiteCo2GL !== null) {
      const fraccionEquilibrio = limiteCo2GL / 1000 / p.densidadKgL;
      exigir(fraccionEquilibrio < 1, "El equilibrio de CO₂ supera la densidad de la bebida. Revisa las unidades del coeficiente y la presión parcial.");
      const liquidoSinCo2 = sumar(especies.filter(id => id !== "co2").map(id => composta[id]));
      retenidoKg = Math.min(retenidoKg, fraccionEquilibrio * liquidoSinCo2 / (1 - fraccionEquilibrio));
    }
    const co2Purgado = composta.co2 - retenidoKg;
    composta.co2 -= co2Purgado;
    const exceso = flujo("G-502", "CO₂ que sale de gasificación", p.maduracionC, { co2: co2Purgado });
    const carbonatada = flujo("S-502", "Cerveza antes de envasar", p.maduracionC, composta, { amargorMg: madurada.amargorMg });
    const envasado = repartir(composta, p.otrasMermasKg, "La merma de envasado");
    const perdida = flujo("P-501", "Merma de envasado y retenciones", p.maduracionC, envasado.retiro);
    const cerveza = flujo("S500-Fin", "Cerveza envasada", p.maduracionC, envasado.remanente, {
      densidadKgL: p.densidadKgL,
      amargorMg: escalarTrazador(carbonatada.amargorMg, envasado.proporcion),
    });
    exigir(cerveza.masaKg > 0, "El envasado debe dejar una cantidad de cerveza positiva.");
    return {
      entradas: [verde, azucar, gas], producto: [cerveza], laterales: [trub, exceso, perdida],
      internas: [madurada, carbonatada],
      pasos: [paso("Maduración y trub", [verde], [madurada, trub], tol),
        paso("Gasificación", [madurada, azucar, gas], [carbonatada, exceso], tol),
        paso("Envasado", [carbonatada], [cerveza, perdida], tol)],
      cargas: [{ nombre: "Calor sensible retirado para maduración", mj: verde.masaKg * cpMosto(verde, cpAgua) * (p.maduracionC - verde.temperaturaC) / 1000 }],
      electricidadKwh: p.potenciaKw * (p.usoMaduracionH + p.usoGasificacionH),
      indicadores: [{ nombre: "Carbonatación según CO₂ retenido", valor: cerveza.carbonatacionGL, unidad: "g/L" },
        { nombre: "Límite de equilibrio de Henry", valor: limiteCo2GL, unidad: "g/L" }],
      referencias: [
        comparar("Trub húmedo asignado a maduración", trub.masaKg, piloto.trubFrioKg, "kg", "T, tabla 5 (trub conjunto)", tol),
        comparar("Materia seca del trub", trub.materiaSecaKg, piloto.trubSecoKg, "kg", "T, tabla 10"),
        comparar("Cerveza envasada", cerveza.masaKg, piloto.cervezaKg, "kg", "T, tabla 5", tol),
        comparar("Volumen envasado", cerveza.volumenL, piloto.cervezaL, "L", "T, tabla 10"),
        comparar("Alcohol final por volumen", cerveza.abv, piloto.cervezaAbv, "% vol", "T, tabla 8 (cromatografía)"),
        comparar("Amargor final estimado", cerveza.ibu, piloto.cervezaIbu, "IBU", "T, tabla 9"),
      ],
    };
  }

  function adaptarM100(resultado, cpAgua, tol, tolEnergia) {
    const c = resultado.corrientes;
    const agua = (id, nombre) => flujo(id, nombre, c[id].temperaturaC ?? null, { agua: c[id].masaKg }, {
      volumenL: c[id].volumenL ?? null,
      phMedido: c[id].phMedido ?? null,
      phObjetivo: c[id].phObjetivo ?? null,
      cpKjKgK: cpAgua,
    });
    const malta = (id, nombre) => flujo(id, nombre, c[id].temperaturaC ?? null, {
      agua: c[id].humedadKg, solidos: c[id].materiaSecaKg,
    });
    const aguaInicial = agua("W-101", "Agua potable");
    const aguaFinal = agua("W-102", "Agua acondicionada");
    const aguaPerdida = agua("Merma_SO1", "Merma de agua en SO1");
    const maltaInicial = malta("M-101", "Malta entera");
    const maltaFinal = malta("M-102", "Malta molida");
    const maltaPerdida = malta("Merma_TA264D", "Merma de molienda");
    return {
      entradas: [aguaInicial, maltaInicial], producto: [aguaFinal, maltaFinal],
      laterales: [aguaPerdida, maltaPerdida],
      pasos: [paso("Precalentamiento de agua", [aguaInicial], [aguaFinal, aguaPerdida], tol),
        paso("Molienda de malta", [maltaInicial], [maltaFinal, maltaPerdida], tol)],
      cargas: [{ nombre: "Calor sensible de precalentamiento", mj: resultado.energia.calorSensibleSo1Mj }],
      electricidadKwh: resultado.energia.moliendaEstimadaKwh,
      indicadores: [{ nombre: "Cierre sensible calculado de SO1", valor: resultado.cierres.sensibleSo1.residual, unidad: "MJ" }],
      pendientes: [{ id: "A-101", nombre: "Ácido para ajuste de pH", nota: "Masa, concentración y punto de adición por confirmar" }],
      referencias: [
        comparar("Agua W-102", c["W-102"].masaKg, motor100.referencia.aguaSalidaKg, "kg", "T, tabla 1", tol),
        comparar("Malta M-102", c["M-102"].masaKg, motor100.referencia.maltaSalidaKg, "kg", "T, tabla 1", tol),
        comparar("Merma de SO1", c.Merma_SO1.masaKg, motor100.referencia.mermaSo1Kg, "kg", "T, tabla 1", tol),
        comparar("Calor sensible SO1", resultado.energia.calorSensibleSo1Mj, motor100.referencia.calorSensibleMj, "MJ", "Especificación técnica, p. 7", tolEnergia),
      ],
    };
  }

  function calcularTramo(modulos, tolMasa, tolEnergia) {
    const entradas = modulos.flatMap(m => m.entradas);
    const salidas = modulos.flatMap(m => [...m.producto, ...m.laterales]);
    // Las interfaces comparten el mismo objeto de corriente a ambos lados.
    const recibe = new Set(entradas);
    const emite = new Set(salidas);
    const residuals = modulos.map(m => m.energia.fisico);
    const residual = residuals.some(e => e.residual === null) ? null : sumar(residuals.map(e => e.residual));
    const fisico = comprobar(residual, tolEnergia);
    if (residual !== null) fisico.cumple &&= residuals.every(e => e.cumple);
    const electricidadKwh = sumar(modulos.map(m => m.energia.electricidadKwh));
    const cargas = modulos.flatMap(m => m.energia.cargas.map(c => c.mj));
    const calorAportadoMj = sumar(cargas.filter(q => q > 0));
    const calorRetiradoMj = -sumar(cargas.filter(q => q < 0));
    exigir([electricidadKwh, calorAportadoMj, calorRetiradoMj, residual ?? 0].every(Number.isFinite), "La energía del tramo excede el rango de cálculo.");
    return {
      hasta: modulos.at(-1).id,
      masa: balanceMasa(entradas.filter(c => !emite.has(c)), salidas.filter(c => !recibe.has(c)), tolMasa),
      electricidadKwh, fisico,
      calorAportadoMj, calorRetiradoMj,
    };
  }

  function calcularCip(p, tolMasa, tolEnergia) {
    validarParametros("CIP", p);
    const entradas = [p.alcalinoKg, p.acidoKg, p.sanitizanteKg, p.enjuagueKg];
    const salidas = [p.efluenteKg, p.retencionKg];
    const entradaKg = entradas.includes(null) ? null : sumar(entradas);
    const salidaKg = salidas.includes(null) ? null : sumar(salidas);
    exigir([entradaKg ?? 0, salidaKg ?? 0].every(Number.isFinite), "La masa CIP excede el rango de cálculo.");
    const residualEnergia = p.energiaEntradaMj === null || p.energiaSalidaMj === null ? null : p.energiaEntradaMj - p.energiaSalidaMj;
    return { entradaKg, salidaKg, ...comprobar(entradaKg === null || salidaKg === null ? null : entradaKg - salidaKg, tolMasa),
      energia: comprobar(residualEnergia, tolEnergia) };
  }

  function calcular(entradas = {}) {
    const ajustes100 = { ...motor100.entradasBase, ...entradas.M100 };
    const parametros = Object.fromEntries(Object.entries(datos.parametrosBase).map(([id, base]) => [id, { ...base, ...entradas[id] }]));
    const tolM = ajustes100.toleranciaMasaKg;
    const tolE = ajustes100.toleranciaEnergiaMj;
    const cp = ajustes100.cpAguaKjKgK;
    const modulos = [];
    let cip;
    try { cip = calcularCip(parametros.CIP, tolM, tolE); }
    catch (e) { if (!(e instanceof RangeError)) throw e; cip = { error: e.message }; }
    const tramos = [];

    function incorporar(id, resultado, cierreFisico) {
      const { cargas, electricidadKwh, ...detalle } = resultado;
      const reporteEnergia = energia(id, cargas, electricidadKwh, tolE, entradas.energia?.[id]);
      if (cierreFisico) reporteEnergia.fisico = cierreFisico;
      const modulo = { id, ...detalle,
        masa: balanceMasa(detalle.entradas, [...detalle.producto, ...detalle.laterales], tolM),
        energia: reporteEnergia,
      };
      const tramo = calcularTramo([...modulos, modulo], tolM, tolE);
      modulos.push(modulo);
      tramos.push(tramo);
    }

    let vigente = "M100";
    try {
      const m100 = motor100.calcular(ajustes100);
      exigir(!Object.keys(m100.errores).length, Object.values(m100.errores).join(" "));
      incorporar("M100", adaptarM100(m100, cp, tolM, tolE), m100.cierres.fisicoTotal);

      vigente = "M200";
      validarParametros(vigente, parametros.M200);
      incorporar(vigente, macerar(...modulos.at(-1).producto, parametros.M200, cp, tolM));

      vigente = "M300";
      validarParametros(vigente, parametros.M300);
      incorporar(vigente, filtrarYHervir(modulos.at(-1).producto[0], parametros.M300, cp, ajustes100.aguaEntradaC, tolM));

      vigente = "M400";
      validarParametros(vigente, parametros.M400);
      incorporar(vigente, enfriarYFermentar(modulos.at(-1).producto[0], parametros.M400, cp, tolM));

      vigente = "M500";
      validarParametros(vigente, parametros.M500);
      incorporar(vigente, madurarYEnvasar(modulos.at(-1).producto[0], parametros.M500, cp, tolM));
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      return { modulos, tramos, cip, error: { modulo: vigente, mensaje: e.message } };
    }

    const frio = modulos.slice(3).flatMap(m => m.laterales).filter(c => c.id !== "TR-501" && c.id !== "S-03");
    const trubFrio = modulos.slice(3).flatMap(m => m.laterales).filter(c => c.id === "TR-501" || c.id === "S-03");
    const final = tramos.at(-1);
    const referencias = [
      comparar("Masa total de entrada", final.masa.entradaKg, piloto.totalKg, "kg", "T, tabla 5", tolM),
      comparar("Masa total de salida", final.masa.salidaKg, piloto.totalKg, "kg", "T, tabla 5", tolM),
      comparar("Trub y purgas frías en conjunto", sumar(trubFrio.map(c => c.masaKg)), piloto.trubFrioKg, "kg", "T, tabla 5", tolM),
      comparar("Otras mermas frías en conjunto", sumar(frio.map(c => c.masaKg)), piloto.mermaFriaConjuntaKg, "kg", "T, tablas 4 y 5", tolM),
      comparar("Electricidad tabulada total", final.electricidadKwh, piloto.electricidadKwh, "kWh", "T, tabla 6", tolE / 3.6),
    ];
    return { modulos, tramos, cip, referencias, error: null };
  }

  // Estados de entrada de PILOTO-2024 para reproducir una operación aislada.
  const entradasAisladas = {
    M200: [{ id: "W-102", nombre: "Agua acondicionada", temperaturaC: 53, agua: 39.48 },
      { id: "M-102", nombre: "Malta molida", temperaturaC: 20, agua: 0.352, solidos: 8.448 }],
    M300: [{ id: "S-201", nombre: "Macerado completo", temperaturaC: 70, agua: 39.31636205468103,
      extracto: 6.633461735477061, solidos: 1.705176209841912, cpKjKgK: 3.7448019884009947 }],
    M400: [{ id: "S-306", nombre: "Mosto lupulado", temperaturaC: 92, agua: 31.398831251102077,
      extracto: 5.790348748897927, solidos: 0.02497, amargorMg: null }],
    M500: [{ id: "S-01", nombre: "Cerveza verde", temperaturaC: 17, agua: 31.997101251102077, extracto: 2.5911810651318223,
      solidos: 0.06497, etanol: 1.6347746864044794, co2: 0, oxigeno: 0, amargorMg: null }],
  };

  function calcularModulo(id, ajustes = {}) {
    const error = mensaje => ({ modulos: [], error: { modulo: id, mensaje } });
    try {
      const a100 = { ...motor100.entradasBase, ...ajustes.M100 };
      const { toleranciaMasaKg: tol, toleranciaEnergiaMj: tolE, cpAguaKjKgK: cp } = a100;
      exigir([tol, tolE, cp].every(n => Number.isFinite(n) && n > 0), "Las tolerancias y el Cp de agua deben ser positivos.");
      let detalle;
      let cierreFisico;
      if (id === "M100") {
        const base = motor100.calcular(a100);
        exigir(!Object.keys(base.errores).length, Object.values(base.errores).join(" "));
        detalle = adaptarM100(base, cp, tol, tolE);
        cierreFisico = base.cierres.fisicoTotal;
      } else {
        exigir(entradasAisladas[id], "Selecciona un módulo de M100 a M500.");
        const p = { ...datos.parametrosBase[id], ...ajustes[id] };
        validarParametros(id, p);
        const estados = entradasAisladas[id].map(base => {
          const estado = { ...base, ...ajustes.aislado?.[id]?.[base.id] };
          exigir(Number.isFinite(estado.temperaturaC) && estado.temperaturaC >= 0 && estado.temperaturaC <= 100,
            `La temperatura de ${base.id} debe estar entre 0 y 100 °C.`);
          for (const componente of especies.filter(c => Object.hasOwn(estado, c))) {
            exigir(Number.isFinite(estado[componente]) && estado[componente] >= 0, `La masa de ${componente} en ${base.id} debe ser un número no negativo.`);
          }
          exigir(!Object.hasOwn(estado, "cpKjKgK") || (Number.isFinite(estado.cpKjKgK) && estado.cpKjKgK > 0), `El Cp de ${base.id} debe ser positivo.`);
          exigir(estado.amargorMg == null || (Number.isFinite(estado.amargorMg) && estado.amargorMg >= 0), `El amargor de ${base.id} debe ser positivo o quedar pendiente.`);
          return flujo(base.id, base.nombre, estado.temperaturaC, estado, { cpKjKgK: estado.cpKjKgK, amargorMg: estado.amargorMg ?? null });
        });
        if (id === "M200") detalle = macerar(...estados, p, cp, tol);
        if (id === "M300") {
          exigir(Number.isFinite(a100.aguaEntradaC) && a100.aguaEntradaC >= 0, "Indica una temperatura válida de agua de red.");
          detalle = filtrarYHervir(estados[0], p, cp, a100.aguaEntradaC, tol);
        }
        if (id === "M400") detalle = enfriarYFermentar(estados[0], p, cp, tol);
        if (id === "M500") detalle = madurarYEnvasar(estados[0], p, cp, tol);
      }
      const { cargas, electricidadKwh, ...modulo } = detalle;
      const reporteEnergia = energia(id, cargas, electricidadKwh, tolE, ajustes.energia?.[id]);
      if (cierreFisico) reporteEnergia.fisico = cierreFisico;
      return { modulos: [{ id, ...modulo, energia: reporteEnergia,
        masa: balanceMasa(modulo.entradas, [...modulo.producto, ...modulo.laterales], tol) }], error: null };
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      return error(e.message);
    }
  }

  return { calcular, calcularModulo, entradasAisladas };
})(
  typeof module !== "undefined" ? require("../modulo-100/dist/modelo.js") : Modulo100,
  typeof module !== "undefined" ? require("./datos.js") : DatosPlanta,
);

if (typeof module !== "undefined") module.exports = PlantaCervecera;
