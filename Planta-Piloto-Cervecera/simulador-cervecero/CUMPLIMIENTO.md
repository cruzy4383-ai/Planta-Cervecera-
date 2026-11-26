# Verificación de los lineamientos de la revista digital interactiva

Esta matriz contrasta la versión local con los apartados 2–6 de **Lineamientos Proyecto Final - Revista Digital Interactiva.pdf**, pp. 1–2. El simulador se comprobó con el archivo `index.html` abierto localmente en Chrome y con las pruebas `node verificar.cjs`. La evidencia distingue la reproducción del lote piloto, los supuestos de calibración y los componentes editoriales y de publicación.

## Requisitos del simulador

| Requisito de los lineamientos | Estado | Evidencia |
|---|---|---|
| Hub que abre en el navegador y encadena cinco módulos, p. 1, §§2–3 | Cumple | `index.html` abre desde disco y calcula M100 → M500. El plano 2D permite seleccionar ocho equipos o etapas de equipo y consultar las rutas de 41 corrientes. La salida calculada de cada módulo alimenta la entrada del siguiente. |
| Entradas ajustables y salidas gráficas en vivo, p. 1, §3 | Cumple | Campos editables por módulo, señales de validez, barras de masa y fichas de corriente actualizadas al editar. **Recalcular** y **Restaurar lote de referencia** funcionan en planta y por módulo. La selección del plano admite teclado. |
| Validez, datos reales o literatura y visualización del caso base, p. 1, §3 | Parcial | PILOTO-2024 reproduce los balances de masa de la tesis en **53,33778 kg** de entrada y salida y **29,780 L** envasados. La referencia, los residuos y las desviaciones son visibles. El reparto de mermas frías se ajustó al total de la tesis. El alcohol estimado es **5,931 % vol** frente a **5,692 % vol** medidos. Faltan datos para el cierre físico de energía y para estimar amargor del lote base. |
| Ejecución individual e integrada, p. 1, §3 | Cumple | Cinco enlaces de ejecución individual `index.html?modulo=M100` a `index.html?modulo=M500`. Cada estado de entrada se puede editar en aislamiento. Las salidas de referencia igualan las etapas correspondientes de la corrida integrada. |
| README con instrucciones y supuestos, p. 1, §3 | Cumple | `README.md` documenta la apertura en navegador, el modo por módulo, las ecuaciones, unidades, fuentes, hipótesis y pruebas. |

## Comprobaciones adicionales solicitadas

- **Corrientes.** S-303 muestra origen SO3, destino SO2 y **40,888 kg/lote**. S-201 responde al aumento de 1 kg en el agua de M100, de **47,655 a 48,642 kg**, y la cerveza envasada pasa de **29,780 a 30,473 L**. El selector informa CIP en kg/ciclo.
- **Línea de tiempo.** El caso base identifica **16 tiempos pendientes** y muestra las fases conocidas. Al completar duraciones, se dibujan llenado, proceso, vaciado y limpieza con inicio, fin y duración. En el ejemplo de dos lotes se detectó una espera de **50 min por cupo de calor** y otra asociada a equipo ocupado y cupo de frío. Al limpiar los cupos, las causas de servicio desaparecen y se conservan las restricciones de ocupación.
- **Separación y trazabilidad.** La interfaz usa los mismos motores por módulo y de planta. El modelo de programación se verifica independientemente. El cronograma de ejemplo usa tiempos ilustrativos en las fases que requieren medición y límites configurados para la demostración.

## Requisitos del producto final

| Requisito de los lineamientos | Estado en el espacio de trabajo |
|---|---|
| Cinco artículos de divulgación integrados, uno por pareja, p. 1, §§2 y 4 | Pendiente. La especificación y el README son evidencia técnica para los artículos. Quedan por integrar los cinco textos con autores, fundamento, decisiones de creación, integración, sensibilidad, figuras y referencias. |
| Repositorio GitHub público reproducible y URL pública funcional, p. 1, §2 y p. 2, rúbrica | Pendiente de verificación. El proyecto se ejecuta localmente y el espacio de trabajo carece de repositorio Git configurado. Hace falta un repositorio público y una URL publicada para comprobar este requisito. |
| Declaración de uso de IA y sustentación de ecuaciones y código, pp. 1–2, §5 | Parcial. El README incluye una declaración técnica de herramientas, usos y verificaciones. Falta integrarla en los artículos y comprobar la comprensión individual en la sustentación. |

La versión local cubre la funcionalidad, visualización y acoplamiento requeridos por el simulador. La conformidad integral depende de la validación física pendiente y de los entregables editoriales y públicos de la revista.
