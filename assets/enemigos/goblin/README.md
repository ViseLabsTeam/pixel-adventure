# Assets del goblin

Inventario de demo revisado el 16 de diciembre de 2026. Los dos GIF originales se conservan en esta carpeta y sus derivados en `generated/`.

| Archivo | Contenido | Fotogramas | Duración de una pasada |
| --- | --- | ---: | ---: |
| [Goblin_Enemy_32x32.gif](Goblin_Enemy_32x32.gif) | Reposo | 4 | 640 ms |
| [Goblin_Enemy_32x32_attack.gif](Goblin_Enemy_32x32_attack.gif) | Ataque básico visual | 4 | 440 ms |

El nombre `32x32` forma parte de los archivos recibidos; el lienzo GIF mide 160 × 160 px. `pnpm assets:prepare` genera un retrato, dos spritesheets y `animations.json`. El tablero reproduce el ataque completo, refleja horizontalmente el sprite cuando el objetivo queda a la izquierda y revela daño o fallo al terminar. El goblin es un enemigo de demo; sus estadísticas no son balance definitivo.

## Tablero y visor

El tablero y el [visor del goblin de las ruinas](http://127.0.0.1:8088/animaciones?personaje=goblin) comparten el [dibujo de las poses](../../../apps/web/src/animation/goblin-pose.ts) y el [efecto de contacto](../../../apps/web/src/animation/goblin-impact.ts). En el visor, **Original** y **En juego** permiten comparar el reposo de 640 ms y el ataque de 440 ms con los GIF recibidos.

La caminata lateral dura 2.000 ms por casilla. Solo se muestra **En juego** porque falta un GIF original de caminata. El tablero refleja el paso para mirar a la izquierda y reutiliza el mismo paso lateral en los desplazamientos verticales. Falta arte propio para subir y bajar.

Para probar el ataque cuerpo a cuerpo, elegí una casilla vecina arriba, abajo, a la izquierda o a la derecha. El goblin hace el gesto en su casilla. Solo si acierta aparece un destello en la casilla objetivo a los 250 ms. El tablero muestra el daño o el fallo al terminar el ataque, a los 440 ms.
