# La votación y el botín de la compañía

En cada [sala del tesoro](demo.md#expedición-por-fases) que precede a otro combate, abrí tu cofre y votá **a favor** o **en contra** desde el celular. Cada viajero tiene un voto, incluso si cayó en combate. La mesa muestra la propuesta, el recuento y el resultado. También podés usar el [encuentro opcional](demo.md#encuentros-entre-fases) de la sala y elegir talentos.

Al recibir todos los votos, el servidor aplica la decisión una sola vez. Se necesita más de la mitad de los votos a favor. Con dos jugadores tienen que estar de acuerdo los dos. Con seis, hacen falta cuatro. Si empatan, la compañía sigue de largo. Después de la votación, cada viajero toca **Estoy listo**. El tesoro de Varkhul cierra la expedición sin otro encuentro ni votación.

## Desde tu celular

1. Elegí la poción según su efecto y tocá **Abrir mi cofre**. Mirá la mesa para ver el premio. Si falta espacio para la pieza anterior, liberalo en **Bolsa y pociones**. Con el cinturón lleno podés abrir sin poción.
2. En **Consejo del grupo**, revisá el costo antes de votar. Podés consultar los atributos de tu premio. Al votar se pliega la propuesta. Tocá la cinta del recuento para volver a leer el trato.
3. En **Preparate**, elegí talentos y revisá tu equipo mientras votan los demás. Desplegá **Encuentro opcional** para visitar al personaje o interactuar con el objeto de la sala. El mercader y el herrero muestran el precio y el saldo que te quedaría. Mirá el porcentaje de vida al entrar antes de confirmar. Los puntos de talento pendientes se conservan.
4. Al cerrar el Consejo, mirá la mesa. Si anuncia un [pasaje](#pasajes-y-reliquias), tocá **Elegir reliquia** en el celular antes de marcar **Estoy listo**. Podés seguir de largo.

## Alquimista lunar y Cuervo de la fortuna

En las campañas de rondas simultáneas hay [ocho encuentros opcionales](demo.md#encuentros-entre-fases) con la misma probabilidad. El grupo comparte encuentro y cada viajero decide por su cuenta en estas dos nuevas paradas. Abrí el cofre, votá y desplegá **Encuentro opcional**. Revisá el saldo antes de tocar una opción. Podés seguir de largo.

- **Alquimista lunar.** Entregás 100 de recurso. **Brasa** suma 2 de daño, tanto físico como mágico. **Corteza** suma 2 de armadura y 2 de resistencia mágica. Cada mezcla dura el próximo combate. Con menos de 100 de recurso, el control indica cuánto te falta.
- **Cuervo de la fortuna.** Por una moneda, la **Pluma** suma 2 de esquive durante el próximo combate. También podés **Apostar** una moneda. El servidor tira un D2 una sola vez. Con 1, cobrás tres monedas y ganás dos netas. Con 2, perdés la moneda. La apuesta requiere un saldo de 1 a 48 para que entre el premio completo. Con 49 o 50 monedas todavía podés comprar la pluma.

El [motor](../packages/core/src/road.ts) descuenta el costo al resolver tu elección y registra el resultado en el mismo guardado. Al reconectar, volvés a ver tu decisión y el premio. Los [controles](../apps/web/src/features/road-stop.tsx) muestran el saldo previsto antes de elegir. Estos precios y efectos son provisionales.

## Compartir entre viajeros

En el descanso, tocá **Compartir** en tu celular. Podés hacerlo incluso antes de abrir el cofre para liberar una casilla. Tanto en la red local como en partidas online, los dos viajeros tienen que seguir preparándose. Al marcar **Estoy listo** o confirmar una ausencia se cierran las entregas de ese personaje hasta el próximo descanso.

1. Elegí al destinatario por asiento, nombre y clase.
2. Elegí una poción, una pieza de la bolsa o **Monedas**. Para las monedas, ingresá una cantidad entera que puedas pagar. Si el otro viajero ya tiene 47, puede recibir hasta 3.
3. Tocá **Revisar entrega**. Comprobá qué vas a entregar y a quién. Podés volver, cancelar o tocar **Confirmar entrega**. Si cambia la partida durante la revisión, volvé a comprobar los datos.

El servidor acredita la entrega completa una sola vez. Ambos celulares muestran la última entrega que los involucra en ese descanso. Cada objeto conserva su identidad, sus atributos y su origen. Hace falta una casilla libre en el cinturón para las pociones o en la bolsa para el equipo. La pieza debe ser compatible con la clase del destinatario. Las piezas equipadas, las que llevan una runa activa y el premio de un cofre con votación de maldición pendiente quedan fuera de la entrega.

Las mismas [reglas de entrega](../packages/core/src/transfers.ts) rigen [entre oleadas del Abismo](abismo-eterno.md#entre-oleadas).

## Gestionar una ausencia

Si un viajero pierde la conexión en el tesoro y todavía no está listo, quien coordina puede abrir **Gestionar ausencia** en la mesa. Elegí al viajero sin conexión, revisá el aviso y tocá **Confirmar ausencia**. Hace falta al menos un control conectado. Si el viajero volvió antes de la confirmación, decide por sí mismo.

- Si su cofre sigue cerrado, se abre sin poción. Se equipa la pieza nueva y la anterior va a la bolsa. Si no hay dónde guardar la pieza anterior, conserva su equipo y solo cobra las monedas del cofre.
- Si ya abrió el cofre o votó, conserva lo que recibió y su voto. Si le faltaba votar, figura como **Paso** y sigue contando para calcular la mayoría del grupo.
- Queda listo solo para este descanso. La confirmación se mantiene aunque vuelva enseguida. Al reconectarse conserva su personaje y su progreso para la próxima fase.

En combate siguen vigentes la [pausa y la reanudación](entrenamiento.md#vibración-y-desconexiones). El [Abismo](abismo-eterno.md#gestionar-una-ausencia) tiene otras reglas para las votaciones.

## Las cinco propuestas

| Propuesta | Qué pasa si la aceptan |
| --- | --- |
| Mercader de la niebla | Cada viajero con al menos una moneda y recurso por recuperar paga una moneda y recupera hasta 100 de recurso. Se toma el saldo al cerrar la votación. |
| Altar de sangre | Todos empiezan la próxima fase con el 60 % de su vida y ganan +3 de daño durante esa fase. |
| Habitación secreta | Cada viajero gana dos monedas y pierde hasta 100 de recurso, incluso si su monedero ya está lleno. Si no había otro pasaje, se abre la Cripta de los ecos. |
| El dado del Anfitrión | Un solo D2 decide por todo el grupo. Con 1, cada viajero gana tres monedas. Con 2, cada uno pierde hasta tres monedas y 100 de recurso. |
| Maldición del umbral | La pieza del cofre de cada viajero se vuelve legendaria y maldita. Todos entran en la próxima fase con el 60 % de vida. |

Estos costos corresponden al modo táctico. Las monedas y el recurso nunca bajan de cero. El monedero admite hasta 50 monedas.

## Pasajes y reliquias

En las expediciones de rondas simultáneas, toda la compañía descubre el mismo pasaje. Cada viajero puede elegir una de las dos reliquias que ofrece, aunque otro ya la haya elegido. Tocá una opción para leer su efecto y **Confirmar reliquia** para equiparla. Solo podés confirmar una vez por sala. La reliquia ocupa su propio espacio y reemplaza la anterior. Si salís sin confirmar, conservás la que llevabas y no pagás. Podés consultar su efecto en tu ficha y en **Tácticas**.

| Pasaje | Cuándo aparece | Reliquias | Costo y premio adicional por viajero |
| --- | --- | --- | --- |
| Cripta de los ecos | Tras la primera fase del patio o del Santuario. También puede abrirla el Consejo. | Botas del errante o Escudo de piedra | Gratis |
| Forja de los juramentos | Al derrotar al Rey de los Goblins o a Selene | Cáliz de sangre o Luna hueca | Gratis |
| Pozo de la estrella | Evento excepcional con un 11 en el D12 | Luna hueca o Escudo de piedra | Pagás 2 monedas y recuperás hasta 150 de recurso. |
| Altar del eclipse | Evento excepcional con un 12 en el D12 | Cáliz de sangre o Botas del errante | Pagás 100 de recurso y ganás 4 monedas, con un máximo de 50 en el monedero. |

El servidor tira un D12 por grupo al superar la segunda fase del patio, la segunda del Santuario y cada una de las dos primeras fases de las Forjas del Abismo. Del 1 al 10 no hay evento excepcional. Aceptar **Habitación secreta** conserva cualquier pasaje que ya haya aparecido. El costo de la votación se aplica a todos, aunque después decidas conservar tu reliquia. Tras vencer a Varkhul no hay otro pasaje.

| Reliquia | Efecto mientras la llevás |
| --- | --- |
| Botas del errante | Podés avanzar hasta 5 pasos en lugar de 4. Las trampas suman 3 de daño antes de aplicar la vulnerabilidad. |
| Escudo de piedra | Si confirmás la formación sin moverte, cada golpe directo enemigo te causa hasta 3 puntos menos de daño en esa ronda. |
| Cáliz de sangre | Si seguís con vida, recuperás hasta 3 PV por cada enemigo que matás. Los enemigos que ya revivieron no cuentan. |
| Luna hueca | Cada esquive recupera hasta 50 de recurso, incluso si contraatacás. |

## Riesgo personal

En el **altar maldito**, aceptar el pacto da +4 de daño durante la próxima fase a cambio de entrar con el 60 % de vida. El **cofre mimético** ofrece un 50 % de ganar un arma legendaria y un 50 % de sufrir una mordida. La mordida cuesta hasta dos monedas y te deja con el 45 % de vida.

Si el grupo aceptó el altar de sangre o la maldición, los riesgos se acumulan. Con el pacto personal entrás con el 36 % de la vida máxima y con una mordida, con el 27 %. La vida se redondea hacia abajo al final, con un mínimo de 1 PV. Los bonos de daño se suman.

Las partidas clásicas mantienen las condiciones originales. Los pactos y la mordida dejan el 75 % de vida sin acumularse. La mordida no cobra monedas. Perder la apuesta cuesta una moneda. La habitación secreta y la apuesta conservan el recurso.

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

El [motor](../packages/core/src/secret-room.ts) guarda el descubrimiento al ganar el combate. Al volver a abrir el [pasaje](../apps/web/src/features/secret-room.tsx) no se repite la tirada. El control envía el tipo de reliquia en `TAKE_CHARM`. El servidor comprueba la oferta y el saldo. Solo acepta la elección con el cofre abierto y el Consejo cerrado, antes de que el viajero se marque como listo. La reliquia se conserva hasta reemplazarla o terminar la expedición. Los pasajes quedan fuera del laboratorio y de las partidas clásicas.

La propuesta se determina al abrir el primer cofre usando dos sorteos del servidor ya realizados, la parada del camino y la inscripción de la pieza. El orden rota según la fase. Así pueden aparecer las cinco propuestas con probabilidades ligeramente distintas. La apertura conserva su única tirada de botín. Las cifras de balance son provisionales.

El [motor](../packages/core/src/council.ts) guarda la propuesta, los votos y el desenlace en la parada. El [protocolo](../packages/protocol/src/index.ts) acepta únicamente la decisión del jugador en `ROAD_VOTE`. La identidad proviene de su sesión. La apuesta solo se tira cuando termina la votación con mayoría a favor. Un reintento confirmado recupera el recibo de la operación.

Un guardado anterior con cofres ya abiertos y sin votación continúa con el flujo anterior hasta la siguiente sala. Si un control anterior envía `READY_ROOM` sin votar, su confirmación cuenta como voto en contra. Al pasar de fase se quita la parada y se conservan el historial de salas malditas y las piezas obtenidas. La marca del altar se borra al terminar el combate siguiente.

Las pruebas cubren [votos y efectos](../packages/core/src/council.test.ts), [recuperación y proyección](../apps/server/tests/road-save.test.ts) y [presentación en mesa y celular](../apps/web/src/features/council.test.tsx).

## La voz del Anfitrión

Al cerrar el Consejo, mirá el pie de la pantalla compartida. El [Anfitrión](../apps/web/src/features/host-reaction.tsx) comenta el resultado por escrito, incluso si hubo empate o nadie quiso aceptar. También reacciona a las decisiones de la parada y a la elección de reliquias. Si alguien desafía al cofre mimético, espera a que termine la escena antes de comentar el premio o la mordida.

Cada frase ocupa el espacio del aviso de la parada durante unos seis segundos. Si se juntan varias decisiones, se muestra una frase por actualización y el Consejo tiene prioridad. Los controles siguen disponibles. El movimiento reducido quita la animación de entrada. Al recargar la mesa no se repiten comentarios anteriores.
