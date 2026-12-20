# Umbral · La mesa y el grimorio

## Qué cambiaría primero

La mejor referencia está dentro del juego. En la sala del tesoro se entiende de un vistazo quién abrió el cofre, qué recibió y quién falta. Cada elemento ocupa un lugar en la escena. Llevaría esa misma claridad al combate. La mesa debería responder «¿qué está pasando?» y el celular «¿qué puedo hacer ahora?».

Revisión de diciembre de 2026 en Edge con una partida de prueba, una mesa de 1366 × 768 y controles de 390 × 844 y 360 × 740. El tutorial también se revisó a 320 px de ancho. Se usaron estados preparados para recorrer las salas. Las medidas son del navegador. Faltan pruebas de alcance del pulgar, vibración y lectura real desde un sillón. Los objetivos siguientes son propuestas para una próxima iteración.

## 01 · El turno en el celular

**Prioridad alta.** En 390 × 844 entró el control sin desplazamiento horizontal. Aun así, al empezar el turno, los atributos, tres consultas y dos dados compiten con la acción principal. Cuando el blanco está lejos, el mensaje «Lejos» y un dado apagado dejan al jugador haciendo la cuenta. En el teléfono de 360 px que espera, varios controles deshabilitados ocupan casi toda la mitad inferior.

- Dejar un medallón con retrato, vida, recurso, turno y reloj. Guardar el detalle numérico permanente en Ficha. Al tocar un estado, explicar causa, duración y cómo quitarlo.
- Cambiar la frase inferior según la situación. Ejemplos útiles serían «Tirá para moverte», «Acercate 2 casillas» y «Tenés un aliado caído a tu lado». Si bloquea un muro, mostrar «Sin línea de tiro». Calcular estos textos con las mismas reglas del combate.
- Llevar los tres sellos de habilidad y el botón principal al alcance del pulgar. Dar el dorado al siguiente paso recomendado. Separar Finalizar turno con un acabado de hierro y mantenerlo accesible.
- Fuera de turno, mostrar el próximo viajero, el combo disponible y su condición. Reservar un lugar fijo para la reacción de esquive. Al entrar la ruleta, la nueva acción tiene prioridad sobre cualquier consulta.

**Prueba de aceptación.** En 360 × 740, una persona nueva identifica de quién es el turno y qué botón tocar sin abrir una ayuda. Las acciones frecuentes tienen una zona táctil de al menos 44 × 44 píxeles CSS y las etiquetas importantes se leen completas.

## 02 · La mesa compartida

**Prioridad alta.** En el duelo final a 1366 × 768, la barra de vida roza la primera fila de casillas. En la prueba con seis controles de navegador, la cabecera abrevia el nombre del héroe activo a «J1 · Ely…» y el retrato alto de la druida tapa parte de la etiqueta del mago justo arriba. La aureola de selección, los avisos de peligro y los iconos de élite pueden coincidir sobre una ficha. El contraste entre el paño verde y los bordes rojos funciona, y la exclamación permite entender un peligro sin depender del color.

- Reservar espacio para los retratos y el jefe antes de calcular el encuadre de cámara. Con seis jugadores, compactar las placas de los cinco que esperan y ampliar solo la del activo.
- Fijar un lugar para cada señal. Usar el suelo para el riesgo, el contorno para el objetivo, un estandarte encima para el élite y el centro para el personaje. Mantener los restos bajo las unidades vivas.
- Resumir el peligro de la ronda en una frase junto al jefe. Por ejemplo, «Este turno ataca tu color». Al enfocar un héroe en peligro, repetir el símbolo de la casilla en su control.
- Conservar la crónica como apoyo. Un acierto combinado merece nombre, retratos y resultado juntos durante el impacto, sin tapar la siguiente reacción.

**Prueba de aceptación.** Revisar las cuatro esquinas y la fila superior con 2, 4 y 6 héroes en 1280 × 720 y 1920 × 1080. Verificar que puedan identificarse el turno y los peligros desde el lugar donde se sienta la persona más alejada.

## 03 · Botín y decisiones

**Prioridad alta.** En la combinación de habitación secreta y mercader, el control midió 1042 px de alto para una ventana de 740. El mercader ocupaba la parte central antes que el talento pendiente. La mesa midió 856 px para una ventana de 768. Recuperar un control y parte del encuentro quedaban bajo el borde.

- Ordenar la pantalla como tres pasos cortos, «Abrí», «Votá» y «Preparate». Una vez emitido el voto, plegar la propuesta en una cinta con el recuento y el veredicto. Mostrar el encuentro opcional como una visita al mercader o al herrero.
- Fijar abajo el estado personal y un único botón contextual. Que un jugador sepa si falta votar, si está esperando al grupo o si puede confirmar. Si guarda un punto de talento, avisar sin impedirle avanzar.
- En la mesa, convertir la votación en un pergamino entre los estandartes y poner sellos al lado de los nombres. La animación de elevar el objeto conserva el centro de la escena.

**Prueba de aceptación.** Con seis jugadores y una votación empatada, todos distinguen el resultado y quién falta. En una tele de 720p ningún paso esencial requiere usar el ratón para bajar.

## 04 · Inventario y leyendas

**Prioridad media.** En la captura de la druida de nivel 6 se ven las seis piezas equipadas y su retrato entero en 390 × 844. El primer objeto de la bolsa queda abreviado como «Raíz del mundo del…». La ficha identifica «Bosque primigenio · 6/6», pero ahí mismo sería útil recordar que la ulti que hace daño recupera recurso. Una pieza ahora puede tener inscripción, poder legendario, runa, maldición y bono de conjunto. Ver sus propiedades por separado no aclara si conviene cambiarla.

