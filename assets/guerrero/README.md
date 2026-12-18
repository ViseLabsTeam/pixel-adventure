# Assets del guerrero

Hay siete GIF originales y un MP4 con la caminata lateral. `animacion_pasiva.gif` y `indie.gif` tienen contenido binario idéntico. Las siete categorías del [paladín](../paladin/README.md) sirven de referencia. Ver también el [inventario general](../../docs/assets.md).

## Archivos disponibles

Los GIF originales tienen un lienzo de **720 × 486** y transparencia declarada. La duración corresponde a una pasada según los retardos del GIF.

| Archivo | Fotogramas | Duración | Contenido observado |
| --- | ---: | ---: | --- |
| [indie.gif](indie.gif) | 29 | 1,16 s | Reposo del personaje con espada; equivalente visual de pasiva/idle. Se conserva el nombre `indie`. |
| [animacion_pasiva.gif](animacion_pasiva.gif) | 29 | 1,16 s | Copia recibida del mismo reposo; es la fuente de la receta visual de demo. |
| [corte.gif](corte.gif) | 192 | 7,95 s | Corte de espada con estela clara; equivalente visual del ataque básico. |
| [especial_.gif](especial_.gif) | 192 | 7,95 s | Corte y efecto de fuego; categoría visual de especial. |
| [ultimate.gif](ultimate.gif) | 185 | 7,66 s | Secuencia con salto/impacto y efectos de energía, fuego y humo; categoría visual de ulti. |
| [caminata_w.gif](caminata_w.gif) | 53 | 2,16 s | Caminata W, asignada a subida (−Y) en la demo. |
| [caminata_s.gif](caminata_s.gif) | 40 | 1,62 s | Caminata S, asignada a bajada (+Y) en la demo. |

Las equivalencias organizan los recursos observados. No fijan daño, costos, alcance ni efectos mecánicos de habilidades.

## Tablero y visor

En el [visor del guerrero](http://127.0.0.1:8088/animaciones?personaje=warrior) compará **Original** y **En juego** para revisar las siete animaciones aprobadas. La partida usa la iluminación refinada y los efectos dirigidos a la casilla objetivo. En el visor podés desactivar esos efectos para revisar el gesto de cada ataque.

La ulti en juego enlaza las poses de `ultimate.gif` sin salto. El guerrero mantiene los pies en su casilla mientras gira la espada, la baja, la clava en el suelo y luego la retira. Desde la grieta avanza un frente de fuego hasta la casilla vecina elegida, donde estalla y deja brasas.

La carga azul, el rayo y el fuego se dibujan por separado para evitar recortes. Los originales se conservan intactos.

## Caminata lateral

El original [caminataX.mp4](caminataX.mp4) mide 1280 × 720 y dura aproximadamente 10,03 s. Muestra al guerrero de perfil hacia la derecha sobre fondo verde. El derivado transparente [lateral.gif](lateral.gif) contiene un ciclo de 32 cuadros de 256 × 180, con 40 ms por cuadro. El visor y el tablero reproducen esos cuadros en 2 s por casilla y los reflejan para caminar hacia la izquierda. W sigue asignada a subida y S a bajada.

El GIF derivado queda versionado. Para volver a extraerlo desde el MP4 ejecutá `node scripts/prepare-warrior.mjs` desde la raíz con Microsoft Edge instalado. El [conversor](../../scripts/prepare-warrior.mjs) decodifica el video local, elimina el verde, busca dos poses cercanas para cerrar el ciclo y guarda el GIF. Después, `pnpm assets:prepare` reconstruye [walk.png](generated/walk.png) y [animations.json](generated/animations.json) según la [receta](../../packages/content/actor-recipes.json). La preparación habitual solo necesita el GIF ya generado.

## Integración pendiente

Se revisaron metadatos y cinco muestras de cada GIF. El generador prepara manifiesto, recursos derivados, punto de apoyo y escala respecto del paladín. Se comprobó el especial del guerrero en el tablero. La clasificación visual de corte/especial/ulti no sustituye la definición de habilidades del reglamento.

## Integración de demo — 16/10/2026

Originales conservados en esta carpeta. El proceso `pnpm assets:prepare` genera [portrait.png](generated/portrait.png) desde el primer fotograma, con recorte transparente y escala proporcional. El retrato se usa en ficha, selección y tablero; el desplazamiento del tablero interpola posiciones. La segunda iteración añade secuencias animadas; las orientaciones completas quedan pendientes. Ver [contrato de demo](../../docs/demo.md).

### Integración de demo: segunda iteración

Spritesheets derivados y animations.json en generated, reproducibles con `pnpm assets:prepare`. Asignaciones, tiempos originales y fallbacks documentados en [inventario general](../../docs/assets.md#animaciones-de-demo). Originales conservados.

Las hojas originales conservan todos los fotogramas. En juego se seleccionan poses limpias para separar los efectos de ataque. El tamaño visual es 1,5 casillas (paladín 1,6) sin ampliar colisión. Todas las caminatas se reproducen durante 2 s por casilla. La ficha móvil usa el derivado animado `generated/idle-portrait.webp` de `animacion_pasiva.gif`.
