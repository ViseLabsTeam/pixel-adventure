# Assets del paladín

Inventario revisado el 15 de octubre de 2026. **Conjunto completo de referencia**, según la indicación del responsable: siete GIFs. Comparación con las demás clases y faltantes en el [inventario general](../../docs/assets.md).

## Archivos disponibles

Todos los archivos tienen un lienzo de **720 × 480** y transparencia declarada. Duración: suma de los retardos de una pasada del GIF, sin contar repeticiones.

| Archivo | Fotogramas | Duración | Contenido observado / referencia |
| --- | ---: | ---: | --- |
| [animascion_pasiva.gif](animascion_pasiva.gif) | 27 | 1,08 s | Reposo con escudo; se conserva el nombre original. |
| [caminata.gif](caminata.gif) | 20 | 0,79 s | Caminata general; correspondencia con los ejes pendiente. |
| [caminata_W.gif](caminata_W.gif) | 54 | 2,20 s | Caminata vista de espalda; subida (W, −Y). |
| [caminata_s.gif](caminata_s.gif) | 96 | 3,95 s | Caminata frontal; bajada (S, +Y). |
| [ataque_basico_.gif](ataque_basico_.gif) | 57 | 2,33 s | Ataque con escudo. |
| [proteccion_.gif](proteccion_.gif) | 179 | 7,41 s | Especial con efecto luminoso alrededor del personaje. |
| [ulti.gif](ulti.gif) | 240 | 9,95 s | Ulti con escudo y efecto luminoso amplio. |

Los nombres de las animaciones describen el material recibido. Las [reglas del paladín](../../docs/demo.md#habilidades-del-paladín) detallan los efectos, costos y decisiones provisionales de la demo.

## Tablero y visor

En el [visor del paladín](http://127.0.0.1:8088/animaciones?personaje=paladin) compará **Original** y **En juego** para el reposo, las tres caminatas, el básico, el especial y la ulti. Activá y desactivá **Efectos** para distinguir el gesto del paladín de los efectos añadidos. Los siete GIF originales se conservan intactos.

- **Básico**. Elegí una casilla vecina para dirigir el golpe de escudo.
- **Impacto consagrado**. Una cúpula protege al paladín y cuatro destellos señalan las casillas ortogonales. La mejora alcanza a los aliados vivos que las ocupan al lanzar la habilidad.
- **Juicio del guardián**. La animación parte de [ulti.gif](ulti.gif). El escudo se carga de electricidad y golpea el suelo. Saltan escombros y se expanden dos ondas doradas completas alrededor del paladín. Ambas ondas representan un único ataque sobre las ocho casillas vecinas, incluidas las diagonales.

## Direcciones y disponibilidad

- La caminata antes pendiente como `caminata_S` ya está disponible en `caminata_s.gif`.
- La corrección vigente asigna **W → −Y** y **S → +Y**. El manifiesto conserva todos los fotogramas y distribuye sus retardos para que W, S y la caminata lateral duren 2 s por casilla.
- Un fotograma del original con retardo cero recibe 100 ms antes del ajuste proporcional. Los GIF fuente mantienen sus duraciones originales.
- Respetar los nombres reales `caminata_W.gif` y `caminata_s.gif` en las rutas. La caminata general sirve para la horizontal y se refleja para la izquierda.
- No falta ningún archivo respecto del conjunto de referencia indicado. El mapeo de ejes y la preparación para el motor son tareas de integración.

## Estado de integración

Los GIFs están disponibles como recursos fuente. Se revisaron metadatos y cinco muestras de cada animación; se integraron secuencias completas en el tablero de demo. Los originales conservan todos los fotogramas y tiempos. El manifiesto de demo define los tiempos de movimiento y el punto de apoyo. Ver los pendientes comunes en el inventario general.

## Integración de demo — 16/10/2026

Originales conservados en esta carpeta. El proceso `pnpm assets:prepare` genera [portrait.png](generated/portrait.png) desde el primer fotograma, con recorte transparente y escala proporcional. El retrato se usa en ficha, selección y tablero; el desplazamiento del tablero interpola posiciones. La segunda iteración añade secuencias animadas; las orientaciones completas quedan pendientes. Ver [contrato de demo](../../docs/demo.md).

### Integración de demo: segunda iteración

Spritesheets derivados y animations.json en generated, reproducibles con `pnpm assets:prepare`. Asignaciones, tiempos originales y fallbacks documentados en [inventario general](../../docs/assets.md#animaciones-de-demo). Originales conservados.

Las hojas originales conservan todos los fotogramas. En juego se seleccionan poses limpias para separar los efectos de ataque. El tamaño visual es 1,5 casillas (paladín 1,6) sin ampliar colisión. Un paso reproduce una secuencia completa de caminata en 2 s; el guerrero ya tiene W y S, pero aún usa una caminata lateral provisional.

La ficha móvil usa [idle-portrait.webp](generated/idle-portrait.webp), un derivado animado y recortado de `animascion_pasiva.gif`. La selección y el tablero conservan sus recursos específicos; el GIF original no se modifica.
