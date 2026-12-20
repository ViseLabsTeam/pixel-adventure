# Nigromante

La [lámina original](source.png) de 1344 × 756 píxeles contiene cuatro vistas sobre fondo negro. El [generador](../../scripts/prepare-necromancer.mjs) toma de la referencia el rostro, la capucha, el manto, las botas, las manos y el cráneo con su gema. El torso se inclina sobre las piernas, la esclavina acompaña al hombro y el cayado gira sobre la empuñadura. Los reflejos verdes y violetas de la gema anuncian el lanzamiento.

El tablero usa el perfil derecho y su reflejo para mirar hacia la izquierda. La vista frontal se usa al bajar y la de espalda al subir. El [inventario general](../../docs/assets.md) explica las siete categorías que comparte con el paladín.

| Animación | Cuadros | Duración |
| --- | ---: | ---: |
| [Reposo y parpadeo](generated/idle.png) | 12 | 1,60 s |
| [Caminata lateral](generated/walk.png) | 12 | 2,00 s |
| [Espalda, W hacia arriba](generated/walkUp.png) | 12 | 2,00 s |
| [Frente, S hacia abajo](generated/walkDown.png) | 12 | 2,00 s |
| [Dardo fúnebre](generated/basic.png) | 12 | 1,44 s |
| [Alzar a los caídos](generated/special.png) | 16 | 1,92 s |
| [Legión de ultratumba](generated/ultimate.png) | 24 | 2,64 s |

Al ejecutar `pnpm assets:prepare`, se generan las hojas de 16 columnas con celdas transparentes de 256 × 256 píxeles, el [retrato](generated/portrait.png), el [reposo animado](generated/idle-portrait.webp) y el [manifiesto de tiempos](generated/animations.json). Cada cuadro indica la posición de la gema en la propiedad `focus`.

En el [visor del Nigromante](http://127.0.0.1:8088/animaciones?personaje=necromancer&animacion=ultimate) podés mover el blanco y desactivar **Efectos**. El básico inclina el cayado hacia el rival. El especial alza la mano libre y la definitiva golpea el suelo tras la carga. Los [efectos](../../apps/web/src/animation/necromancer-spells.ts) viajan desde la gema hasta la casilla elegida. Las calaveras del estallido son partículas del hechizo. La cantidad de aliados invocados depende de los cadáveres disponibles en la partida.
