# Misiones secundarias de la compañía

Al empezar cada sala de la [campaña táctica](combate-simultaneo.md) o cada oleada de [El Abismo Eterno](abismo-eterno.md), la mesa y los controles muestran una misión opcional y su progreso. Todo el grupo contribuye al mismo objetivo. Pueden avanzar aunque falle la misión.

## Objetivos y recompensa

| Objetivo | Cuándo se cumple |
| --- | --- |
| Tres bajas en una ronda | El grupo suma tres bajas en sus estadísticas durante la misma ronda. Un enemigo resucitado no cuenta por segunda vez. Si faltan bajas al cambiar de ronda, el contador vuelve a cero. Una vez alcanzadas las tres, se conserva la meta. |
| Jefe sin bajas | Derrotan al jefe sin que ningún héroe llegue a cero PV durante el encuentro. Las trampas también cuentan. Resucitar después al héroe no recupera la misión. |
| Dos combos | Se activan dos combos durante el encuentro. Pueden ser del mismo tipo y ocurrir en rondas distintas. Solo cuentan los efectos resueltos. |
| Apoyos ejecutados | El grupo ejecuta dos órdenes de [Proteger, Interceptar o Impulsar](combate-simultaneo.md#apoyar-a-un-compañero). Cuenta cada apoyo al resolverse, aunque el aliado protegido por una intercepción no llegue a recibir el golpe. |
| Esquives del grupo | El grupo esquiva dos golpes durante la pelea. Un esquive con contraataque suma un esquive. Un fallo del rival o un golpe absorbido por la defensa no suman. |
| Rescatar y ganar | Un héroe levanta a un compañero caído y el grupo completa la sala. |
| Victoria rápida | El grupo gana antes de empezar la ronda 5. La fase enemiga de la ronda 4 todavía cuenta. |

Para **Apoyos ejecutados** y **Esquives del grupo** pueden sumar entre varios en la misma ronda o seguir en la siguiente. Un mismo viajero también puede completar la misión. Para ver cómo contribuyó cada uno, abrí el [resumen de la última ronda](resumen-ronda.md) en la mesa.

Al ganar la sala con el objetivo cumplido, cada viajero recibe **una moneda adicional**, hasta el máximo de 50. El pago ocurre al pasar al descanso, antes de abrir cofres o comprar. Una derrota deja el premio sin cobrar incluso si el grupo ya había alcanzado el contador. El importe y la distribución son políticas de balance de la demo.

## Distribución

| Modo | Primer combate | Segundo combate | Tercero | Cuarto | Quinto |
| --- | --- | --- | --- | --- | --- |
| Campaña, patio | Tres bajas | Dos combos | Jefe sin bajas | — | — |
| Campaña, Santuario | Victoria rápida | Rescatar y ganar | Jefe sin bajas | — | — |
| Campaña, Forjas del Abismo | Apoyos ejecutados | Esquives del grupo | Jefe sin bajas | — | — |
| Abismo, oleadas 1 a 5 | Tres bajas | Dos combos | Rescatar y ganar | Victoria rápida | Jefe sin bajas |
| Abismo, oleadas 6 a 10 | Apoyos ejecutados | Esquives del grupo | Rescatar y ganar | Victoria rápida | Jefe sin bajas |

En el Abismo la secuencia se repite cada diez oleadas. Por ejemplo, en la 16 vuelven los apoyos y en la 17, los esquives.

Si la compañía carece de una pareja de clases con combo, **Victoria rápida** sustituye a **Dos combos**. En Hardcore y Tontín, donde la primera baja termina la partida, **Tres bajas** sustituye a **Rescatar y ganar**. El laboratorio, el duelo final con el Anfitrión y las partidas sin planificación táctica quedan fuera.

## Guardado y pruebas

El [motor](../packages/core/src/side-quest.ts) asigna la misión sin consumir tiradas. El servidor guarda el objetivo y su contador en `dungeon.quest` junto con la resolución de la acción. El juego usa esa misma transición para acreditar las monedas y registrar `QUEST_REWARD`. Abrir el cofre, reconectar o avanzar desde el descanso no vuelve a pagar.

Si retomás una sala empezada antes de la versión 1.0, conservás la misión que tenía y su progreso. Una sala antigua sin misión sigue así hasta el próximo combate.

Las [pruebas del motor](../packages/core/src/side-quest.test.ts) cubren selección, progreso, rescate, derrota, topes y recarga. Las [pruebas del Abismo](../packages/core/src/abyss.test.ts) comprueban el premio junto al oro de la quinta oleada. Las [pruebas de interfaz](../apps/web/src/features/side-quest.test.tsx) verifican el anuncio del resultado y el contrato público.
