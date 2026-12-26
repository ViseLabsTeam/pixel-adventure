# Tutorial, entrenamiento y avisos del control

Si querés probar personajes contra enemigos concretos, abrí el [Laboratorio de combate](laboratorio.md). Ahí manejás a todo el grupo desde una sola pantalla y podés fijar el resultado de las ruletas para comparar dos ataques. Para practicar cuándo frenar la aguja, elegí **Entrenar ruletas**.

En el inicio de Umbral y del Santuario, **Cómo jugar** abre la invitación del Anfitrión. Podés completar el recorrido guiado en un solo dispositivo, antes de crear o unirte a una partida. El progreso y los aciertos de práctica se descartan al cerrar. El [tutorial](../apps/web/src/features/training.tsx) no envía órdenes a la mesa ni modifica guardados.

## Cómo jugar

Sos la arquera y el paladín es tu compañero de práctica. En una [ronda simultánea](combate-simultaneo.md) todos tienen hasta 20 segundos para elegir posición y otros 20 para decidir el ataque. En esta guía podés tomarte tu tiempo para elegir. Solo las ruletas tienen reloj.

1. En **Posición**, elegí una casilla verde a cuatro pasos o menos, sin diagonales. El paladín ya reservó C1. Probá B1 para ver el aviso de alcance y después tocá D1 y **Mover a D1**. Los dos se mueven a la vez.
2. En **Ataque**, tocá el blanco con borde dorado. Revisá la probabilidad de impacto del básico y tocá **Confirmar ataque**. Desde D1 estás a dos casillas del blanco. Acercarte a D2 te daría más puntería y menos margen para esquivar.
3. Las órdenes se resuelven en el orden de la sala de espera. Tocá **Practicar ataque** y después **Detener** cuando la aguja esté en el arco verde. También podés usar Espacio o Enter.
4. Tocá **Practicar esquive**. Frená en verde para evitar el golpe o en el azul del centro para esquivar y contraatacar. La guía continúa aunque falles o se te acabe el tiempo.
5. Al comenzar la siguiente ronda, elegí **Pureza** para quitarte el veneno. En combate podés tomar una poción por ronda y cambiar equipo antes de confirmar la posición.
6. En la **Sala del tesoro**, elegí la poción que querés llevar y tocá **Abrir mi cofre**. Recibís equipo y dos monedas.
7. En el **Consejo del grupo**, votá sobre el Altar de sangre. El paladín está a favor. Si aceptás, ganan daño a cambio de vida. Si votás en contra, empatan y siguen de largo.
8. Revisá el resultado y tocá **Estoy listo**. En la campaña podés elegir talentos antes de confirmar. Cuando termine la práctica, elegí **Volver al inicio** o **Entrenar ruletas**.

## Entrenar ruletas

**Entrenar ruletas** abre la práctica libre. Elegí ataque o esquive, fase y distancia. En el esquive contra el jefe podés activar su golpe fuerte. Escape cancela un intento sin sumarlo al marcador. Fuera de la ruleta cierra el entrenamiento.

Al frenar la aguja, una ruleta pequeña marca dónde la detuviste. Si quedaste en rojo, **Temprano** indica que te faltó llegar al comienzo del arco y **Tarde** que pasaste el final. La indicación toma como referencia el borde más cercano. Si se vence el plazo, aparece **Tiempo agotado** sin marca de frenado.

## Tiempos y ejemplo de atributos

El [simulador local](../apps/web/src/features/training-wheel.ts) usa la misma [ruleta visual](../apps/web/src/features/combat-wheel.tsx) que el control. Tiene 750 ms de preparación y 5,5 s para detener la aguja. El punto de partida cambia en cada intento. El arco verde empieza arriba y avanza en sentido horario.

| Fase | Ataque por vuelta | Esquive a 2 o 3 casillas | Esquive a 1 casilla |
| --- | ---: | ---: | ---: |
| 1 | 1400 ms | 1100 ms | 1030 ms |
| 2 | 1100 ms | 960 ms | 890 ms |
| Jefe | 900 ms | 880 ms | 810 ms |

El ejemplo usa una arquera con vida completa, puntería 8 y evasión 6 contra un blanco con puntería 5 y evasión 4. Al atacar desde una, dos o tres casillas, el verde ocupa el 29 %, 26 % o 23 % del círculo, respectivamente.

Contra un ataque normal a una casilla, el margen para esquivar es del 11 % de la vuelta, incluido un 4 % azul. Desde más lejos es del 16 %, incluido un 5 % azul. Contra el golpe fuerte del jefe, esos márgenes de esquiva bajan al 7 % y al 12 %, con un 2 % y un 4 % azul, respectivamente.

La arquera de práctica tiene alcance suficiente para responder a las tres distancias. En partida, el [motor](../packages/core/src/combat-wheel.ts) calcula los valores reales y valida el resultado según las [reglas de la expedición](../rpg-cooperativo-reglas-v01.md#ruleta-en-la-expedición-por-fases). Cuando cambien los tiempos del motor hay que revisar también las [pruebas de práctica](../apps/web/src/features/training.test.tsx).

## Vibración y desconexiones

En dispositivos compatibles, **Configuración → Vibrar en mi turno y al esquivar** activa o silencia los avisos de ese control. Un pulso corto indica el turno propio, dos pulsos anuncian el esquive. El navegador puede bloquear la vibración, por ejemplo con la página en segundo plano.

Durante el combate, si se pierde un control la mesa identifica al viajero y el coordinador conectado solicita la [pausa](../packages/core/src/pause.ts) cuando hay un reloj activo. Espera a que terminen las animaciones y las órdenes pendientes. Si el viajero vuelve antes de que se solicite la pausa, la partida sigue. En el tesoro se muestra su ausencia y se siguen registrando las reconexiones.

Solo el coordinador puede reanudar. Si decide seguir con alguien ausente, el mismo control vuelve a disparar la pausa cuando se reconecta y se desconecta otra vez. Una nueva desconexión de otro viajero también puede pausarla. Al quedarse sin conexión la propia mesa, el navegador no puede solicitar la pausa hasta que se restablezca el enlace.

La mesa y los controles reintentan la conexión con pausas cada vez más largas. Al recuperar la red pueden adelantar el siguiente intento. El control espera el estado válido de su partida antes de reenviar una orden pendiente con el mismo identificador.

Entre combates el coordinador puede continuar sin un viajero desconectado. Consultá qué pasa con su [cofre y voto en campaña](eventos-botin.md#gestionar-una-ausencia) o con la [votación de maldiciones en el Abismo](abismo-eterno.md#gestionar-una-ausencia).
