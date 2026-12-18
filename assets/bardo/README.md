# Bardo · El trovador del trueno

El [generador del bardo](../../scripts/prepare-bard.mjs) contiene el dibujo original, la paleta y las poses articuladas. El personaje lleva jubón bordó, capa violeta, sombrero con pluma turquesa y un laúd de nogal. La mano izquierda sostiene el mástil y la derecha marca cada rasgueo. La inclinación del instrumento y la extensión de la pluma mantienen el retrato a escala con los demás héroes. El músico se inclina para tomar impulso y un brillo recorre las cuerdas al rasguear. Los efectos se dibujan en el juego, separados de la figura.

La preparación de recursos con `pnpm assets:prepare` escribe los derivados de esta clase en `generated/`. Cada hoja PNG contiene celdas transparentes de 256 × 256 píxeles en 16 columnas. El [manifiesto de animaciones](generated/animations.json) guarda los retardos, la escala y el anclaje de los pies. Para los retratos se usa el [primer cuadro](generated/portrait.png) o el [ciclo de reposo](generated/idle-portrait.webp), ambos con 320 píxeles de alto.

| Animación | Hoja | Cuadros | Duración |
| --- | --- | ---: | ---: |
| Reposo y parpadeo | [idle](generated/idle.png) | 12 | 1,60 s |
| Paso lateral hacia la derecha, reflejado para la izquierda | [walk](generated/walk.png) | 12 | 2,00 s |
| Espalda, W hacia arriba (−Y) | [walkUp](generated/walkUp.png) | 12 | 2,00 s |
| Frente, S hacia abajo (+Y) | [walkDown](generated/walkDown.png) | 12 | 2,00 s |
| Nota punzante, un rasgueo | [basic](generated/basic.png) | 12 | 1,44 s |
| Himno de valor, dos acentos | [special](generated/special.png) | 16 | 1,92 s |
| Acorde de trueno, crescendo y golpe final | [ultimate](generated/ultimate.png) | 24 | 2,64 s |

El [inventario general](../../docs/assets.md) detalla las categorías de referencia del paladín.
