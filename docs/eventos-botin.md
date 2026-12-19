# La votación y el botín de la compañía

En cada [sala del tesoro](demo.md#expedición-por-fases) que precede a otro combate, abrí tu cofre y votá **a favor** o **en contra** desde el celular. Cada viajero tiene un voto, incluso si cayó en combate. La mesa muestra la propuesta, el recuento y el resultado. También podés usar el [encuentro opcional](demo.md#encuentros-entre-fases) de la sala y elegir talentos.

Al recibir todos los votos, el servidor aplica la decisión una sola vez. Se necesita más de la mitad de los votos a favor. Con dos jugadores tienen que estar de acuerdo los dos. Con seis, hacen falta cuatro. Si empatan, la compañía sigue de largo. Después de la votación, cada viajero toca **Estoy listo**. El tesoro de Varkhul cierra la expedición sin otro encuentro ni votación.

## Desde tu celular

1. **Abrí**. Elegí la poción y tocá **Abrir mi cofre**. Mirá la mesa para ver el premio. Si no hay lugar para la pieza anterior, liberá espacio en **Bolsa y pociones**.
2. **Votá**. Al emitir tu voto, la propuesta se pliega. Tocá la cinta del recuento para volver a leer el trato y consultar tu decisión. La mesa muestra un sello junto a cada viajero que abrió el cofre mientras sigue la votación.
3. **Preparate**. Podés elegir talentos mientras esperás. Desplegá **Encuentro opcional** para visitar al personaje o interactuar con el objeto de la sala. El mercader y el herrero muestran el precio y, si podés pagar, el saldo que te quedaría. Las tres muescas del yunque acompañan los golpes al grabar la runa. Si confirmás con puntos de talento pendientes, los conservás.

## Las cinco propuestas

| Propuesta | Qué pasa si la aceptan |
| --- | --- |
| Mercader de la niebla | Cada viajero con al menos una moneda y recurso por recuperar paga una moneda y recupera hasta 100 de recurso. Se toma el saldo al cerrar la votación. |
| Altar de sangre | Todos empiezan la próxima fase con el 75 % de su vida y ganan +3 de daño durante esa fase. |
| Habitación secreta | Cada viajero encuentra dos monedas. |
| El dado del Anfitrión | Un solo D2 decide por todo el grupo. Con 1, cada viajero gana tres monedas. Con 2, cada uno pierde una, sin contraer deudas. |
| Maldición del umbral | La pieza del cofre de cada viajero se vuelve legendaria y maldita. Todos entran en la próxima fase con el 75 % de vida. |

El 75 % se calcula sobre la vida máxima, redondeando hacia abajo con un mínimo de 1 PV. Si también aceptaste un pacto personal o te mordió el mimético, la reducción se aplica una sola vez. Los bonos de daño se suman. El monedero admite hasta 50 monedas.

## Elegir equipo

En **Inventario** tocá una pieza para abrir el [códice de equipo](../apps/web/src/features/gear-comparison.tsx). Compará lo equipado con la pieza en la mano o revisá qué perderías al retirarla. El códice indica los cambios en el aporte del equipo, las runas, las maldiciones y los bonos de conjunto. En el tesoro, tocá **Ver atributos** sobre el premio o abrí **Bolsa y pociones** y elegí **Comparar** junto a una pieza. Los poderes de las armas legendarias dependen de su inscripción.

| Inscripción | Poder |
| --- | --- |
| Precisión | **Primer filo** suma 4 al daño de ataque contra cada blanco que tenga más de la mitad de su vida. |
| Agilidad | **Eco veloz** recupera hasta 50 de recurso si la habilidad especial hace daño. |
| Esquive | **Sed de luna** recupera hasta 4 PV al hacer daño con un ataque. |

Los efectos de recuperación se activan una vez por ataque, incluso con varias flechas o blancos. No se activan con un contraataque, daño periódico ni una habilidad que solo otorga protección. Tienen en cuenta el máximo de vida o recurso del personaje.

Cada clase tiene su propio conjunto. Los bonos de dos y cuatro piezas figuran en la ficha del objeto. Con las seis ranuras del mismo conjunto, la ulti que hace daño recupera hasta 50 de recurso. Se cuentan casco, pechera, arma, botas, guantes y piernas.

Cada pieza **maldita** equipada suma 3 de daño y resta 2 de armadura y de resistencia mágica, con un mínimo de cero en cada defensa. La maldición permanece en la pieza al guardarla, pero su efecto se desactiva en la bolsa. La transformación conserva identidad, clase, ranura, inscripción, conjunto y runa, sin ocupar otro espacio. Mientras se vota la maldición, la pieza del cofre se puede guardar o equipar y se puede descartar una vez que se resuelva la propuesta.

## Guardado y compatibilidad

La propuesta se determina al abrir el primer cofre usando dos sorteos del servidor ya realizados, la parada del camino y la inscripción de la pieza. El orden rota según la fase. Así pueden aparecer las cinco propuestas con probabilidades ligeramente distintas. La apertura conserva su única tirada de botín. Las cifras de balance son provisionales.

El [motor](../packages/core/src/council.ts) guarda la propuesta, los votos y el desenlace en la parada. El [protocolo](../packages/protocol/src/index.ts) acepta únicamente la decisión del jugador en `ROAD_VOTE`. La identidad proviene de su sesión. La apuesta solo se tira cuando termina la votación con mayoría a favor. Un reintento confirmado recupera el recibo de la operación.

Un guardado anterior con cofres ya abiertos y sin votación continúa con el flujo anterior hasta la siguiente sala. Si un control anterior envía `READY_ROOM` sin votar, su confirmación cuenta como voto en contra. Al pasar de fase se quita la parada y se conservan el historial de salas malditas y las piezas obtenidas. La marca del altar se borra al terminar el combate siguiente.

Las pruebas cubren [votos y efectos](../packages/core/src/council.test.ts), [recuperación y proyección](../apps/server/tests/road-save.test.ts) y [presentación en mesa y celular](../apps/web/src/features/council.test.tsx).
