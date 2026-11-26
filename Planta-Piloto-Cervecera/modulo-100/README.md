# Módulo 100 de la planta piloto cervecera

Abre `dist/index.html` en el navegador. Funciona localmente con JavaScript habilitado. Las entradas se recalculan al editarlas y «Restaurar lote» vuelve al caso PILOTO-2024. En la carga de agua, la unidad seleccionada determina cómo se interpreta la cantidad introducida.

## Base y fuentes

Cada corrida representa un lote. **PILOTO-2024** usa las masas de López Villegas (2024), `0864546.pdf`, p. 46, tabla 1 (p. 58 del PDF). Los 29,780 L son el volumen envasado del lote completo (tabla 10), que identifica la corrida. El módulo entrega agua y malta molida.

| Dato de referencia | Valor | Procedencia |
|---|---:|---|
| Agua W-101, W-102 y merma SO1 | 39,880 · 39,480 · 0,400 kg/lote | Balance experimental, Tesis p. 46, tabla 1 y CSV H4, H7, H6. La merma se obtiene por diferencia en la tesis. |
| Malta M-101, M-102 y merma TA264D | 8,800 · 8,800 · 0,000 kg/lote | Balance experimental, Tesis p. 46, tabla 1 y CSV H5, H8. |
| Temperaturas y pH objetivo | Agua 20 → 53 °C, malta 20 °C, pH ≈6 | Consignas homologadas en `Memoria Completa.pdf`, p. 1, §2, y CSV K4, K7–K8. |
| Propiedades y molienda nominal | Cp 4,184 kJ/(kg·K), ρ inicial 0,997 kg/L, ρ final 0,987 kg/L, humedad 4 % m/m y rendimiento 100 % | `Memoria Completa.pdf`, p. 1, §2, y CSV filas 4–9. El modelo interpreta 4 % en base húmeda, coherente con el 96 % de materia seca de la memoria. Las densidades son valores de modelado editables. |
| Calor sensible SO1 | 5,506 MJ/lote | Estimación piloto publicada en la especificación técnica, p. 7, con las consignas de la memoria. Los 184,9 MJ de la memoria corresponden al escenario virtual de 1.000 L. |
| Electricidad de molienda | 0,0273 kWh/lote | Cálculo tabulado en Tesis p. 48, tabla 6 (p. 60 del PDF). Las cifras de potencia y tiempo publicadas, 0,164 kW y 0,17 h, producen 0,02788 kWh. |

## Ecuaciones y unidades

| Magnitud | Cálculo por lote |
|---|---|
| Agua | `m_W101 = V × ρ_entrada` cuando la carga se expresa en L. `m_W102 = m_W101 − m_merma`. `V = m/ρ` con la densidad de cada estado en kg/L. |
| Malta | `m_M102 = m_M101 × rendimiento/100`. La merma es la diferencia. `m_agua = m_malta × humedad/100`. `m_seca = m_malta − m_agua`. El rendimiento inferior a 100 % supone la misma humedad en la merma y el producto. Se conserva la temperatura de la malta. |
| Calor sensible SO1 | `Q = m_W101 × Cp × (T_final − T_inicial) / 1000` en MJ. °C y K tienen el mismo incremento de temperatura. Se supone que toda la carga se lleva a la consigna antes de retirar la merma. |
| Electricidad del molino | `E = P × t` usando kW y h. Multiplicar kWh por 3,6 da MJ. Dividir MJ por 3,6 da kWh equivalentes. Para introducir un tiempo en minutos, dividirlo entre 60. |
| Residuales | Masa = entradas menos productos y mermas. Cierre sensible SO1 = calor calculado para la carga menos el calor sensible repartido a W-102 y merma. Cierre físico por equipo = energía eléctrica medida en MJ menos la energía contabilizada. |

El cierre de masa es algebraico, y la comparación con la tabla de la tesis muestra cuánto se reproduce el caso experimental. En energía física de SO1 se contabiliza el calor sensible más los demás términos netos, como calor latente de evaporación, pérdidas al ambiente y acumulación en el tanque. En el molino se ingresa el total de energía contabilizada en producto, equipo y ambiente. Ambos cierres físicos requieren datos independientes para el mismo lote y la misma frontera. El cierre físico del módulo exige que se cumpla la tolerancia en ambos equipos y en el total.

## Tolerancias y datos pendientes

El formulario inicia con **±0,002 kg/lote** y **±0,001 MJ/lote**, editables. La primera retoma el criterio propuesto en la especificación técnica para el tramo piloto y la segunda es una tolerancia provisional para el chequeo numérico del módulo 100. El comparativo de molienda usa su equivalente de ±0,000278 kWh/lote, aproximadamente. La desviación inicial de molienda es **+0,00058 kWh/lote** y aparece fuera de esa tolerancia.

La fase y ubicación de la pérdida de SO1 afectan el calor físico. El consumo eléctrico y el calor adicional deben medirse o estimarse de forma independiente. El tiempo no redondeado, la potencia real y el balance térmico del molino afectan su verificación. La alcalinidad y la dosis y concentración de ácido hacen falta para modelar el ajuste de pH y su aporte de masa. El pH medido puede adjuntarse a la corriente W-102 como dato de operación. La capacidad útil de SO1 y el caudal del molino hacen falta para estimar las restricciones al cambiar de carga.

## Archivos del módulo

`dist/modelo.js` contiene las ecuaciones, validaciones, referencias y tolerancias. `calcular(entradas)` devuelve las corrientes, las magnitudes de energía, las comparaciones y los residuales, o una lista de errores por campo. El objeto `entradasBase` incluye todos los parámetros. El motor se puede cargar con `require()` en Node o mediante `script` en el navegador. `dist/interfaz.js`, `dist/index.html` y `dist/estilos.css` definen y muestran los controles y las tablas.
