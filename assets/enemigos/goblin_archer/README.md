# Assets del goblin arquero

Inventario revisado el 16 de diciembre de 2026. Se conservan los 16 GIF originales (225.690 bytes). Aunque sus nombres indican `64x64`, los lienzos recibidos miden **320 × 320 px** y tienen transparencia.

| Familia de archivos | Direcciones recibidas | Fotogramas | Duración original |
| --- | --- | ---: | ---: |
| `64x64 Goblin Archer Bow_idle_*.gif` | east, north, south, west | 4 | 480 ms |
| `64x64 Goblin Archer Bow_move_*.gif` | east, north, south, west | 6 | 600 ms |
| `64x64 Goblin Archer Bow_attack_*.gif` | east, north, south, west | 7 | 750 ms |
| `64x64 Goblin Archer Bow_arrow_*.gif` | east, north, south, west | 6 | 510 ms |

## Integración de demo

La partida usa **nueve animaciones aprobadas**. Reposo, caminata y ataque básico tienen cada uno una vista lateral (`east`), una hacia arriba (`north`, −Y) y una hacia abajo (`south`, +Y). La vista lateral se refleja para mirar a la izquierda. Canvas refina las poses a partir de los fotogramas originales, sin cambiar los GIF, las estadísticas ni los tiempos de juego.

El disparo usa las variantes verticales cuando la distancia en Y supera la distancia en X. Las caminatas duran 2 segundos por casilla y conservan todos los fotogramas. El arquero mide 84 px y ocupa una casilla.

### Disparo y flecha

El arquero hace el gesto en su casilla. A los 460 ms de los 750 ms del ataque sale una flecha independiente con una estela ámbar. La punta llega al centro de la casilla objetivo incluso en diagonal o a una casilla de distancia. Los cuatro primeros fotogramas de [`arrow_east`](64x64%20Goblin%20Archer%20Bow_arrow_east.gif) se recortan sin la sombra para el vuelo. Los dos últimos forman el destello de acierto en el destino. El servidor decide el resultado del ataque.

`pnpm assets:prepare` prepara el retrato, las hojas de fotogramas y sus metadatos en `generated/`. La [hoja de la flecha](generated/projectile.png) contiene seis cuadros de 100 × 100 px y queda registrada junto con su fuente en el [manifiesto](../../manifest.json).

La [receta de actor](../../../packages/content/actor-recipes.json) se complementa con los reposos `north` y `south`. El tablero y el visor comparten estos derivados, que conservan la ruta histórica `generated/preview/`. El [generador de reposos verticales](../../../scripts/prepare-archer-preview.mjs) se ejecuta con `pnpm assets:prepare`. Para regenerar solo esos dos clips, ejecutá `node scripts/prepare-archer-preview.mjs` desde la raíz.

Quedan **disponibles, pendientes de asignación** las flechas `north`, `south` y `west`, y los GIF de reposo, movimiento y ataque `west`. Especial y ulti siguen sin definir para este enemigo.

El [catálogo compartido por servidor y editor](../../../packages/content/enemy-recipes.json) incluye `goblin-archer` («Goblin arquero»), con alcance 3, movimiento 1 y vida 14 como **valores provisionales de prueba**.

Se inspeccionaron metadatos de los 16 originales y el primer fotograma del reposo east. La inspección de metadatos y la generación no acreditan por sí solas una prueba visual completa del combate. Referencia de categorías: [paladín](../../paladin/README.md) e [inventario general](../../../docs/assets.md).

## Comparación en el visor

En [`/animaciones`](http://127.0.0.1:8088/animaciones) compará **Original** y **En juego** con controles sincronizados. Probá el reflejo en las vistas laterales y elegí distintas casillas para revisar la trayectoria de la flecha.
