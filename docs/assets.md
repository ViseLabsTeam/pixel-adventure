# Inventario de assets y recursos pendientes

La interfaz usa [Pixel Operator](../assets/fuentes/pixel-operator/README.md), una fuente bitmap con variantes regular y negrita y licencia CC0 incluida. Es un recurso de UI separado de las imágenes de personajes y escenario contabilizadas abajo. La mesa usa además [efectos y música originales](../assets/audio/README.md) generados para este proyecto.

Revisión de personajes del **18 de diciembre de 2026**. Este inventario cubre las imágenes, el audio, los metadatos y su uso en la demo. El **paladín es el conjunto completo de referencia**, según la indicación del responsable. Completo describe su catálogo recibido, no el balance definitivo.

## Resumen actual

| Conjunto  | Imágenes fuente    | Dimensiones de origen      | Inventario y estado                                                                          |
| --------- | -----------------: | -------------------------- | -------------------------------------------------------------------------------------------- |
| Paladín   |              7 GIF | 720 × 480                  | [Completo como referencia](../assets/paladin/README.md).                                     |
| Guerrero  |              7 GIF + MP4 | 720 × 486 y vídeo | [W/S integradas y caminata lateral de perfil](../assets/guerrero/README.md). |
| Mago      |              8 GIF | 720 × 486                  | [Reposo, tres caminatas y tres lanzamientos temporales en juego](../assets/mago/README.md). |
| Arquera   |              7 GIF | 720 px de ancho            | [Jugable; reposo integrado](../assets/arquera/README.md).                                    |
| Druida | 4 GIF | 720 × 480 | [Caminatas de Elyra y poses derivadas](../assets/druida/README.md). |
| Bardo | Dibujo por código | 128 × 128 | [Siete secuencias y retratos](../assets/bardo/README.md). |
| Nigromante | 1 PNG | 1344 × 756 | [Cuatro vistas, siete secuencias y retratos](../assets/nigromante/README.md). |
| Inicio y sala de espera | 1 PNG | 1672 × 941 | [Castillo al anochecer](../assets/mapas/README.md#inicio-y-sala-de-espera). |
| Sala del tesoro | 1 PNG | 1672 × 941 | [Fondo de los seis cofres](../assets/mapas/treasury.png). |
| Patio de las ruinas | 1 PNG | 1200 × 1200 | [Fondo de la campaña y grilla lógica](../assets/mapas/README.md#patio-de-las-ruinas). |
| Santuario de la Luna Sumergida | 1 PNG | 1254 × 1254 | [Hoja de objetos del nivel 2](../assets/mapas/README.md#santuario-de-la-luna-sumergida) y [enemigos dibujados por código](#enemigos-del-santuario). |
| Maestro   |              3 PNG | 1920 × 1080 (2) y 75 × 111 | [Guía integrado en las pantallas](../assets/maestro/README.md).                              |
| Goblin    |              2 GIF | 160 × 160                  | [Reposo, caminata lateral y ataque en cuatro direcciones en juego](../assets/enemigos/goblin/README.md). |
| Goblin arquero |         16 GIF | 320 × 320                  | [Nueve animaciones refinadas en juego y flecha independiente](../assets/enemigos/goblin_archer/README.md). |
| Eco errante |            2 GIF | 32 × 32                    | [GIF de referencia y animaciones en juego de reposo, vuelo y orbe espectral](../assets/enemigos/wisp/README.md). |
| Dados     |              2 GIF | 320 × 320                  | [D6 y D20 integrados en el control y la mesa](../assets/dados/README.md).                    |

El inventario incluye **63 imágenes fuente** (55 GIF y 8 PNG) y un video MP4. El recuento excluye los derivados de `generated/`, el [GIF lateral del guerrero](../assets/guerrero/README.md#caminata-lateral) derivado del video y las animaciones dibujadas por código.

El [audio](../assets/audio/README.md) incluye un tema de inicio y, para la mesa, los cuatro WAV iniciales, 89 efectos adicionales y 18 temas instrumentales. Los 14 temas de combate incorporan dos capas que se mezclan según la salud del grupo. Proceden de un generador determinista propio sin muestras de terceros. Las partículas y los brillos de daño, equipo y poción se dibujan en Phaser.

Los emblemas del [camino al jefe](../apps/web/src/features/room-victory.tsx) se dibujan en SVG. El [arte de la sala del tesoro](../apps/web/src/features/treasure-actor-art.ts) dibuja las recompensas en píxeles según el equipo confirmado. En el [cofre mimético](../apps/web/src/features/mimic-art.ts), las fauces y la lengua se mueven delante del héroe. Los destellos acompañan al arma legendaria y las estrellas giran en torno al personaje mordido. Estas animaciones se proyectan en la mesa. Los dibujos por código quedan fuera del recuento de imágenes fuente.

Los [botones de ataque](../apps/web/src/features/skill-bar.tsx) usan tres íconos SVG por clase sobre una cuadrícula de 16 píxeles. El [inventario](../apps/web/src/features/hero-journal.tsx) reutiliza los dibujos del botín. El [herrero](../apps/web/src/features/smith-feedback.tsx) anima un martillo sobre el yunque en la mesa y los celulares. La [brujería del rey](../apps/web/src/board/royal-hex.ts) traza arcos de partículas desde el rey hacia la escolta en el tablero.

## Catálogo de referencia del paladín

La comparación utiliza siete categorías visuales. No exige el mismo nombre de archivo en todas las clases ni define efectos de habilidades.

| Categoría                    | Archivo de referencia   |
| ---------------------------- | ----------------------- |
| Reposo / animación pasiva    | `animascion_pasiva.gif` |
| Caminata general             | `caminata.gif`          |
| Caminata W, vista de espalda | `caminata_W.gif`        |
| Caminata S, vista frontal    | `caminata_s.gif`        |
| Ataque básico                | `ataque_basico_.gif`    |
| Especial                     | `proteccion_.gif`       |
| Ulti                         | `ulti.gif`              |

La corrección vigente asigna **`W → arriba (−Y)`** y **`S → abajo (+Y)`**. La caminata general se usa para derecha/izquierda y se refleja horizontalmente al mirar a la izquierda. No se agrega una cuarta caminata como faltante del paladín: el responsable estableció este conjunto como referencia completa.

## Comparación por personaje

`Disponible` indica un archivo que cubre visualmente la categoría. `Por asignar` indica recursos existentes cuyo uso exacto en el juego todavía no está definido. `Falta` indica que no se encontró un recurso equivalente dedicado.

| Categoría        | Paladín    | Guerrero                                                     | Mago                                                                           | Arquero                            |
| ---------------- | ---------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------ | ---------------------------------- |
| Reposo / pasiva  | Disponible | Disponible: `animacion_pasiva.gif` (`indie.gif` es idéntico) | Disponible: `animacion_pasiva.gif`                                             | Disponible: `animacion_pasiva.gif` |
| Caminata general | Disponible | Derivada de `caminataX.mp4` | Disponible: `caminata.gif`                                                     | Disponible: `caminata_.gif`        |
| Caminata W       | Disponible | Disponible: `caminata_w.gif`                                 | Disponible: `caminata_w.gif`                                                   | Disponible: `caminata_w.gif`       |
| Caminata S / +Y  | Disponible | Disponible: `caminata_s.gif`                                 | Disponible: `caminata_s.gif`                                                   | Disponible: `caminata_s.gif`       |
| Ataque básico    | Disponible | Disponible: `corte.gif`                                      | Mapeo temporal: `bola_de_fuego_.gif`                                           | Disponible: `basico_.gif`          |
| Especial         | Disponible | Disponible: `especial_.gif`                                  | Mapeo temporal: `ice.gif`                                                      | Disponible: `especial.gif`         |
| Ulti             | Disponible | Disponible: `ultimate.gif`                                   | Mapeo temporal: `zaaaaap.gif`; `ice_storm.gif` sigue como efecto independiente | Disponible: `ulti.gif`             |

Los tres GIF de lanzamiento del mago se conservan para comparar las secuencias originales. En el tablero, los tres ataques usan el gesto de `bola_de_fuego_.gif` y efectos independientes. El tornado `ice_storm.gif` sigue sin asignar.

## Recursos que faltan o requieren definición

| Conjunto                 | Pendiente concreto                                                                                                                                                                                         | Tipo                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Paladín                  | Ningún archivo de las siete categorías de referencia. Retrato, spritesheets y reproducción de acciones integrados en la demo.                                                                              | Integración.                                                                        |
| Guerrero | Caminata lateral integrada desde el original. | Integración. |
| Mago                     | Caminatas W/S recibidas; reposo integrado desde `animacion_pasiva.gif`.                                                                                                                                    | Integración.                                                                        |
| Mago                     | Asignar los lanzamientos y el tornado a las acciones visuales; identificar si hace falta otra animación tras esa asignación.                                                                               | Decisión de mapeo, no ausencia confirmada de todos los ataques.                     |
| Arquera                  | Reposo integrado desde `animacion_pasiva.gif`.                                                                                                                                                             | Integración.                                                                        |
| Patio de las ruinas      | Mundo 58 × 70 con silueta transitable provisional, trazado manual de muros/troncos y seis copas separadas; la silueta noroeste quedó vacía para redibujarla. Falta revisar objetos menores y diseño final. | Demo implementada; una copa y el diseño final pendientes.                           |
| Patio de las ruinas      | Capas, tileset o fuente editable si se necesita animar, separar o reutilizar elementos de la imagen.                                                                                                       | Material separado no recibido; no es imprescindible para usar la imagen como fondo. |
| Maestro                  | Sprite e ilustraciones recibidos; falta animación dedicada.                                                                                                                                                | Sprite estático integrado.                                                          |
| Enemigos, cofres y zonas | Los cofres y las zonas siguen con marcadores Phaser. El [goblin](../assets/enemigos/goblin/README.md#tablero-y-visor) reutiliza el paso lateral al subir y bajar porque falta arte vertical propio. | Integración parcial de demo. |

El [goblin arquero](../assets/enemigos/goblin_archer/README.md) usa una flecha derivada de `arrow_east`. El [Eco errante](../assets/enemigos/wisp/README.md) lanza un orbe. En ambos casos, el enemigo hace el gesto en su casilla mientras el proyectil viaja hacia la casilla del objetivo elegido por el servidor. El vuelo forma parte del tiempo del ataque. Con «Reducir movimiento» se omite el vuelo.

Para comprobarlo en la mesa, observá disparos horizontales, verticales y diagonales. Comprobá que el proyectil llegue al objetivo antes de revelar el resultado y que un fallo no muestre el destello de acierto. Repetí con «Reducir movimiento» y verificá que el resultado se muestre sin proyectil.

Los [dados D6/D20](../assets/dados/README.md) usan una pasada de 1,6 s en el control y la mesa. Los botones y la cara que muestra el resultado se dibujan en SVG. El [generador](../scripts/prepare-dice.mjs) obtiene los tiempos de los GIF originales.

El editor de mapas permite colocar y mover apariciones del [catálogo de enemigos](../packages/content/enemy-recipes.json). Las ubicaciones se guardan en `collision.json` y se generan para las partidas nuevas. El [tutorial](tutorial-editor-mapas.md) describe la edición y la incorporación al juego.

Los cofres, árboles, escaleras y otros elementos visibles en el PNG del patio llegaron integrados en una sola imagen. Siete árboles grandes tienen ahora recortes transparentes derivados del PNG para ordenar su copa frente a los personajes; no son objetos interactivos. Cofres y zonas mantienen marcadores de demo. No se encontraron archivos separados de iconos de inventario o interfaz; su necesidad y alcance se evalúan en la iteración correspondiente. Los sonidos de acción fueron creados en este proyecto y no provienen de los recursos gráficos recibidos.

## Comparar animaciones

1. Abrí [Animaciones](http://127.0.0.1:8088/animaciones) en otra pestaña con la demo de Docker en ejecución. Elegí un personaje y una animación del catálogo.
2. Pausá, reiniciá, cambiá la velocidad o mové la línea de tiempo para revisar el gesto. En el ataque básico del goblin arquero o del Eco errante, apuntá a distintas casillas y activá o desactivá los efectos para aislar el gesto del proyectil.
3. Con el [goblin arquero](../assets/enemigos/goblin_archer/README.md#comparación-en-el-visor), compará **Original** y **En juego**. Las vistas sincronizadas muestran las poses originales y las refinadas en Canvas para la partida. Revisá el reposo y la caminata de perfil, hacia arriba y hacia abajo. Usá el control de reflejo para mirar a la izquierda en las vistas laterales.
4. Probá el ataque básico del arquero sobre una casilla vecina y otra lejana. Comprobá en la vista **En juego** que la punta de la flecha llegue al centro de la casilla elegida. Para el tiro hacia arriba, el [tablero](../apps/web/src/board/archer-art.ts) reserva cuadros de 192 × 192 px para que se vea la punta desde el inicio.
5. Abrí el [goblin de las ruinas](http://127.0.0.1:8088/animaciones?personaje=goblin) y compará **Original** y **En juego** para el reposo y el ataque. La caminata lateral solo tiene la vista **En juego**. Elegí una de las cuatro casillas vecinas y pausá el ataque a los 250 ms para revisar el destello de acierto. El tablero muestra el resultado al terminar los 440 ms.
6. También podés elegir un GIF local para verlo al lado. El GIF se reproduce en su propio bucle, independiente de los controles de las vistas sincronizadas.

En reposo y caminata lateral, **Mirar a la izquierda** permite revisar el reflejo de todas las clases, incluidas la druida, el bardo y el nigromante. Para ver el margen que deja el [visor](../apps/web/src/preview/studio.tsx) a los efectos, apuntá al borde superior o inferior con el mago, el Eco errante o el goblin arquero. El margen conserva las mismas casillas de destino.

La vista previa descarta el GIF cuando cambiás la selección o salís. La comparación no guarda cambios en el catálogo ni en la partida. Para incorporar una variante al juego hace falta aprobación explícita.

### Mago y guerrero en juego

En el [visor del mago](http://127.0.0.1:8088/animaciones?personaje=mage) compará **Original** y **En juego** para revisar las [siete animaciones aprobadas](../assets/mago/README.md#tablero-y-visor). El tablero usa iluminación refinada y efectos de fuego, hielo y electricidad que parten de la mano hacia la casilla objetivo. La asignación a básico, especial y ulti sigue siendo temporal.

En el [visor del guerrero](http://127.0.0.1:8088/animaciones?personaje=warrior) compará **Original** y **En juego** para revisar las [animaciones aprobadas](../assets/guerrero/README.md#tablero-y-visor). La [caminata lateral](../assets/guerrero/README.md#caminata-lateral) reproduce 32 cuadros de perfil en dos segundos por casilla. En la ulti, el guerrero gira la espada, la baja, la clava y la retira sin saltar. Un frente de fuego avanza desde la grieta hasta el objetivo, estalla y deja brasas.

### Paladín y arquera en juego

El tablero incorpora las siete animaciones aprobadas de cada clase. Abrí el [paladín](http://127.0.0.1:8088/animaciones?personaje=paladin) o la [arquera](http://127.0.0.1:8088/animaciones?personaje=archer) y compará **Original** y **En juego** para revisar el reposo, las tres caminatas y los tres ataques. En el visor podés activar y desactivar los efectos añadidos. Los GIF originales se conservan intactos y la asignación a básico, especial y ulti sigue siendo provisional.

En el [paladín](../assets/paladin/README.md#tablero-y-visor), solo el básico se dirige a una casilla. El especial y la ulti tienen áreas distintas centradas en el personaje, según las [reglas de la demo](demo.md#habilidades-del-paladín). Al terminar el [especial](../apps/web/src/animation/paladin.ts), el paladín invierte el gesto inicial y mantiene el escudo delante del cuerpo. La ulti conserva el gesto de `ulti.gif` y añade una carga eléctrica en el escudo, escombros al golpear el suelo y dos ondas expansivas doradas completas.

En el especial y la ulti de la [arquera](../apps/web/src/animation/ranger.ts), la mano y el arco se reconstruyen con poses de la misma secuencia. Apuntá hacia abajo y pausá después de la suelta para comprobar que el arco siga en la mano y que no queden restos del disparo horizontal.

### Druida y bardo

Los dos personajes cubren las siete categorías del paladín. Los generadores conservan las hojas de animación, el retrato PNG, el retrato animado WebP y el manifiesto de cada clase en su carpeta `generated/`. Los [efectos de los ataques](../apps/web/src/animation/support-spells.ts) se dibujan por separado.

| Categoría | [Elyra](../scripts/prepare-druid.mjs) | [Bardo](../scripts/prepare-bard.mjs) |
| --- | --- | --- |
| Reposo | Pies apoyados, hombreras de hojas sobre los brazos, respiración, trenza y parpadeo | Postura con laúd, pluma y parpadeo |
| Caminata lateral | `Elyra_D_derecha.gif`, reflejada hacia la izquierda. Se conserva `Elyra_A_izquierda.gif` como referencia. | Perfil articulado y reflejo lateral |
| Caminatas W y S | `Elyra_W_arriba.gif` de espalda y `Elyra_S_abajo.gif` de frente | Espalda hacia −Y y frente hacia +Y |
| Básico | Espina silvestre | Nota punzante |
| Especial | Raíces ancestrales | Himno de valor |
| Ulti | Florecer eterno | Acorde de trueno |

Los proyectiles siguen el cristal del cayado y las cuerdas del laúd hasta el lanzamiento. Elyra dispara espinas, enreda al objetivo con raíces y hace florecer dos capas de pétalos en su ulti. El bardo combina notas y cuerdas en el himno, y rayos y ondas en el acorde final.

En el visor, elegí [druida](http://127.0.0.1:8088/animaciones?personaje=druid) o [bardo](http://127.0.0.1:8088/animaciones?personaje=bard). Revisá que la animación cambie al pasar de básico a especial y ulti, y que los efectos lleguen a la casilla elegida. Los tiempos de prueba son 1,60 s de reposo, 2 s por paso, 1,44 s de básico, 1,92 s de especial y 2,64 s de ulti.

### Nigromante

La [lámina original](../assets/nigromante/source.png) reúne las vistas de frente, espalda y ambos perfiles. El [generador](../scripts/prepare-necromancer.mjs) conserva el PNG y produce siete hojas en `assets/nigromante/generated/`, junto con los tiempos de cada cuadro, el retrato estático y el retrato animado. El [manifiesto](../assets/manifest.json) y la [receta de actor](../packages/content/actor-recipes.json) usan el identificador `necromancer`.

En el [visor del Nigromante](http://127.0.0.1:8088/animaciones?personaje=necromancer), compará el reposo, el paso lateral reflejado, la caminata de espalda hacia arriba y la frontal hacia abajo. Cada paso dura 2 s. Dardo fúnebre dura 1,44 s, Alzar a los caídos 1,92 s y Legión de ultratumba 2,64 s. Cambiá la casilla de destino para revisar la [capa de efectos](../apps/web/src/animation/necromancer-spells.ts) por separado. Usá [Osario](laboratorio.md#osario) para comprobar las reglas de invocación.

### Animaciones de enemigos en juego

El tablero y el visor comparten estos [cuatro diseños del patio](../apps/web/src/animation/enemy-designs.ts). La vista **En juego** permite revisar el reposo, el desplazamiento y el ataque de cada enemigo. Elegí distintas casillas para comprobar la dirección del efecto.

| Enemigo en el visor | Desplazamiento | Ataque | Fuente de dibujo |
| --- | --- | --- | --- |
| [Centinela del umbral](http://127.0.0.1:8088/animaciones?personaje=sentinel) | Marcha | Golpe de escudo | [sentinel.ts](../apps/web/src/animation/sentinel.ts) |
| [Serpiente del cofre](http://127.0.0.1:8088/animaciones?personaje=snake) | Deslizamiento | Mordida | [chest-snake.ts](../apps/web/src/animation/chest-snake.ts) |
| [Eco errante](http://127.0.0.1:8088/animaciones?personaje=wisp) | Vuelo | Orbe espectral | [echo.ts](../apps/web/src/animation/echo.ts) |
| [Rey de los Goblins](http://127.0.0.1:8088/animaciones?personaje=final-boss) | Marcha | Onda del cetro | [goblin-king.ts](../apps/web/src/animation/goblin-king.ts) |

El Eco errante conserva la vista **Original** para comparar sus GIF de reposo y ataque con las animaciones del tablero. Los nombres de los ataques describen su presentación visual y las reglas de combate se mantienen.

### Enemigos del Santuario

En la [vista previa del mapa](http://localhost:5173/mapas/santuario), tocá un enemigo o elegí un retrato. La ficha reproduce el gesto y dirige el efecto a una losa de muestra. Los [cinco personajes](../apps/web/src/animation/moon-enemies.ts) y sus [efectos](../apps/web/src/animation/moon-effects.ts) se dibujan por código en Canvas y se animan por separado del fondo. La hoja de objetos del escenario contiene los árboles violetas decorativos. El Sauce maldito tiene su propio dibujo animado.

| Ataque en el visor local | Habilidad de prueba |
| --- | --- |
| [Espectro lunar](http://localhost:5173/animaciones?personaje=moon-specter&animacion=basic) | Se teletransporta y ataca cuerpo a cuerpo. |
| [Guardián de cristal](http://localhost:5173/animaciones?personaje=crystal-guardian&animacion=basic) | Refleja parte del daño mágico directo. |
| [Sirena abisal](http://localhost:5173/animaciones?personaje=abyss-siren&animacion=basic) | Atrae al objetivo con su canto. |
| [Sauce maldito](http://localhost:5173/animaciones?personaje=cursed-willow&animacion=basic) | Inmoviliza al objetivo con raíces. |
| [Selene, reina del eclipse](http://localhost:5173/animaciones?personaje=selene&animacion=basic) | Amplía el área de su magia lunar a medida que pierde vida. |

Consultá el [catálogo de habilidades y apariciones](../packages/content/src/moon-enemies.ts) y los [controles del recorrido](../assets/mapas/README.md#recorrer-la-vista-previa). La demostración del visor no cambia la vida ni la posición de los personajes del mapa.

### Objetos del Santuario

Los [dibujos de los objetos](../apps/web/src/animation/moon-sites.ts) se superponen al fondo. El [catálogo](../packages/content/src/moon-sites.ts) identifica los cinco cofres, los cuatro lotos, el altar de las almas, los dos obeliscos de marea y la fuente de loto. Sus iconos se dibujan en Canvas y no añaden imágenes fuente al inventario.

En el [visor local](http://localhost:5173/mapas/santuario), tocá un icono o abrí **Objetos** para ver el dibujo ampliado y consultar su uso en una partida. **Acercarme** muestra la [ruta de visita](../assets/mapas/README.md#objetos-del-santuario). Los objetos del visor permanecen disponibles y la ficha de un cofre describe las posibilidades sin sortear botín.

## Recursos web

El [tablero](../apps/web/src/board/game-board.tsx) carga y prepara las animaciones de las clases que integran la partida. En los mapas abiertos conserva la precarga de enemigos que pueden aparecer durante el recorrido. El lobby y el visor siguen ofreciendo todas las clases.

Vite usa el [catálogo de recursos web](../apps/web/web-assets.ts) para servir las rutas de `/assets/` en desarrollo y emitirlas en `apps/web/dist` al compilar. El catálogo toma del [manifiesto](../assets/manifest.json) los retratos, las animaciones, los dados, los fondos y la tipografía con su licencia. Incluye también los reposos verticales del goblin arquero, los árboles, el Santuario y las imágenes del maestro. Vite empaqueta por separado los WAV que importa el [reproductor](../apps/web/src/ui/table-sound.ts).

Solo en desarrollo, el [editor](../apps/web/map-editor.js) pide directamente `mapas/Scene_Overview.png`, `mapas/collision.json` y `mapas/generated/trees.json`. Los GIF fuente de personajes quedan en el repositorio. La [imagen web de Docker](../infra/Dockerfile) toma los recursos de `apps/web/dist`.

## Preparación para integrar

- Mantener los originales y los nombres exactos, incluidos `indie.gif`, `animascion_pasiva.gif`, la W mayúscula y la s minúscula de las caminatas del paladín.
- Convertir a un formato de animación utilizable por el tablero con un proceso reproducible y un manifiesto; hay retratos estáticos derivados, fondo WebP y manifiesto; hay spritesheets animados derivados y metadatos por clase.
- Normalizar punto de apoyo, escala y posición entre archivos de 720 × 480 y 720 × 486 sin deformar al personaje. El tamaño del lienzo no equivale al tamaño del sprite o de una casilla.
- Conservar los tiempos originales como referencia. Las duraciones listadas en cada inventario son una pasada del GIF; no aprueban una velocidad final de reproducción ni la duración de una acción de juego.
- Revisar los límites de los efectos antes de recortar márgenes, especialmente proyectiles, fuego y tornado. Los GIFs declaran transparencia, pero la validación final sobre el tablero sigue pendiente.
- Cargar los recursos por pantalla y medir el tamaño de los derivados que descarga el control móvil.
- Mantener separadas la disponibilidad de arte y las reglas de habilidades, que siguen pendientes en el reglamento.

## Comprobaciones realizadas

En la primera revisión se inspeccionaron las dimensiones y los fotogramas de los 16 GIF iniciales, se decodificaron sus secuencias y se revisaron cinco muestras por animación: inicio, aproximadamente 25 %, 50 %, 75 % y final. Se revisó también el PNG completo del escenario. En esta iteración se leyeron metadatos y retardos de las ocho incorporaciones del guerrero y la arquera, se generaron sus hojas completas y se comprobó el retrato de la arquera y su carga en el tablero. Los tiempos se obtuvieron de los retardos codificados.

El 16/10 se inspeccionaron también las tres imágenes del maestro. Tras centralizar assets, los hashes Git de los 20 originales coinciden con los del índice anterior: la reorganización no modificó sus bytes.

La demo deriva retratos PNG estáticos del primer fotograma de la fuente de receta y `idle-portrait.webp` animados de los GIF pasivos de las cuatro clases iniciales. Esa selección es visual y no aprueba habilidades. `scripts/prepare-assets.mjs` genera los derivados, el escenario WebP y `assets/manifest.json`. Los originales no se descargan en los controles móviles.

Se comprobó la presentación estática y el desplazamiento entre casillas en Phaser. La segunda iteración añade secuencias completas para acciones de demo; no acredita el balance ni las orientaciones definitivas. La evidencia está en [estado del MVP](estado-mvp.md).

## Animaciones de demo

[Generador](../scripts/prepare-animations.mjs): todos los fotogramas de cada GIF, lienzos de 256 px, sin modificar originales. Las [recetas de actores](../packages/content/actor-recipes.json) describen carpeta, fuente de retrato, altura y clips de cada clase/tipo de enemigo; generador y tablero comparten el catálogo. Metadatos animations.json indican fuente, índices, retardos por fotograma, duración, origen y escala. Los retardos de ataque y reposo respetan el GIF; un retardo cero se presenta durante 100 ms. Los retardos de las caminatas se distribuyen proporcionalmente para que una pasada dure 2 s en cualquier dirección. El catálogo generado animation-timings.ts proporciona las mismas duraciones al servidor. Los bucles de reposo no bloquean turnos. Reducir movimiento conserva el estado sin reproducción; respeta el tiempo mínimo común. Eventos ya vistos no se reproducen al reconectar.

Paladín: reposo, caminata genérica horizontal, W hacia −Y y S hacia +Y, básico, protección como especial visual y ulti. Guerrero: reposo, tres ataques, W y S; para X usa 32 cuadros de perfil derivados de `caminataX.mp4`, reflejados al caminar hacia la izquierda. Mago y arquera: reposo animado desde `animacion_pasiva.gif`, caminata horizontal, W hacia −Y y S hacia +Y, y tres ataques visuales. Todas las caminatas disponibles reproducen todos sus fotogramas en 2 s. El goblin usa reposo, caminata lateral y ataque en cuatro direcciones. Los sprites se reflejan horizontalmente para mirar a izquierda/derecha. El mago usa temporalmente fuego para el básico, hielo para el especial y electricidad para la ulti. El tornado de hielo sigue pendiente. La aprobación de valores de demo no confirma estos mapeos como diseño final.

El generador produce `idle-portrait.webp` animado y recortado para las siete clases a partir del reposo de cada personaje. Sus retratos de selección siguen siendo PNG estáticos.

El cuerpo visual mide 105 px (1,5 casillas de 70 px); el paladín 112 px (1,6 casillas). El punto de apoyo y las colisiones siguen usando una sola casilla. Los efectos de ataque pueden extenderse fuera del cuerpo.

## Salas de combate

El [tablero de salas](../apps/web/src/board/dungeon-art.ts) dibuja las baldosas, los muros, las antorchas y las puertas de los tres niveles en una textura de Phaser. Cada baldosa de 32 píxeles corresponde a una casilla del mapa enviado por el servidor. Las columnas ocupan las posiciones bloqueadas. Los mapas abiertos siguen disponibles para los guardados anteriores.

La [presentación de los jefes](../apps/web/src/features/boss-stage.tsx) reutiliza las poses del tablero y dibuja en un lienzo las torres, los estandartes, el cielo y las partículas. La escena se reproduce en los controles y en la mesa durante la carga del tablero. Con movimiento reducido se conserva una pose fija.

Las [Forjas del Abismo](../apps/web/src/board/foundry.ts) combinan lava, torres encadenadas, rieles, vagonetas y ruedas de fundición. El [arte de sus enemigos](../apps/web/src/board/forge-art.ts) dibuja al minero de ceniza, el diablillo de lava, el carcelero de hierro, el herrero de las brasas y Varkhul. El tablero prepara reposo y caminata en atlas. Los cuerpos y los efectos dirigidos se dibujan por separado durante el ataque. La [capa de efectos](../apps/web/src/board/dungeon-layer.ts) añade marcas de peligro, partículas, luz y apariciones. Estos recursos se generan al mostrar el tablero y quedan fuera del inventario de imágenes fuente.
