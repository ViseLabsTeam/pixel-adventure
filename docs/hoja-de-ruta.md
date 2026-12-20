# Hoja de ruta de Umbral

## 1. Laboratorio 2.0 — Implementado

Usar el [laboratorio de combate](laboratorio.md#simulá-combates-y-compará-equipos) para comparar dos formaciones ante los mismos rivales. Probar ajustes temporales de atributos y consultar victorias, duración, daño y supervivencia por clase. Repetir las comparaciones en distintas salas antes de ajustar las reglas de la expedición.

## 2. Profundidad estratégica — Implementado

En las [rondas simultáneas](combate-simultaneo.md#cómo-leer-el-tablero), las flechas muestran el frente enemigo y la mesa anticipa quién podría recibir cada golpe. Podés atacar por la espalda, buscar cobertura o derribar un muro para abrir paso. El [laboratorio](laboratorio.md#probá-el-terreno) permite repetir la jugada y comparar el daño.

Dos nuevas [técnicas de pareja](elite-combos.md) amplían las combinaciones elementales. **Acorde de brasas** aprovecha la quemadura del guerrero y **Juicio celeste** descarga un rayo sobre otra criatura cercana a la que marcó la arquera. Cada técnica tiene su propio efecto en la mesa. Los valores de daño siguen en prueba.

## 3. Nigromante jugable — Implementado

El [Nigromante](demo.md#nigromante) liga espíritus aliados a los [restos de los enemigos](combate-dungeon.md). Su especial levanta uno por tres rondas y su ulti reúne a todos los disponibles por una. Cuando se agota un vínculo, **Diezmo de almas** le devuelve vida. Probalo en [Osario](laboratorio.md#osario). Las bombas de huesos quedan como idea futura.

## 4. Progresión y rejugabilidad — Implementado

Las siete clases tienen [dos especializaciones cada una](demo.md#especializaciones). Si aprendiste los tres talentos de una rama, podés comprar su corona desde el nivel 5. En las expediciones de rondas simultáneas, los [pasajes secretos y eventos excepcionales](eventos-botin.md#pasajes-y-reliquias) ofrecen cuatro reliquias. Cada viajero decide cuál llevar.

Cada jefe, incluido el Anfitrión en su duelo opcional, recibe una de [tres variantes al azar](combate-dungeon.md#variantes-de-jefe) en las rondas simultáneas. Al ganar o perder, el [balance de la expedición](demo.md#balance-de-la-expedición) compara diez categorías, entre ellas rescates, contraataques y muros derribados. Cada viajero puede ganar medallas personales por alcanzar las metas.

## 5. Pulido audiovisual — Implementado

En la pantalla compartida, la cámara lenta destaca el momento en que tu héroe asesta un crítico y el retroceso de quien recibe el golpe. Si un ataque directo o un contraataque derriba a un enemigo, un [corte rompe el sello](../apps/web/src/board/finishing-blow.ts) sobre su casilla y dispersa las brasas. Los efectos respetan la duración del ataque, el reloj y las reglas de combate. Podés desactivarlos con **Reducir movimiento**.

La [música de combate](combate-dungeon.md#música-durante-la-pelea) gana intensidad cuando peligra un aliado y se calma al recuperarse el grupo. Entre fases, el [Anfitrión](eventos-botin.md#la-voz-del-anfitrión) comenta las decisiones del Consejo y el botín. Al ganar la expedición, la mesa y los controles muestran el [recuento animado](demo.md#balance-de-la-expedición) con barras por viajero y sellos de medallas.

## 6. El Abismo Eterno · Oleadas infinitas — Implementado

Elegí [El Abismo Eterno](abismo-eterno.md) al crear la mesa. Después de cada pelea, el grupo cobra oro y se prepara para una oleada más difícil. Los enemigos [ganan refuerzos, vida y daño](abismo-combate.md#cómo-aumenta-la-presión) a medida que avanza el intento.

| Frecuencia | Encuentro |
| --- | --- |
| Cada 3 oleadas | Descanso con mercader y herrero. |
| Cada 5 oleadas | Combate contra un jefe. |
| Cada 10 oleadas | La compañía elige una de tres maldiciones que durará hasta el final del intento. |
| Cada 25 oleadas | Un [soberano del Abismo](abismo-combate.md#soberanos) reemplaza al jefe habitual. |

Cuando coinciden varios hitos, primero se pelea. Después se abre el campamento y la compañía vota. La maldición se aplica al avanzar. Al caer, la mesa muestra las estadísticas del intento, el [récord y la clasificación histórica](abismo-registros.md). El balance sigue en prueba.
