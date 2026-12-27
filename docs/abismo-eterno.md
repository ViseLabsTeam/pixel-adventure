# El Abismo Eterno

En el inicio elegí **El Abismo Eterno**, marcá la dificultad y tocá **Crear una partida** o **Crear partida online**. Reuní de dos a seis viajeros y tocá **Comenzar la aventura**. La primera oleada empieza en el patio. La [guía de la mesa y los controles](abismo-interfaz.md) explica cómo consultar los próximos encuentros en **Tácticas**.

Cada cinco oleadas enfrentás a un jefe. En la 25 y sus múltiplos aparece en su lugar uno de los [tres soberanos](abismo-combate.md#soberanos). [Al derrotar al jefe](combate-dungeon.md#cómo-ganar-la-sala), su escolta muere y superás la oleada de inmediato. El grupo sigue peleando después de las Forjas.

## Entre oleadas

Cada viajero cobra **1 moneda** por victoria o **3** si había jefe. Cumplir la [misión opcional](misiones.md) suma otra moneda al ganar. Podés guardar hasta 50. Conservás la vida que te queda. Si la compañía sobrevive y la dificultad permite regresar, los caídos vuelven con el 25 % de sus PV máximos al iniciar la oleada siguiente.

Después de cualquier victoria, tocá [**Compartir**](eventos-botin.md#compartir-entre-viajeros) para entregar monedas, pociones u objetos compatibles de la bolsa. Elegí a un compañero y revisá la entrega antes de confirmarla. Hacelo antes de que cualquiera de los dos se marque listo. El oro recibido se puede gastar en ese mismo descanso si abrió el campamento.

Cada tres victorias se abre el **campamento**. Los viajeros en pie recuperan hasta el 50 % de sus PV máximos. Cada jugador puede comprar una vez en cada puesto durante ese descanso.

| Puesto | Monedas | Efecto |
| --- | ---: | --- |
| Mercader | 1 | Recuperás hasta el 35 % de tus PV máximos si estás vivo y herido. |
| Mercader | 2 | Recuperás hasta 150 puntos de recurso. |
| Herrero | 3 | Grabás una runa en el arma para sumar 2 de daño físico y mágico o en la pechera para sumar 2 de defensa y resistencia. La nueva runa reemplaza a la anterior. |

Cada diez victorias, votá una maldición desde el celular. Para avanzar, todos los viajeros que siguen participando del descanso deben votar. Gana la opción más votada. En un empate, recorré los asientos en orden de mesa. Decide el primer viajero que eligió una de las opciones empatadas.

- **Furia** suma 2 de daño a los golpes directos enemigos.
- **Coraza** suma un 20 % de los PV base a los enemigos.
- **Hambruna** suma 1 de daño a las trampas y reduce la curación del descanso en 10 puntos porcentuales, hasta un mínimo del 10 %.

Las maldiciones se acumulan durante el intento. Por ejemplo, tras vencer al jefe de la oleada 30, recibís 3 monedas de base, descansás y podés comprar y votar. Aprovechá para elegir talentos antes de confirmar. Cuando todos estén listos, empieza la oleada 31 con la nueva maldición.

## Gestionar una ausencia

Entre oleadas, si un viajero se desconecta antes de estar listo, quien coordina puede abrir **Gestionar ausencia** en la mesa. Con al menos un control conectado, elegí al viajero sin conexión y tocá **Confirmar ausencia**. Queda listo solo para este descanso y conserva el personaje, el equipo y el progreso.

Si toca elegir maldición, hace falta al menos un voto antes de confirmar la primera ausencia. La mesa conserva las compras y los votos que ya hizo el viajero. Si le faltaba votar, se lo excluye del recuento de esta oleada. La mesa no gasta sus monedas ni elige por él. Si regresa después de confirmar la ausencia, retoma las decisiones en la próxima oleada.

## Derrota y revancha

El intento termina si cae toda la compañía. En los modos de muerte permanente alcanza con una baja. Si caen en la oleada 11, la marca es **10 oleadas superadas**. Compará el resultado con los [diez mejores intentos del servidor](abismo-registros.md). Pedí revancha en la misma mesa para volver a la primera oleada y conservar el récord.

Las [reglas entre oleadas](../packages/core/src/abyss.ts) y sus [pruebas](../packages/core/src/abyss.test.ts) documentan el balance provisional y los límites de cada compra.
