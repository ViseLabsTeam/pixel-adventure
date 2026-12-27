# Élites y técnicas de pareja

En la expedición local y online, la estrella distingue un enemigo élite en el mapa y en el selector de objetivos. En el celular, tocá el nombre de la técnica o del rasgo, arriba de los botones de ataque, para ver cómo funciona. Las insignias también aparecen en la guía de estados. El valor de un escudo indica cuánto puede absorber todavía.

## Enemigos élite

Al iniciar cada combate cronometrado, el servidor sortea como máximo un élite entre los enemigos comunes de la sala, incluidos los refuerzos y la escolta. Los jefes y el epílogo quedan fuera del sorteo. Una sala sin candidatos conserva su formación habitual.

En las salas de jefe de la campaña por fases y del Abismo, [la caída del jefe](combate-dungeon.md#cómo-ganar-la-sala) acaba de inmediato con su escolta. Si el élite muere por ese motivo, no explota ni suma una baja o daño a ningún viajero.

| Rasgo      | Efecto provisional                                                                                                                                                                    | Cómo enfrentarlo                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Vampírico  | Recupera la mitad de los PV que quita en un golpe, redondeando hacia arriba. Cuenta el daño compartido por el Paladín y respeta el máximo de vida.                                    | Esquivar, bloquear y absorber con escudos evita que recupere vida.                                     |
| Explosivo  | Salvo al caer con el jefe, al morir causa 6 de daño en las ocho casillas vecinas con línea de visión. También estalla si cae por un efecto periódico o un contragolpe.             | Rematar a distancia y retirar antes a los aliados.                                                     |
| Berserker  | Gana 2 de daño en sus golpes por cada cuarto de vida perdido, hasta +6.                                                                                                               | Reservar un golpe potente para cuando esté herido.                                                     |
| Nigromante | En lugar de moverse y atacar, devuelve a la batalla una vez por sala al primer enemigo común caído cuya casilla esté libre. Regresa con un tercio de sus PV, redondeado hacia arriba. | Aturdir al nigromante, ocupar la casilla o derrotarlo primero.                                         |
| Acorazado  | Suma 4 de armadura contra ataques físicos y reduce la intercepción de 3 a 1.                                                                                                          | El daño mágico ignora esa armadura. La habilidad especial del Guerrero también reduce la bonificación. |

## Técnicas de pareja

Las técnicas se activan con las habilidades habituales. Necesitan un impacto que cause daño. No consumen una acción ni una tirada adicionales.

- **Explosión de hielo**. El especial del Mago congela. Cuando el Guerrero golpea al objetivo rompe la congelación, conserva el bono táctico del golpe y causa 6 de daño a los demás enemigos en las ocho casillas vecinas sin atravesar paredes.
- **Flecha de zarzas**. La Druida enreda con su especial. La flecha de la Arquera continúa hasta tres pasos más en la misma dirección, con el 75 % del daño redondeado hacia arriba. Las paredes frenan la trayectoria. Las tres flechas del especial cuentan juntas. La definitiva ya perfora, así que cada blanco alcanzado por ella recibe un único impacto.
- **Melodía sagrada**. Si el Paladín está vivo, el especial del Bardo concede 8 de escudo a cada integrante vivo, incluidos ambos. Una nueva melodía repone el escudo hasta 8. Se agota al recibir daño y desaparece al cambiar de sala.

Si la Arquera o el Guerrero actúan antes que su pareja, las raíces o el hielo se conservan hasta su próxima oportunidad.

En las rondas tácticas con orientación de los enemigos se suman cuatro técnicas. Cada una consume un estado ya aplicado por su pareja. Si una definitiva alcanza a varios enemigos preparados, solo se considera el primero que recibe daño.

- **Acorde de brasas**. La definitiva del Guerrero aplica quemadura. El básico o la definitiva del Bardo consume esa quemadura, suma 6 de daño al blanco y 3 a cada enemigo contiguo en cruz. El especial del Bardo queda reservado para Melodía sagrada.
- **Juicio celeste**. El especial de la Arquera marca al enemigo. El básico o la definitiva del Paladín aprovecha primero el multiplicador de la marca y luego la consume. Suma 5 de daño al blanco y lanza un rayo de 4 de daño al enemigo visible más cercano a dos casillas o menos. En caso de empate se usa el orden de la formación.
- **Fractura espectral**. El especial del Guerrero rompe la armadura. Si el enemigo sobrevive al básico o a la definitiva del Nigromante, se consume la rotura y recibe 9 de daño adicional.
- **Flor de sangre**. La definitiva de la Arquera aplica sangrado. Si el enemigo sobrevive al básico o a la definitiva de la Druida, se consume el sangrado y recibe 5 de daño adicional. Si la Arquera sigue en pie, recupera tantos PV como pierde el blanco por la técnica, hasta completar su vida. La curación habitual de la Druida se resuelve después.

Los cuatro estados conservan su duración habitual de dos activaciones. En Acorde de brasas y Juicio celeste, aunque el golpe inicial mate al blanco, la descarga sale de esa casilla y llega a los demás enemigos sin atravesar muros. El laboratorio registra por separado el daño de la técnica y la vida realmente perdida por cada enemigo.

En el celular, la ayuda de técnicas señala «Preparado» cuando el blanco seleccionado tiene el estado que necesita tu personaje. La mesa muestra un efecto sobre las casillas y un anuncio con el nombre de la pareja. El modo de movimiento reducido conserva el anuncio sin animación.

## Autoridad y recuperación

El motor recibe la fuente de azar del servidor. Se asigna una cara por pareja de enemigo y rasgo elegible, más dos caras sin élite. Solo se ofrece Nigromante si hay otro enemigo común. El inicio clásico sin reloj conserva sus tiradas originales. Se mantiene el resultado de cada sala al reconectar o recuperar la partida, también si el guardado antiguo carecía de élites.

El guardado conserva el rasgo, la marca de reanimación y los puntos de escudo. El motor valida los límites y descarta combinaciones imposibles. Una reanimación conserva la identidad del enemigo y no concede otra baja. La experiencia se gana al superar la sala y las monedas se reciben al abrir el cofre personal. Si una explosión derrota al equipo o causa una baja en Hardcore o Tontín, la partida se pierde antes de abrir el tesoro.

Las pruebas de comportamiento están en [el motor](../packages/core/src/elites.test.ts), [las técnicas tácticas](../packages/core/src/combos.test.ts), [la lectura de guardados y vistas](../apps/server/tests/elite-save.test.ts) y [la interfaz](../apps/web/src/features/elite-combos.test.tsx).
