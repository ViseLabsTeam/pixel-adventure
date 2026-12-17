# Eco errante

Arte original de la demo para `wisp`, enemigo que ya figura en el [catálogo](../../../packages/content/enemy-recipes.json). Los dos GIF tienen fondo transparente y un lienzo de 32 × 32 px.

| Fuente | Fotogramas | Duración | Uso |
| --- | ---: | ---: | --- |
| [idle.gif](idle.gif) | 12 | 1.200 ms | Reposo en bucle |
| [basic.gif](basic.gif) | 10 | 800 ms | Gesto de lanzamiento |

## Tablero y visor

El tablero y el [visor del Eco errante](http://127.0.0.1:8088/animaciones?personaje=wisp) comparten el [dibujo de reposo, vuelo y ataque](../../../apps/web/src/animation/echo.ts). Compará **Original** y **En juego** para revisar las diferencias con los dos GIF. El vuelo solo tiene la vista **En juego**.

El Eco ocupa una casilla. El orbe espectral sale a los 400 ms y llega a la casilla objetivo a los 800 ms. El destello de impacto aparece solo si acierta. Se conservan el alcance y el daño de la partida. Especial y ulti siguen sin definir. Las categorías del [paladín de referencia](../../paladin/README.md) sirven para comparar recursos visuales.

## Regenerar los GIF de referencia

Para editar los fotogramas, modificá el [generador de píxeles](../../../scripts/draw-wisp.mjs). Desde la raíz del proyecto, ejecutá los comandos en este orden.

```sh
node scripts/draw-wisp.mjs
pnpm assets:prepare
```

El primer comando vuelve a dibujar ambos GIF. Si ya tenés los GIF y solo necesitás preparar el retrato, las hojas de fotogramas y los metadatos de `generated/`, alcanza con el segundo. Ver también el [inventario general](../../../docs/assets.md).
