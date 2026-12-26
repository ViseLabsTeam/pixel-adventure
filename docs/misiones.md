# Misiones secundarias de la versión 0.3

Cada sala nueva de la campaña táctica y cada oleada del Abismo tiene una misión opcional para todo el grupo. La mesa y el control muestran el objetivo y su progreso. El grupo puede avanzar aunque falle la misión.

## Objetivos y recompensa

| Objetivo | Cuándo se cumple |
| --- | --- |
| Tres bajas en una ronda | El grupo suma tres bajas en sus estadísticas durante la misma ronda. Un enemigo resucitado no cuenta por segunda vez. Si faltan bajas al cambiar de ronda, el contador vuelve a cero. Una vez alcanzadas las tres, se conserva la meta. |
| Jefe sin bajas | Derrotan al jefe sin que ningún héroe llegue a cero PV durante el encuentro. Las trampas también cuentan. Resucitar después al héroe no recupera la misión. |
| Dos combos | Se activan dos combos durante el encuentro. Pueden ser del mismo tipo y ocurrir en rondas distintas. Solo cuentan los efectos resueltos. |
| Rescatar y ganar | Un héroe levanta a un compañero caído y el grupo completa la sala. |
| Victoria rápida | El grupo gana antes de empezar la ronda 5. La fase enemiga de la ronda 4 todavía cuenta. |

Al ganar la sala con el objetivo cumplido, cada viajero recibe **una moneda adicional**, hasta el máximo de 50. El pago ocurre al pasar al descanso, antes de abrir cofres o comprar. Una derrota deja el premio sin cobrar incluso si el grupo ya había alcanzado el contador. El importe y la distribución son políticas de balance de la demo.

## Distribución

| Modo | Primer combate | Segundo combate | Tercero | Cuarto | Quinto |
| --- | --- | --- | --- | --- | --- |
| Campaña, niveles 1 y 3 | Tres bajas | Dos combos | Jefe sin bajas | — | — |
| Campaña, nivel 2 | Victoria rápida | Rescatar y ganar | Jefe sin bajas | — | — |
| Abismo, cada cinco oleadas | Tres bajas | Dos combos | Rescatar y ganar | Victoria rápida | Jefe sin bajas |

Si la compañía carece de una pareja de clases con combo, recibe Victoria rápida. En Hardcore y Tontín, donde la primera baja termina la partida, Tres bajas sustituye a Rescatar y ganar. El laboratorio, el duelo final con el Anfitrión y las partidas sin planificación táctica quedan fuera.

## Guardado y pruebas

El [motor](../packages/core/src/side-quest.ts) asigna la misión sin consumir tiradas. El servidor guarda el objetivo y su contador en `dungeon.quest` junto con la resolución de la acción. El juego usa esa misma transición para acreditar las monedas y registrar `QUEST_REWARD`. Abrir el cofre, reconectar o avanzar desde el descanso no vuelve a pagar. Una sala antigua sin misión sigue así hasta el próximo combate.

Las [pruebas del motor](../packages/core/src/side-quest.test.ts) cubren selección, progreso, rescate, derrota, topes y recarga. Las [pruebas del Abismo](../packages/core/src/abyss.test.ts) comprueban el premio junto al oro de la quinta oleada. Las [pruebas de interfaz](../apps/web/src/features/side-quest.test.tsx) verifican el anuncio del resultado y el contrato público.
