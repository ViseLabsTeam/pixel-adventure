# Resumen de ronda en la mesa

En las [rondas simultáneas](combate-simultaneo.md) de la campaña y [El Abismo Eterno](abismo-eterno.md), la crónica de la mesa muestra los resultados de la última ronda completada de esa sala. Mientras el grupo decide su próxima posición o ataque, buscá **Ronda** y el número en la esquina inferior izquierda. Ahí se ven el daño infligido, el daño recibido, los PV curados y las bajas enemigas del grupo.

Si alguien ayudó a un aliado, la tarjeta también muestra los apoyos. Tocá **Detalle** para comparar los ocho valores por viajero, incluidos críticos, esquives y rescates. La fila **Grupo** suma cada columna. Los combos se cuentan para todo el grupo y aparecen sobre la tabla. Un apoyo cuenta cuando se ejecuta la orden de Proteger, Interceptar o Impulsar. Una intercepción preparada cuenta aunque el enemigo no llegue a golpear al aliado.

El reloj sigue corriendo mientras leés el resumen. Cerralo con la cruz o con Escape. El detalle se cierra al cambiar de etapa. En pausa, durante la resolución y mientras hay una ruleta o una animación pendiente, el combate tiene prioridad. Al terminar la sala, el resumen de la ronda final queda disponible en el descanso de la mesa o en el balance de la partida.

## Guardado

El [motor](../packages/core/src/round-summary.ts) guarda el contador de la ronda en curso junto con cada acción resuelta. Al pasar a otra ronda, ganar la sala o perder la partida, conserva el resultado de la ronda que terminó. Solo la [mesa](../apps/web/src/features/round-summary.tsx) recibe `roundSummary`. El [servidor](../apps/server/src/application/campaigns.ts) espera a que termine la animación pendiente y mantiene privado el contador en curso. Los celulares siguen recibiendo sus órdenes y estadísticas habituales.

Al reconectar la mesa se recupera el último resumen aunque los primeros eventos de esa ronda ya hayan salido de la crónica. La próxima sala empieza sin resumen. Si recuperás un guardado antiguo sin contador, el juego omite el resultado parcial. Empieza a registrar desde el comienzo de la siguiente ronda y muestra el resumen al finalizarla.

Las pruebas cubren el [cambio de ronda y la derrota](../packages/core/src/battle-plan.test.ts), la [victoria con misión](../packages/core/src/side-quest.test.ts), el [guardado y la privacidad](../apps/server/tests/plan-persistence.test.ts) y los [totales de la mesa](../apps/web/src/features/round-summary.test.tsx).