- Al tocar una pieza, enfrentar «Equipado» y «En la mano» sobre dos páginas de un códice. Resaltar solo los cambios netos con signo, palabra e icono. Mostrar si se pierde un bono de dos, cuatro o seis piezas.
- Reservar un lacre quebrado violeta para la maldición. Indicar cerca de Equipar qué se gana y qué se sacrifica. La rareza dorada por sí sola no explica la penalización.
- En el herrero, anticipar precio y saldo final. Sincronizar los tres golpes existentes con tres muescas iluminadas y mantener la mejora visible después de la última chispa.

**Prueba de aceptación.** Antes de confirmar, el jugador puede decir qué defensa pierde, qué poder gana y si conserva el conjunto.

## 05 · Entrada y aprendizaje

**Prioridad media.** La pantalla del Anfitrión ya presenta el mundo y la práctica permite aprender sin comprometer un turno. Conviene conservar el retrato, las frases y la broma de Tontín.

- En teléfono, si se llega por un QR, priorizar el nombre y la clase libre. En la computadora, destacar la partida local y agrupar las alternativas de conexión.
- Convertir el tutorial en una invitación sellada del Anfitrión. En el campo de tiro, sumar el resultado «temprano» o «tarde» y marcar dónde frenó la aguja. Conservar el botón grande, el teclado y la práctica sin límite de intentos.
- En el cierre, dejar que la persona elija si quiere ver las estadísticas completas. Dar prioridad a la decisión de continuar y advertir qué se reinicia antes de la revancha.

**Prueba de aceptación.** Un invitado aprende a apuntar y esquivar, entra con el QR y reconoce su clase sin que el anfitrión le explique los botones.

## Dirección visual

Usaría una gramática común de madera oscura, hierro pavonado, pergamino y bronce. El mismo borde biselado de dos píxeles y las mismas esquinas escalonadas unen las pantallas. Reservaría los marcos más trabajados para botín legendario, presentación de jefe y victoria.

| Color | Uso | Señal que lo acompaña |
| --- | --- | --- |
| Tinta #101820 | Fondo | Textura tenue y lisa debajo de los textos |
| Pergamino #F4E6BF | Texto principal | Contorno oscuro sobre ilustraciones |
| Oro #F1C76B | Acción recomendada | Sello o flecha |
| Jade #77E0AD | Curación y acierto | Cruz o marca de verificación |
| Bermellón #FA7264 | Peligro y pérdida | Exclamación o signo menos |
| Amatista #C4A0FF | Maldición | Lacre partido |

Usaría Pixel Operator para cuerpo y cifras, con una letra ornamental solo en títulos breves. Dibujaría iconos en una grilla de 16 × 16 o 24 × 24, escalados por enteros. Una pulsación se hunde dos píxeles y vuelve, el metal brilla al confirmar y el pergamino aparece al decidir. Con movimiento reducido, conservar solo el estado final y la señal sonora opcional.

## Orden de trabajo y validación

1. Prototipar el control de turno y el paso de votación a preparación. Comparar dos primeras partidas con personas que nunca jugaron.
2. Ajustar cámara y señales en la mesa. Ensayar seis jugadores, enemigo élite, jefe en segunda fase y reconexión durante una ruleta.
3. Unificar los materiales del inicio, el inventario y los resultados. Preparar una comparación en la misma resolución antes de aplicar el arte al resto de las pantallas.

Registrar tiempo hasta la primera acción, turnos finalizados por error, esquives vencidos mientras se consulta la ficha y minutos desde el último enemigo hasta que todos están listos. Separar los errores de interfaz de la dificultad intencional del combate.

**Prueba de reconexión.** En una instancia aislada, los seis controles de Edge entraron en combate. Al cerrar el del bardo con las siete pantallas en una PC, la mesa perdió la conexión y la comprobación del servidor devolvió HTTP 504. Al repetir la prueba con animaciones reducidas y menos cuadros por segundo, la mesa identificó al jugador ausente, pausó y permitió reanudar tras su regreso. Falta repetir la prueba con seis celulares físicos y los efectos habituales para determinar en qué condiciones se reproduce la interrupción.

### Estado del rediseño

Los tiempos y medidas anteriores describen la interfaz de partida. El rediseño incorpora estos cambios en la web.

- **Celular.** El grimorio reúne retrato, vida, recurso y reloj. La [guía del turno](../apps/web/src/features/turn-guidance.tsx) sugiere acciones, avisa del peligro y anticipa quién sigue. La distancia sugerida para acercarse es un mínimo que puede variar por obstáculos.
- **Mesa.** La [cámara](../apps/web/src/board/table-camera.ts) reserva espacio según la altura del objetivo o del jefe. La placa del viajero activo gana espacio en grupos grandes y la barra del jefe anticipa su ataque de área.
- **Tesoro y equipo.** La [votación](eventos-botin.md#desde-tu-celular) se pliega tras decidir. El encuentro es desplegable, el códice compara piezas y la forja muestra precio, saldo y tres golpes.
- **Inicio y cierre.** La entrada destaca la partida local y enfoca el nombre al llegar por invitación. El [entrenamiento](entrenamiento.md) marca el punto de frenado. La crónica final permite desplegar estadísticas y equipo antes de decidir la revancha.

Los avisos de combo en la mesa muestran la pareja y el daño adicional o escudo obtenido. Se ocultan durante las ruletas. Sigue pendiente medir la primera acción y el tiempo de preparación con jugadores nuevos, comprobar el alcance del pulgar en celulares físicos y revisar desde el sillón las etiquetas y señales superpuestas en grupos de seis.
