# Elyra, druida

Los cuatro GIF originales, de 720 × 480 píxeles con transparencia, contienen 12 cuadros de 80 ms cada uno. Se conservan intactos.

| Fuente | Dirección |
| --- | --- |
| [Elyra_D_derecha.gif](Elyra_D_derecha.gif) | Lateral hacia la derecha (+X) |
| [Elyra_A_izquierda.gif](Elyra_A_izquierda.gif) | Referencia hacia la izquierda (−X) |
| [Elyra_W_arriba.gif](Elyra_W_arriba.gif) | De espalda, hacia arriba (−Y) |
| [Elyra_S_abajo.gif](Elyra_S_abajo.gif) | De frente, hacia abajo (+Y) |

El tablero refleja la caminata derecha para mirar a la izquierda. Las tres secuencias de movimiento duran dos segundos por casilla, igual que las del [paladín](../paladin/README.md).

[El generador de Elyra](../../scripts/prepare-druid.mjs) toma el rostro, la trenza, las astas y el cayado de la primera pose lateral. El reposo tiene apoyo propio con los dos pies juntos. La capa de hojas cubre las uniones de los hombros y cada brazo se articula desde el codo hasta el brazal. Las tres técnicas desplazan el peso sin levantar las botas. El cristal cambia de luz durante la carga. Las hojas, espinas y raíces se dibujan en [la capa de efectos](../../apps/web/src/animation/support-spells.ts) según el destino.

Ejecutar `pnpm assets:prepare` para generar los dos retratos, las siete hojas de cuadros y [sus tiempos](generated/animations.json). El [visor de animaciones](http://127.0.0.1:8088/animaciones?personaje=druid&animacion=special) permite cambiar el blanco y apagar los efectos. Las reglas provisionales figuran en [la guía de la demo](../../docs/demo.md).
