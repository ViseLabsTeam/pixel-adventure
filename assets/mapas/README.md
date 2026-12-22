# Assets de escenario

## Inicio y sala de espera

El fondo de Umbral muestra a tres viajeros junto a una fogata frente al castillo iluminado por la luna. La ilustración se generó con la herramienta de imágenes integrada. El [preparador de recursos](../../scripts/prepare-assets.mjs) convierte el [PNG original](umbral-twilight.png) en el [WebP de la portada](generated/umbral-twilight.webp) y registra su ruta en `titleScreen` del [manifiesto](../manifest.json).

## Cámara del tesoro

El [fondo original de la sala](treasury.png) se generó para Umbral con la herramienta de imágenes. Los héroes, los cofres y las piezas se dibujan por separado en el cliente. El [preparador de recursos](../../scripts/prepare-assets.mjs) empaqueta el [fondo WebP](generated/treasury.webp) a partir del PNG, sin modificar los mapas jugables ni sus colisiones.

El patio de las ruinas es el escenario inicial. El [Santuario de la Luna Sumergida](#santuario-de-la-luna-sumergida) se puede explorar en una vista independiente del nivel 2. Ver el [inventario general](../../docs/assets.md) para el resto del arte.

## Imágenes fuente

| Archivo                                  | Formato | Dimensiones |        Tamaño |
| ---------------------------------------- | ------- | ----------- | ------------: |
| [Scene_Overview.png](Scene_Overview.png) | PNG     | 1200 × 1200 | 836.279 bytes |
| [moon-props.png](moon-props.png) | PNG | 1254 × 1254 | 2.220.105 bytes |
| [umbral-twilight.png](umbral-twilight.png) | PNG | 1672 × 941 | 2.060.836 bytes |

`Scene_Overview.png` muestra una vista general de un escenario de ruinas con vegetación, caminos, muros, escaleras, cofres y plataformas. Se revisó la imagen completa. Es una composición visual plana: la presencia de esos elementos no les asigna colisión, botín ni comportamiento de juego.

## Patio de las ruinas

- Disponible: imagen de referencia o posible fondo del escenario.
- Demo: mundo lógico de 58 × 70 casillas; ventana visible de unas 10 × 10, casilla visual de 70 píxeles y cámara que sigue al personaje activo.
- Demo: bloqueos, apariciones, cofres, fuente y salida definidos en el preset. Diseño definitivo pendiente.
- No recibidos: mapa editable de Tiled o exportación lógica, tileset separado y capas individuales. Una capa lógica propia permitiría usar la imagen como fondo; no se necesita inventar archivos de origen para hacerlo.
- No recibidos como recursos independientes: los cofres, árboles y otros elementos que aparecen integrados en la imagen. Para animarlos o permitir cambios visuales separados se necesitará material específico o un proceso de preparación definido.

## Pilares del patio

El [preset de la demo](../../packages/content/src/prototype.ts) añade cinco puntos de interacción sobre el fondo de las ruinas. Los puntos de los pilares 3 y 4 están desplazados hacia el camino junto al muro del este para que el grupo pueda alcanzarlos.

| Pilar | Casilla de interacción (x, y) |
| --- | --- |
| 1 | (5, 1) |
| 2 | (23, 1) |
| 3 | (22, 22) |
| 4 | (23, 30) |
| 5 | (6, 30) |

Cada pilar se activa una vez desde la casilla indicada o una vecina ortogonal. Al completar los cinco en cualquier orden aparece el Rey de los Goblins (100 puntos de vida provisionales) en una casilla libre cerca del jugador que activó el último. La salida requiere derrotarlo y eliminar a los demás enemigos. Las campañas antiguas sin pilares conservan su mapa y su condición de salida.

## Integración

La demo usa la imagen como fondo con propiedades lógicas independientes y marcadores superpuestos. [collision.json](collision.json) es la fuente editable de muros, troncos y siluetas de los siete árboles grandes visibles. [mapa_con_arqueros.json](mapa_con_arqueros.json) es la fuente vigente: incluye 41 enemigos, entre ellos 11 arqueros, 11 cofres, ocho plantas y cuatro apariciones. [collisionV2.json](collisionV2.json) conserva la versión de prueba anterior, incorporada el 20/10/2026. Conserva 1197 bloqueos y seis copas; la silueta noroeste sigue vacía y tres árboles no tienen tronco marcado. Los arbustos, rocas y objetos menores siguen fuera del trazado. [collision-pre-v2.json](collision-pre-v2.json) conserva el mapa anterior a esta incorporación; el archivo V2 original no se modifica.

## Integración de demo — 16/10/2026

[Escenario WebP](generated/courtyard.webp) derivado del original por `pnpm assets:prepare`. El [preset](../../packages/content/src/prototype.ts) define límites, bloqueos, apariciones, cofres y zonas de demo por separado. La [máscara provisional](../../packages/content/src/courtyard-terrain.ts) delimita la silueta visible de las ruinas; los objetos individuales dibujados no tienen colisiones propias. No se recibieron capas editables ni tileset.

### Recuperación de carga

El tablero muestra progreso de carga y permite «Reintentar gráficos» sin reiniciar la partida cuando el fondo no está disponible. Una animación o su manifiesto ausente no debe impedir dibujar el mapa; se conserva el retrato de la clase como alternativa.

### Escala del piso

El fondo se amplía con escala 70/16: las piedras repiten una celda de 16 píxeles del original y cada una corresponde a una casilla lógica. El origen lógico (0,0) corresponde a (494,366) del PNG; la cámara muestra una ventana y se desplaza por el escenario, incluidos ejes negativos. La silueta transitable se genera desde el PNG. El trazado manual de `collision.json` genera [casillas bloqueadas](../../packages/content/src/courtyard-collision.ts) y capas PNG transparentes en `generated/` mediante `node scripts/prepare-map.mjs`, también invocado por `assets:prepare`. La copa solo modifica el orden visual; la colisión corresponde al tronco. El PNG original permanece intacto.

Con Vite en desarrollo, abrir `http://localhost:5173/map-editor.html`. Permite cargar otro PNG, ajustar origen/casilla/zoom, pintar o borrar muros y troncos, delinear árboles, ver las capas con un personaje de prueba e importar/exportar el JSON. El archivo descargado debe revisarse e incorporarse al repositorio para usarlo; el editor no cambia campañas ni la base de datos. La página no se incluye en el bundle de producción.

El mapa vigente agrega un revividor de prueba en `(10,-14)`, tanto en `collision.json` como en `mapa_con_arqueros.json`. La primera llegada queda dos casillas al sur, en `(10,-12)`; el editor lo representa con `R` azul. Su efecto y condiciones están en el [tutorial](../../docs/tutorial-editor-mapas.md).

El [tutorial](../../docs/tutorial-editor-mapas.md) explica cómo marcar también cuatro apariciones, cofres con `itemDefinition` e interactuables. El generador conecta estos puntos al preset de partidas nuevas. Las plantas entregan una vez el objeto configurado mediante `INTERACT`; el revividor recupera compañeros caídos sin entregar objetos. Otros efectos, como palancas, requieren reglas propias.

El editor también coloca, arrastra, selecciona y elimina enemigos desde el [catálogo](../../packages/content/enemy-recipes.json). `collision.json` guarda cada aparición con ID propio, tipo y coordenadas; `prepare-map.mjs` genera `courtyardEnemies` y el preset crea los enemigos desde esas ubicaciones. Los JSON anteriores sin esa sección conservan los tres enemigos originales definidos en [legacy-enemies.json](legacy-enemies.json); una lista vacía explícita elimina todos los enemigos para las partidas nuevas. No se modificaron los originales `collisionV1.json` ni `collision (1).json`.

## Apariciones para seis jugadores

En los mapas abiertos se conservan las cuatro posiciones originales de cada JSON. El catálogo agrega dos posiciones para el quinto y el sexto jugador según el orden del lobby. Las salas de la expedición tienen su propia distribución.

| Escenario | Jugador 5 | Jugador 6 |
| --- | --- | --- |
| [Patio abierto](../../packages/content/src/courtyard-spawns.ts) | `(7, -16)` | `(14, -16)` |
| [Santuario abierto](../../packages/content/src/moon-sanctuary.ts) | `(18, 45)` | `(24, 45)` |
| [Salas de la expedición](../../packages/core/src/dungeon.ts) | `(1, 5)` | `(0, 3)` |

## Santuario de la Luna Sumergida

El nivel 2 tiene una entrada al sur, seis casillas de aparición y una salida al norte. Los caminos sobre el agua permiten elegir rutas alternativas. La fuente de loto, los obeliscos y los árboles violetas sirven de referencia para orientarse. El [catálogo del Santuario](../../packages/content/src/moon-enemies.ts) distribuye 16 enemigos de cinco tipos, incluida Selene junto al portal norte.

### Plano y pasos

El [diseño editable](../../packages/content/moon-sanctuary.json) tiene 43 columnas y 51 filas. Cada casilla ocupa 32 × 32 píxeles. La esquina superior izquierda es `(0, 0)`. X crece hacia la derecha e Y hacia abajo. El [catálogo del mapa](../../packages/content/src/moon-sanctuary.ts) convierte la grilla en una máscara de movimiento que el visor recorre en cuatro direcciones.

| Símbolo | Terreno | ¿Se puede pisar? |
| --- | --- | --- |
| `~` | Agua | No |
| `.` | Piedra | Sí |
| `*` | Losa de interacción | Sí |
| `=` | Escalera | Sí |
| `+` | Puente | Sí |
| `o` | Pilar | No |
| `#` | Fuente | No |

Las cuatro primeras apariciones están en `(20, 44)`, `(22, 44)`, `(20, 45)` y `(22, 45)`. Para visitar la fuente, elegí la losa de sus pies en `(21, 25)`. La salida norte también se puede pisar en `(21, 7)`.

### Recorrer la vista previa

Con las dependencias instaladas, iniciá la web desde la raíz con `pnpm --filter @umbral/web dev`. Abrí [la vista del Santuario](http://localhost:5173/mapas/santuario). Funciona sin servidor de juego, Docker ni PostgreSQL.

1. El paladín empieza en la primera aparición al sur. Usá las flechas o WASD para avanzar de a una casilla. También podés tocar o hacer clic en una casilla transitable para seguir el camino más corto.
2. Activá **Grilla** para ver los límites. Con **Acercar y seguir** la cámara acompaña al paladín. **Mapa completo** recupera la vista general.
3. **Ruta** dibuja un camino sugerido a la salida. **Fuente lunar** y **Salida norte** inician el recorrido al destino elegido. Para explorar un camino alternativo, elegí una casilla intermedia de otro puente.
4. Tocá un enemigo en el mapa o elegí su retrato para ver una demostración del ataque, su habilidad, vida, alcance y movimiento. Con **Ver animaciones** podés [examinar el dibujo y sus efectos](../../docs/assets.md#enemigos-del-santuario). Cerrá la ficha con la cruz o Escape.
5. Con **Enemigos** podés ocultarlos y atravesar sus casillas. Mientras estén visibles, el paladín los rodea. Si estás sobre una casilla ocupada, apartate antes de volver a mostrarlos.
6. Tocá un objeto o abrí **Objetos** y usá **Elegir ubicación** para consultar su función, coordenadas y distancia. **Acercarme** marca el camino en dorado y mueve al paladín. Al llegar, la opción **Ruta** vuelve a señalar la salida si estaba activa.
7. **Volver al inicio** detiene la marcha y devuelve al paladín al sur. Llegar al portal solo indica que completaste el recorrido.

El visor permite consultar objetos y ataques sin abrir cofres, gastar cargas, resolver combates ni crear sesiones. **Jugar nivel 2** abre la entrada a una partida de práctica independiente que requiere el servidor del juego.

### Objetos del Santuario

El [catálogo de objetos](../../packages/content/src/moon-sites.ts) define 13 ubicaciones. La vista previa usa los [mismos dibujos](../../docs/assets.md#objetos-del-santuario) que el tablero. Ocultar enemigos mantiene bloqueadas las casillas de los cofres y los obeliscos.

| Objeto | Cantidad | Hasta dónde llega el paladín en el visor |
| --- | ---: | --- |
| Cofre lunar | 5 | A la casilla vecina horizontal o vertical con el camino más corto. |
| Loto de rocío | 4 | A la flor, que se puede pisar. |
| Altar de las almas | 1 | A la casilla del altar. |
| Obelisco de marea | 2 | A la casilla vecina accesible más cercana al paladín. |
| Fuente de loto | 1 | A la losa al sur del estanque. También podés tocar el agua de la fuente para abrir la ficha. |

### Arte y regeneración

La hoja de objetos [moon-props.png](moon-props.png) se creó con el generador de imágenes integrado. El [texto de generación](moon-props-prompt.txt) describe el portal, el árbol violeta, el obelisco y la fuente de loto. Conservá el PNG original para regenerar el escenario sin volver a generar los objetos.

Si cambiaste el plano o la hoja de objetos, ejecutá el [generador](../../scripts/prepare-sanctuary.mjs) desde la raíz y recargá el visor.

```sh
node scripts/prepare-sanctuary.mjs
```

El resultado es [generated/moon-sanctuary.png](generated/moon-sanctuary.png), un fondo de 1376 × 1632 píxeles. Si un sauce tapa el camino, el generador se detiene e indica la casilla afectada. Ajustá la posición o el tamaño del árbol en `trees` del plano y volvé a ejecutar el comando. El comando general `pnpm assets:prepare` también prepara este mapa y las animaciones del paladín.
