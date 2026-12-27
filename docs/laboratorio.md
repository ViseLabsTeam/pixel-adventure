# Laboratorio de combate

Con la [demo local](../README.md#jugar-en-windows) encendida, elegí **Laboratorio de combate** en el inicio o abrí [la práctica en tu PC](http://127.0.0.1:8088/laboratorio). Manejás al grupo desde una sola pantalla, sin QR, sin otros jugadores y sin reloj. La práctica termina al ganar o perder esa sala.

Con **Iniciar combate** decidís cada acción y podés volver un paso. Con **Simular combates** la IA controla al grupo y repite la pelea para comparar resultados.

## Simulá combates y compará equipos

1. [Armá el escenario](#armá-tu-propia-pelea) y tocá **Simular combates**. Usá el equipo A como referencia. Para obtener una primera medida, dejá sus ajustes en cero.
2. Tocá **Comparar con B** para copiar el equipo A. Cambiá un solo atributo o reemplazá una clase. Ambos equipos tienen el mismo tamaño. Cada puesto conserva su casilla, su recurso y su porcentaje de vida inicial. Si la clase nueva tiene otro máximo de PV, empezará con una cantidad distinta de vida. Elegir una clase que ya está en el equipo intercambia las dos clases y conserva los ajustes de cada puesto.
3. Elegí **10, 100 o 1.000 combates por equipo**. Con 100 y dos equipos se resuelven 200 peleas. Cada pareja de pruebas usa la misma semilla inicial y los mismos enemigos. Las decisiones de cada equipo pueden cambiar el orden en que se consumen las tiradas.
4. En **Ruletas**, elegí **Al azar** para que la IA acierte y esquive según el tamaño de los sectores. Con **Acierto y golpe recibido**, los héroes aciertan y reciben los golpes directos. En ambos casos los dados se tiran al azar.
5. Tocá **Iniciar simulación**. Podés **Cancelar** el ensayo. Para conservar las métricas por clase y los ajustes de cada equipo, usá **Descargar CSV** antes de salir.

El servidor admite un lote a la vez, con un máximo de 15 minutos. Al cancelar se conserva el informe parcial de los combates terminados. Si comparás A y B, solo se incluyen las parejas completas. Cerrar la pestaña detiene el cálculo y descarta el informe.

La [IA de práctica](../apps/server/src/application/auto-fight.ts) elige posiciones legales sin conocer las trampas ocultas. Prioriza auxiliar a un caído cuando puede, busca blancos heridos o de apoyo y aprovecha las ultis que alcanzan a varios enemigos. El orden de los héroes importa porque el primero reserva su destino antes que los demás.

### Probá un cambio de balance

En **Duelo**, compará un guerrero sin ajustes con otro que tenga **+10 % de daño**. Ese porcentaje aumenta el multiplicador de daño de la clase. La defensa del blanco, el redondeo y los PV que le quedan influyen en el daño real. Para medir el efecto de la armadura, repetí el ensayo dejando el daño en cero y sumando dos puntos de defensa.

Los ajustes aceptan enteros de −50 a +100 % para daño y de −10 a +10 puntos para armadura, resistencia mágica y puntería. Estos tres atributos tienen un mínimo de cero al aplicar el ajuste. Solo cambia la simulación. **Restablecer** recupera la formación original de ese equipo y deja sus ajustes en cero. En el equipo B, **Copiar A** recupera la versión actual del equipo A.

### Leé los gráficos

- **Victorias, derrotas y límite.** Cada combate dura hasta 25 rondas. Los que siguen abiertos al alcanzar el límite se cuentan aparte y se incluyen en el total usado para calcular los porcentajes.
- **Daño por clase.** Los promedios usan los PV que cada héroe quitó a sus enemigos y los que perdió por combate, incluidos los daños de las trampas.
- **Supervivencia.** Indica en qué porcentaje de los combates el héroe terminó en pie. Es posible que el equipo gane aunque un compañero haya caído.

Los avisos de balance se activan al terminar 100 o más combates por equipo. Señalan una diferencia superior a 10 puntos porcentuales en victorias, un daño superior a 1,5 veces el promedio del grupo o una supervivencia superior al promedio en más de 20 puntos porcentuales. Son criterios orientativos. Las ruletas automáticas no miden la habilidad de una persona para frenar la aguja. Si una clase sobresale, repetí la prueba con otra formación enemiga y otra semilla antes de sacar conclusiones.

## Compará dos ataques en un minuto

1. Elegí **Duelo** y dificultad **Normal**. El guerrero y el goblin empiezan uno al lado del otro. Tocá **Iniciar combate** y después **Confirmar posiciones** para dejarlos ahí.
2. En **Órdenes del grupo**, dejá **Básico** contra el goblin. En **Tiradas de la ronda** elegí **Acertar**, **Recibir golpe**, D20 en **10** y D6 en **3**. Tocá **Resolver ronda**.
3. En **Informe de daño**, buscá el golpe del guerrero y compará **Daño** y **PV reales**. Descargá el CSV si querés conservar esta primera prueba.
4. Tocá **Volver un paso**, elegí **Especial** y repetí las mismas tiradas. Compará la potencia, el daño y la vida que le quedó al goblin. Si lo mataste, fijate cuánto daño sobró.

Al repetir la etapa, **Anterior → Repetición** compara los PV que cada héroe quitó y perdió. El registro y el CSV conservan la versión nueva. Las subidas de nivel pueden aumentar los PV de la ficha durante la prueba. En cada golpe ves los PV que tenía el blanco en ese momento.

## Osario

Este escenario permite probar al [Nigromante](demo.md#nigromante) desde la primera ronda.

1. Elegí **Osario** en dificultad **Normal** y tocá **Iniciar combate**. El Nigromante empieza en D4 con 300 de Ánima. En E4 hay un goblin con un 1 % de vida entre un centinela en E3 y un goblin arquero en E5.
2. Confirmá las posiciones sin moverte. Elegí **Especial · Alzar a los caídos** contra el goblin de E4. Fijá **Acertar**, **Esquivar**, D20 en 18 y D6 en 4. Tocá **Resolver ronda**.
3. Buscá **Golpe espectral** en el informe. El goblin cae y su espíritu golpea al centinela. Le quedan dos rondas de vínculo. El daño real del primer golpe contra el goblin se limita a los PV que tenía.
4. Tocá **Volver un paso** y probá **Ulti · Legión de ultratumba** sobre E4. Revisá qué rivales alcanza la cruz. Si eliminás a todos con el golpe directo, la práctica termina sin invocaciones.

## Compará el balance de la primera sala

Desde la raíz del proyecto, ejecutá estos comandos para comparar el patio en Normal e Historia.

| Dificultad | Comando |
| --- | --- |
| Normal | `node --import tsx scripts/balance-sample.ts` |
| Historia | `node --import tsx scripts/balance-sample.ts --historia` |

La [muestra reproducible](../scripts/balance-sample.ts) rota las siete clases en 42 formaciones por tamaño de grupo, de dos a seis héroes. Ambos comandos usan las mismas semillas, trampas activadas, posiciones de campaña y plantillas del laboratorio. Cada ejecución simula 420 combates en total, 210 por política de ruleta. El proceso corre localmente y no crea campañas.

Compará por separado las victorias, rondas y combates que alcanzan el límite con cada política de ruleta. El modo de aciertos garantizados permite aislar cambios de daño, curación y resistencia. El modo al azar modela una aguja detenida sin apuntar. Para orientar el [balance de las salas](combate-dungeon.md#dificultad-según-el-grupo) todavía hace falta observar el desempeño de grupos humanos.

## Probá el terreno

Abrí **Tácticas · Intenciones y cobertura** para leer el pronóstico enemigo. Mirá [qué indica cada flecha](combate-simultaneo.md#cómo-leer-el-tablero) antes de mover al grupo. Para comparar resultados, usá el **Patio de las ruinas**, fase 1, sin trampas y con las mismas tiradas en cada intento. Las letras identifican columnas y los números indican filas desde arriba.

- **Espalda y flanqueo.** Colocá al guerrero en C3, a la arquera en B2 y a un goblin en D2. Al iniciar, el goblin mira a la izquierda. Mové al guerrero a E2 y a la arquera a C2. Confirmá las posiciones y elegí al goblin como blanco. El guerrero tiene **Espalda +4**. La arquera puede obtener **Flanqueo +3** mientras el guerrero siga en pie al otro lado.
- **Cobertura.** Probá a la arquera en C2 contra un goblin arquero en E2. La casilla del goblin está junto al muro de E1. Fijate en **Cobertura −3** al elegirlo como blanco. Repetí la prueba desde D2 para ver qué pasa cuando disparás a una casilla. Compará **Bono** en el informe de los dos golpes.
- **Demolición.** Con la arquera en C2 y el rival en E2, tocá el muro de E1 en la etapa de ataque o elegí **Derribar muro E1** en **Órdenes del grupo**. Resolvé la ronda. La casilla queda libre y E2 pierde su cobertura. Usá **Volver un paso** para recuperar el muro y probar otra orden.

## Armá tu propia pelea

- Podés partir de **Duelo**, **Emboscada**, **Guardia real** u **Osario**. Elegí un mapa, una fase y una dificultad. Activá las trampas si querés incluirlas en la prueba.
- Para practicar con rivales de menor vida, elegí [Historia](combate-dungeon.md#nivel-de-dificultad). Las tropas y los jefes conservan el 75 % de sus PV ajustados, con redondeo, y restan 2 puntos al ataque directo. En la primera sala del patio con dos o más héroes, la ayuda inicial de Normal ya resta esos 2 puntos a las tropas. En Historia se descuentan una sola vez.
- Agregá entre 1 y 6 héroes de clases distintas y entre 1 y 18 enemigos. Podés mezclar enemigos de distintos niveles y repetirlos. Elegí cada unidad y tocá una casilla libre para ubicarla.
- Ajustá **Vida inicial (%)** entre 1 y 100. Para los héroes también podés elegir el recurso inicial entre 0 y 300. Con 100 podés probar el especial y con 300 la ulti.
- **Refuerzo ligero** usa el 50 % de la vida base del enemigo en lugar del ajuste por tamaño del grupo. Después se aplica la dificultad. **Vida inicial (%)** decide con qué fracción de ese máximo entra a la pelea.
- Conservá la **semilla** para repetir la misma secuencia de azar con el mismo escenario y las mismas decisiones. Si cambiás una acción, pueden cambiar las tiradas que se consumen después.

### Pruebas con jefes

Las marcas de área de los jefes conservan su patrón en cualquier mapa. En las fases 1 y 2 infligen 2 de daño base. Elegí **fase 3** para probar las marcas de 4 de daño y su versión potenciada de 5 con efectos propios cuando al jefe le quede la mitad de la vida o menos al empezar a resolver las marcas. Si se superponen, solo golpea la primera marca de la casilla.

Para probar la **Brujería real**, elegí **Guardia real** o armá la fase 3 del **Patio de las ruinas** con el Rey Goblin y al menos un aliado suyo. Si el rey sigue en pie y sin aturdir cuando actúan los enemigos, sus aliados suman 2 al daño directo mientras él siga vivo. En esa sala cada goblin cuerpo a cuerpo vivo también reduce en 2 el daño de golpes y contraataques contra el rey. Si colocás varios reyes, la brujería y la protección de la escolta corresponden al primero.

## Resolvé la ronda

**Posición.** Elegí cada héroe y tocá un destino verde a un máximo de cuatro pasos. Quienes no reciban un destino mantienen su casilla. Al confirmar se activan las trampas ocultas en los destinos, igual que en el [combate de la expedición](combate-simultaneo.md).

**Ataque.** Elegí una acción por héroe en pie y, si corresponde, un objetivo marcado. Podés pasar o auxiliar a un compañero caído si está al alcance. El servidor resuelve las órdenes y la respuesta enemiga con el [motor de combate](../packages/core/src/lab.ts).

Las opciones de impacto y defensa se aplican al grupo. **Al azar** usa el tamaño de los sectores de la ruleta. **Contraatacar** da solo un esquive si no hay sector azul. Esquivar un ataque directo no evita otras fuentes de daño, como las marcas de área. Los dados fijos se aplican a ambos bandos.

## Leé el informe

Abrí **Fichas de combate** para consultar las defensas, el alcance y los estados de cada participante. El **Informe de daño** muestra los PV perdidos por cada bando, los críticos, el daño en exceso y lo que infligió y recibió cada héroe.

En **Golpe por golpe** vas a ver primero los impactos más recientes. La columna **Verde** indica el margen de impacto aliado o de esquiva frente al enemigo. Los valores que no aplican al golpe aparecen como un guion.

| Columna | Qué mide |
| --- | --- |
| Potencia, Defensa y Bono | Multiplicador del ataque, protección usada para ese golpe y ajuste adicional. |
| Daño | Daño calculado antes de descontar el escudo y limitarlo a los PV disponibles. |
| Escudo | Parte absorbida por la protección. |
| Exceso | Daño que sobró tras agotar los PV del blanco. |
| Vida y PV reales | Vida antes y después del golpe y diferencia entre ambas. |

Por ejemplo, si el golpe calculado es 24, el escudo absorbe 3 y al blanco le quedaban 8 PV, pierde 8 y sobran 13. En un ataque de área, revisá la fila de cada blanco.

Elegí una ronda para acotar el informe. El filtro de participante limita las filas y **Descargar CSV** a los golpes que dio o recibió esa unidad. Los totales siguen mostrando a ambos bandos para la ronda elegida. El **Registro de combate** incluye las curaciones y los efectos.

## Qué se conserva en la práctica manual

**Volver un paso** deshace la última etapa y quita sus filas del informe. **Reiniciar** repite la pelea desde el principio con la misma configuración. Usá **Editar escenario** para cambiar los bandos o las condiciones.

Si el navegador admite almacenamiento local, recuerda el último escenario que iniciaste. La pelea y el informe son temporales. El [servidor de práctica](../apps/server/src/application/combat-lab.ts) conserva la simulación en memoria. La sesión vence tras 30 minutos sin acciones y puede perderse antes si reiniciás el servidor o se alcanza el límite de sesiones. Exportá los datos antes de recargar, salir o empezar otra prueba. El laboratorio no crea ni modifica campañas guardadas.
