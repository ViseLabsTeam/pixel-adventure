# RPG cooperativo web — Reglas y guardado v0.4

Actualizado el 21 de diciembre de 2026.

Este documento consolida las decisiones de la conversación. Las reglas marcadas como confirmadas proceden de decisiones explícitas del usuario. Las interpretaciones, recomendaciones y pendientes no se consideran reglas aprobadas. Las clases, las cifras de estadísticas y el catálogo de ítems permanecen en desarrollo.

## Expedición por fases en la demo

La campaña por fases usa [tres niveles de tres fases](docs/demo.md#expedición-por-fases). El acceso directo al Santuario comienza en su primera fase. Las campañas de mapa abierto conservan sus reglas de exploración, pilares, cofres y cruce individual.

**Confirmado el 18 de diciembre de 2026.** La mesa elige un [nivel de dificultad](#nivel-de-dificultad-de-la-expedición) al crear la expedición. La fuerza rival se ajusta también a la cantidad de jugadores. Los valores de vida y ataque son provisionales.

- Cada sala comienza en combate. En expediciones nuevas se usa la [planificación simultánea](docs/combate-simultaneo.md) y el equipo inicial ya está puesto. La derrota de todo el grupo termina la expedición. En muerte permanente, basta la primera baja para perder.
- En las salas comunes hay que derrotar a todos los enemigos, incluidos los refuerzos. En las [salas de jefe](docs/combate-dungeon.md#cómo-ganar-la-sala) de la campaña por fases y de [El Abismo Eterno](docs/abismo-eterno.md), la muerte del jefe mata inmediatamente a todos sus aliados, cancela las acciones enemigas pendientes y da la victoria de sala. Estas muertes no provocan explosiones ni suman daño o bajas personales. El grupo recibe la recompensa habitual. Los mapas abiertos y el laboratorio libre conservan sus propias reglas.
- Si la dificultad permite revivir, un héroe puede gastar su acción para [auxiliar a un compañero caído](docs/combate-dungeon.md#auxiliar-a-un-compañero) en su misma casilla o a un paso horizontal o vertical. Se termina el movimiento del rescatista y se mantiene el orden de turnos. El aliado recupera provisionalmente el 30 % de sus PV máximos, redondeado hacia arriba.
- Al despejar una sala, todos los héroes suben un nivel de personaje hasta el tope de 6. Esta experiencia sustituye la de bajas individuales y pilares en este recorrido. Los talentos se eligen entre combates.
- Tras el último golpe se muestra la fase superada en el camino al jefe. Cada viajero, incluidos los caídos, abre un cofre propio desde el celular, sin turnos ni límite de tiempo. Elige una [poción](docs/demo.md#expedición-por-fases) para consumirla en combate.
- La sala fija el tipo de pieza. Al abrir el cofre se sortea con igual probabilidad una de tres variantes de la clase, con bonificación de precisión, esquive o agilidad. Cada jefe garantiza un arma legendaria. La recompensa se equipa y la pieza anterior vuelve a la bolsa. Si falta espacio, el cofre sigue pendiente y todavía no se sortea. Reintentar una apertura confirmada conserva el resultado.
- El [combate por fases](docs/combate-dungeon.md) añade marcas de peligro, afinidades, flanqueo, sinergias y ataques de oportunidad. La presentación de los jefes dura 5,5 segundos. Al llegar al 50 % de vida se potencia el daño de zona y el ataque directo normal se convierte en un golpe fuerte.
- En la sala del Rey de los Goblins, dos guardias protegen al jefe y un arquero los acompaña. El rey potencia a su escolta con [brujería](docs/combate-dungeon.md#la-guardia-del-rey). Derrotar a los guardias reduce la protección del rey.
- El cofre otorga dos monedas. Antes de confirmar, cada viajero puede participar en un [encuentro opcional](docs/demo.md#encuentros-entre-fases). El herrero cobra una moneda por grabar una runa en el arma o la pechera equipada. Cada héroe puede tener una sola runa. El santuario misterioso admite una sola elección para toda la mesa. El tesoro final carece de encuentro.
- La última confirmación inicia la siguiente sala. Se conserva equipo, progreso y recurso, se eliminan los estados temporales y se restaura la vida. Después se aplican los efectos del encuentro, con los [costos de los pactos y las mordidas](docs/eventos-botin.md#riesgo-personal) correspondientes al modo de combate. El tesoro del Rey conduce al Santuario y el de Selene a las Forjas del Abismo. La confirmación conjunta tras el tesoro de Varkhul otorga la victoria.

### Formación enemiga de la expedición

**Confirmado el 19 de diciembre de 2026.** Cada sala debe tener al menos tres enemigos por viajero. Los tanques van al frente, los pícaros intentan flanquear, los tiradores buscan mantener distancia y los apoyos potencian a sus aliados desde atrás. La presión táctica aumenta con la dificultad.

**Confirmado el 21 de diciembre de 2026.** Cada fase sortea sus enemigos entre los del nivel y los distribuye según la estrategia de cada rol. La combinación puede favorecer al grupo o complicarle el combate.

En la demo, el [recuento](docs/combate-dungeon.md#dificultad-según-el-grupo) incluye a los héroes caídos y desconectados. La base es de tres enemigos por héroe más los refuerzos del nivel de dificultad. El jefe y su escolta cuentan dentro de la base, también en el desafío opcional del Anfitrión. El catálogo de variantes, el reparto entre roles y los atributos de las [formaciones](docs/combate-dungeon.md#cómo-leer-la-formación) son parámetros de prueba.

### Nivel de dificultad de la expedición

La elección se conserva durante las nueve salas y al recuperar la partida. Las expediciones sin selección usan **Normal**. El núcleo de la sala y los refuerzos de dificultad ajustan sus PV al [tamaño del grupo](docs/combate-dungeon.md#dificultad-según-el-grupo). Las tropas que completan la formación usan el 50 % de sus PV base. Se redondea al entero más cercano, se aplica el porcentaje del nivel elegido y se redondea de nuevo. El daño adicional se acumula con el bono por cantidad de jugadores, el flanqueo enemigo, el aura de apoyo y la brujería del rey. Solo modifica golpes directos.

| Dificultad | Refuerzos por sala | Vida sobre el ajuste del grupo | Daño adicional | Condición de derrota |
| --- | ---: | ---: | ---: | --- |
| Historia | 0 | 75 % | −2 | Cae todo el grupo |
| Normal | 0 | 100 % | 0 | Cae todo el grupo |
| Difícil | 1 | 100 % | 0 | Cae todo el grupo |
| Descabellado | 1 | 125 % | +3 | Cae todo el grupo |
| Hardcore | 1 | 125 % | +3 | Cae un héroe |

Historia está disponible en campaña y laboratorio. Conserva el aura y las trampas de Normal. La reducción de 2 al daño se aplica una sola vez, incluso en la sala introductoria. El Abismo conserva su selección de dificultades para las clasificaciones.

Los refuerzos se suman también a las salas de jefe y a la escolta real. Las cantidades, porcentajes y bonos son parámetros de prueba. El modo Hardcore comparte la formación y la fuerza rival de Descabellado. Si un héroe llega a 0 PV, termina la partida en ese momento, aunque aún queden aliados en pie o haya caído el último enemigo.

<details>
<summary>Diseño interno de Tontín · contiene la sorpresa de entrada</summary>

Por indicación del responsable, Tontín ocupa el primer lugar del selector y aparenta ser el nivel más fácil. La mesa descubre la broma del Anfitrión al empezar la partida. Es el desafío más alto. La demo añade dos refuerzos por sala, aplica 150 % de vida sobre el ajuste del grupo y suma 5 de daño directo. El aura de apoyo otorga 4 de daño. Como decisión provisional de balance, comparte la muerte permanente de Hardcore.

</details>

## 1. Experiencia y alcance confirmados

- Juego web cooperativo para entre dos y seis jugadores. La pantalla compartida queda fuera de ese cupo.
- Diseñado principalmente para jugar presencialmente, todos en la misma habitación, con Internet.
- Una notebook conectada al televisor muestra el tablero, personajes, enemigos, barras de vida y fases de la partida.
- Al iniciar el encuentro, la cámara de la pantalla compartida se centra en el grupo en sus apariciones. El seguimiento automático da prioridad al personaje activo y a sus compañeros cercanos. La mesa puede ajustar el [modo de cámara](docs/demo.md#cámara-de-la-mesa), explorar manualmente el tablero o ver el mapa completo. Estos controles solo cambian el encuadre. Mantienen el turno, el reloj, las acciones disponibles y las reglas de percepción.
- Cada celular presenta una tarjeta de personaje con estadísticas, ataques, dados habilitados cuando corresponde por turno, flechas e inventario. El personaje se desplaza solo en la pantalla compartida.
- La salud aparece con una barra en el celular y junto al retrato del personaje en la pantalla compartida.
- La demo debe incluir inicio, lobby, configuración y entrada a partida; las cifras actuales son valores de prueba.
- Aventura automática. El maestro de mesa se presenta como El Anfitrión. Después del tesoro de Varkhul, la compañía puede aceptar [un último duelo](docs/combate-dungeon.md#la-última-apuesta) y descubrir que el guía colecciona las almas de los viajeros. El inicio y el lobby preservan la sorpresa.
- Estética pixel art.
- La demo del 18 de diciembre de 2026 incluye mago, paladín, arquera, guerrero, druida y bardo. Los nombres, las estadísticas y las habilidades son provisionales.
- El juego contiene varias salas distribuidas en varias stages. Falta definir la relación exacta entre sala y stage.
- La partida debe poder guardarse y retomarse con sus datos completos.

### Selección de clase en la demo

En local y online, cada jugador elige una clase libre. Las seis están disponibles desde el principio. Cada clase admite un solo personaje en las partidas nuevas. Los guardados anteriores con clases repetidas conservan la identidad, el inventario, el progreso y las recompensas de cada personaje.

## 2. Rondas y turnos

### Expediciones nuevas

En las [rondas simultáneas](docs/combate-simultaneo.md) cada héroe vivo confirma una posición a cuatro pasos como máximo y después una orden de combate. Cada etapa dura hasta 20 segundos para todo el grupo. Al cerrar la primera se aplican los desplazamientos y las trampas de destino. Al cerrar la segunda se ejecutan las órdenes en el orden del lobby y luego actúan los enemigos. Solo antes de confirmar la posición se permite gestionar equipo y beber hasta una poción por ronda sin gastar la orden. Se aplican los [ajustes de daño y vulnerabilidad por clase](docs/combate-simultaneo.md#valores-de-prueba).

Las reglas de turno individual y movimiento con dado que siguen se conservan para mapas abiertos y expediciones previas.

### Confirmado

1. Los dos a seis jugadores actúan por orden de incorporación al lobby.
2. Actúan los enemigos.
3. Comienza la siguiente ronda.

El turno de un jugador tiene dos fases consecutivas:

1. Movimiento.
2. Una sola acción: ataque, habilidad o consumo de un ítem.

Después de realizar la acción no se puede volver a mover durante ese turno. Una habilidad utilizada consume su uso o recurso aunque falle el impacto. En la expedición, cuando se resuelve la acción y termina su animación, el turno avanza automáticamente. Todavía podés pasar voluntariamente antes de gastar la acción.

Cada turno individual tiene 45 segundos útiles en las expediciones previas y en los mapas abiertos. Al recuperar la partida se conserva el vencimiento o el saldo pausado del turno en curso. La cuenta se pausa durante las animaciones y las ruletas y continúa aunque se desconecte su control. Solo la pantalla compartida muestra la cuenta atrás. Al agotarse, el servidor cierra el turno y avanza al siguiente jugador que corresponda en el orden de la ronda, o a los enemigos si era el último. En ataques de dos pasos de mapas abiertos o guardados previos, si el D20 de un ataque ya acertó y falta su D6, el servidor realiza ese D6 una sola vez, completa el ataque y luego avanza el turno.

### Interpretación operativa propuesta

- Es posible finalizar el movimiento sin gastar todas las casillas y pasar a la acción.
- Es posible omitir el movimiento y/o finalizar el turno sin actuar.
- Al entrar en la fase de acción, el movimiento queda cerrado.
- Cada ataque y cada habilidad ofensiva consume la acción aunque falle.
- Las acciones y el movimiento no utilizados no se acumulan para la siguiente ronda.
- Los personajes muertos no reciben un turno activo.

Estas opciones de omisión y el consumo del ataque básico al fallar deben quedar expresamente incluidos al cerrar el reglamento implementable.

## 3. Movimiento, alcance y ocupación

### Movimiento confirmado

Cada personaje dispone de dos casillas base más una bonificación determinada por un dado de seis caras:

| Resultado del d6 | Bonificación | Movimiento total |
| ---------------- | -----------: | ---------------: |
| 1–2              |            0 |                2 |
| 3–4              |            1 |                3 |
| 5–6              |            2 |                4 |

En combate se tira movimiento una vez por turno, antes de moverse. En exploración cada jugador tiene seis pasos sin tirar el dado. Las campañas anteriores mantienen el criterio del 06/11/2026, que exige que ningún enemigo vivo esté a siete casillas Manhattan o menos de un jugador vivo. En mapa abierto con percepción se usa el [sigilo grupal](#8-sigilo-y-entrada-en-combate).

- Movimiento por casillas en cuatro direcciones: arriba, abajo, izquierda y derecha.
- Los personajes no se mueven en diagonal.
- En la demo, el control muestra como objetivos percibidos a los enemigos vivos situados a seis pasos horizontales y verticales o menos del personaje, en cualquier dirección. La lista se actualiza al moverse; percibir no amplía el alcance de ataque.
- No se puede atravesar a un aliado.

### Alcances básicos confirmados

| Clase              | Alcance básico |
| ------------------ | -------------: |
| Paladín            |      1 casilla |
| Guerrero/caballero |      1 casilla |
| Mago               |     2 casillas |
| Druida             |     2 casillas |
| Bardo              |     2 casillas |
| Arquera            |     3 casillas |

Solo la arquera tiene tres casillas de alcance básico. Algunas ultis tienen un alcance o un área propios.

### Pendiente

- Métrica definitiva de la percepción enemiga y de futuras habilidades; el filtro de objetivos del control usa provisionalmente pasos horizontales y verticales.
- Ocupación por enemigos, cuerpos de jugadores muertos y objetos interactivos.
- Si los enemigos comparten las mismas restricciones de movimiento que los jugadores.
- Ajuste definitivo de las alertas y la búsqueda en la aventura.

## 4. Obstáculos y visión

### Tres combinaciones confirmadas

| Tipo                       | Bloquea movimiento | Bloquea visión | Ejemplo     |
| -------------------------- | ------------------ | -------------- | ----------- |
| Sólido y opaco             | Sí                 | Sí             | Pared       |
| Oculta y permite pasar     | No                 | Sí             | Hierba alta |
| Impide pasar y permite ver | Sí                 | No             | Pozo        |

La iluminación no modifica la probabilidad de ataque. La geometría del mapa sigue determinando visibilidad y percepción.

### Pendiente

- Cómo se representa la cobertura parcial de la fórmula de impacto, dado que el bloqueo de visión está definido mediante propiedades binarias.
- Qué ataques atraviesan obstáculos transitables que ocultan la visión.
- Ajuste definitivo del campo de visión de cada enemigo. La sección 7 describe los valores de prueba.
- Regla de esquinas para calcular la línea de visión.

## 5. Probabilidad de impacto

### Pausa de la expedición

Solo quien coordina la mesa puede pausar y reanudar el combate. Se puede pausar durante el turno o durante la ruleta de ataque o esquive, una vez concluida cualquier animación anterior. La pausa bloquea las acciones y conserva el tiempo restante aunque se recargue la página. Al reanudar, la ruleta conserva el ángulo, la velocidad y el sector de acierto. La sala del tesoro no usa pausa porque carece de reloj.

### Ruleta en la expedición por fases

El D20 y el D6 se resuelven juntos al ejecutar el ataque confirmado. Si el jugador detiene la aguja en verde, acierta. Las habilidades con varios blancos comparten el resultado. En la fase enemiga, cada ataque directo da al defensor una oportunidad de esquivar. En **verde** evita el golpe. En **azul** lo evita y contraataca con la misma pulsación. El daño de casillas marcadas se evita saliendo del área o neutralizando a quien la amenaza.

La [ruleta](packages/core/src/combat-wheel.ts) usa valores provisionales de balance. La evasión combina 70 % de esquive y 30 % de agilidad. El sector de acierto se mide como porcentaje de una vuelta. Se redondea al entero más cercano antes de aplicar los límites.

- **Ataque** = 21 + 2 × (precisión del héroe − evasión del blanco) − 3 × pasos adicionales al primero − heridas + enfoque. Se limita al intervalo del 10 % al 38 %.
- **Heridas** = 6 × máximo(0, 1 − 2 × vida actual / vida máxima). **Ojo de halcón** aporta 6 puntos antes del primer paso de la arquera.
- **Esquiva** = 14 + 1,5 × (evasión del héroe − precisión enemiga). Contra el golpe fuerte de un jefe se restan 4 puntos antes de redondear. Se limita el resultado al intervalo del 11 % al 23 %. Si al atacar el enemigo está a una casilla sin diagonales, se restan 5 puntos más. A esa distancia queda entre el 6 % y el 18 %.
- **Contraataque.** El sector azul ocupa el tercio central de la esquiva, redondeado a puntos porcentuales enteros. Solo aparece si el atacante está a alcance básico, hay línea de ataque libre y el héroe aún puede [contraatacar en esta fase enemiga](#críticos-esquivas-y-contraataques-de-la-demo). Con 12 % de esquiva hay 4 % verde, 4 % azul y otro 4 % verde. El azul está incluido en el 12 %.

El servidor evalúa la pulsación una sola vez, sin tirada adicional de impacto. En las fases 1, 2 y jefe, una vuelta de ataque dura 1,40 s, 1,10 s y 0,90 s respectivamente. La de esquiva dura 1,10 s, 0,96 s y 0,88 s. A una casilla cada vuelta de esquiva dura 0,07 s menos. Al agotar los 5,5 segundos sin detener la aguja, el héroe falla el ataque o recibe el golpe. Fallar un ataque también consume la acción y el recurso.

### Modelo de los mapas abiertos

Los valores de precisión, esquive y agilidad usan inicialmente una escala de cero a diez.

Evasión = 0,7 × esquive + 0,3 × agilidad.

P(impacto), en porcentaje = limitar entre 10 y 95 [85 + 3 × (precisión − evasión) − H − D − C].

Donde:

- h = vida actual / vida máxima.
- H = 20 × máximo(0; 1 − 2h): penalización por heridas. Hasta el 50 % de vida no hay penalización; debajo crece gradualmente.
- D = 8 × máximo(0; distancia − 1): penalización por distancia para ataques a distancia.
- C = 10 con cobertura parcial; cero sin ella.

La iluminación fue eliminada expresamente.

Antes de calcular una probabilidad se valida que el personaje pueda actuar, que el objetivo esté dentro del alcance y que el ataque tenga una trayectoria válida. Los límites del porcentaje no hacen posible un ataque bloqueado.

La comprobación de impacto se realiza en el servidor. El d20 determina el daño base y el d6 determina su bonificación porcentual. El modelo numérico es la base inicial aceptada; el balance podrá ajustarse mediante pruebas.

En los mapas abiertos, el control presenta esos dados en secuencia: primero D20, con la comprobación de impacto por separado; si falla, muestra el fallo y no pide D6. Si acierta desde sigilo, se resuelve el daño tras el D20. Si acierta en combate, el jugador tira D6 después de ver el D20 y el daño final se muestra antes del clip de ataque y la reducción de vida. La tirada pendiente y sus resultados son decisiones del servidor guardadas entre ambos pasos; recargar o reintentar no vuelve a tirar.

## 6. Daño, defensas y críticos

### Confirmado

- El d20 determina el daño base B.
- El d6 determina una bonificación porcentual sobre B, en lugar de sumar su resultado como puntos de daño.

| Resultado del d6 | Bonificación sobre B | Multiplicador M |
| ---------------- | -------------------: | --------------: |
| 1–2              |                  0 % |               1 |
| 3–4              |                 25 % |            1,25 |
| 5–6              |                 50 % |            1,50 |

Daño bruto = B × M.

La precisión y el impacto se comprueban antes mediante el modelo de la sección 5.

- Salud: puntos de vida.
- Defensa física: reducción mediante puntos planos del daño físico.
- Resistencia mágica: reducción mediante puntos planos del daño mágico.
- La defensa correspondiente se resta después de obtener el daño bruto.
- Obtener 20 en el d20 no activa un efecto especial; es el máximo daño base de ese dado.
- El crítico garantizado por sigilo aplica directamente M = 1,50 y reemplaza la tirada del d6. No se sortea ni se acumula una bonificación adicional del d6.

Ejemplo: B = 12 y d6 = 4 producen 15 de daño bruto. Con 5 puntos de defensa física, un ataque físico causa 10 de daño final.

### Críticos, esquivas y contraataques de la demo

Estas reglas de prueba se consultan en [Personaje → Estados](docs/demo.md#resultados-de-combate).

- **Crítico.** Un 6 en el D6 de daño identifica como crítico el impacto que causa daño final positivo. Mantiene el mismo multiplicador ×1,50 que el 5. El 20 del D20 sigue sin bonificación y se conserva la regla de sigilo que sustituye el D6.
- **Esquiva.** En la expedición se usa la [ruleta](#ruleta-en-la-expedición-por-fases). En los mapas abiertos, si el D100 supera la probabilidad de acierto, se calcula la diferencia en puntos porcentuales. Hay esquiva cuando esa diferencia es menor o igual a tres veces la evasión, redondeando el producto al entero más cercano. La evasión vale 0,7 × Esquive + 0,3 × Agilidad del defensor. Por encima del margen hay un fallo común. Un 100 siempre es un fallo simple, sin esquiva ni contraataque.
- **Contraataque.** Cada héroe puede responder una vez por fase enemiga si el agresor está dentro del alcance básico y hay línea de ataque libre. En la expedición solo se activa al detener la aguja en azul. Esquivar en verde conserva la respuesta para otro golpe. En mapas abiertos la respuesta sigue siendo automática al esquivar. No consume acción ni recurso y no requiere otra tirada. La base es 8 por el multiplicador de daño del héroe, redondeada hacia abajo. Se suman las bonificaciones de equipo y talentos aplicables y se resta la defensa física o, para el mago, la druida y el bardo, la resistencia mágica. Se respetan la reducción de armadura y la Marca del defensor. La respuesta no activa pasivas ni aplica estados.

En los ataques y contraataques de la demo, el equipo suma una cantidad fija del tipo de daño del héroe. El mago, la druida y el bardo usan el bono mágico. El paladín, el guerrero y la arquera usan el físico. El bono se suma tras aplicar los multiplicadores y antes de descontar la defensa. La Marca se calcula sobre el resultado positivo. Por ejemplo, con 15 de daño bruto, +2 de equipo y 5 de defensa quedan 12 de daño. Si el enemigo tiene Marca, recibe 15.

### Recomendaciones operativas propuestas

- Daño final = máximo(0; daño bruto − defensa correspondiente), con redondeo aún pendiente. La defensa no genera curación.

### Pendiente

- Cómo se redondean resultados fraccionarios y en qué momento del cálculo.
- Si una defensa suficiente reduce el daño a cero o existe un mínimo de daño.
- Cálculo de habilidades, mejoras por equipo y ataques de daño mixto.
- Si todos los enemigos usan los mismos dados básicos o dados propios.

## 7. Enemigos, percepción y alarma

### Confirmado

Cada enemigo dispone de vida, movimiento, alcance, percepción y daño. Las estadísticas necesarias para impacto y defensa deben incorporarse al catálogo cuando se definan sus valores.

- Si no ve a nadie y carece de información reciente, permanece quieto en su posición.
- Puede detectar jugadores cuando estos atraviesan su campo de visión orientado, respetando obstáculos.
- Los enemigos se mueven y actúan durante la fase enemiga.
- La alarma se comunica mediante percepción entre enemigos: cuando B puede percibir a A y A detectó a un jugador, B recibe también la información de dónde está ese jugador.
- B puede conocer la posición comunicada aunque todavía no tenga visión directa del jugador.

Esta información compartida no elimina las comprobaciones de alcance y trayectoria necesarias para atacar.

### Percepción y alarma provisionales de la demo

- Cada enemigo mira en una dirección cardinal. Su cono abarca 90° con los bordes incluidos. El alcance Manhattan es de cinco casillas, seis para el goblin arquero, el Rey de los Goblins y Selene. Los muros interrumpen la visión, incluso por una diagonal entre dos muros que se tocan en una esquina. La cercanía por detrás no basta para detectar.
- Un testigo directo (!) comunica una posición a los enemigos que pueden verlo. La alarma recorre un único salto. Un receptor solo puede dar su propia alarma cuando ve a un héroe.
- Sin visión directa, el enemigo investiga la última posición conocida (?) durante dos fases enemigas desde la última información. No sigue los desplazamientos ocultos del jugador ni ataca a ciegas. Si vuelve a ver a un héroe, necesita además alcance y trayectoria para atacar.

### Pendiente

- Balance definitivo de alcances, propagación y duración de la búsqueda.
- Prioridad definitiva entre jugadores visibles, giros, rutas bloqueadas y orden interno de los turnos enemigos.

## 8. Sigilo y entrada en combate

### Confirmado

- El sigilo se deriva de no ser percibido por ningún enemigo.
- Iniciar el combate atacando sin haber sido percibido otorga daño crítico al ataque inicial: el resultado del d20 se multiplica directamente por 1,50 y no se tira el d6.
- Atacar y revelar al personaje rompe esa situación de sigilo.
- La detección visual depende de la orientación del enemigo y de los obstáculos.

### Sigilo provisional de la demo

En los mapas abiertos con percepción, todo el grupo explora mientras ningún enemigo vivo vea a un héroe ni esté buscando. Se conservan el orden de turnos y una acción por turno. Si un aliado está en combate, esconderse individualmente no concede el crítico. El grupo recupera el sigilo cuando terminan todas las alertas y búsquedas.

El ataque inicial revela la posición del atacante incluso al fallar y consume la acción habitual. Se conserva la comprobación de impacto con D100 cuando corresponde. Un acierto aplica ×1,50 al D20 sin D6 de daño. Juicio del guardián mantiene su excepción al D100 y aplica el beneficio a todos sus blancos. Las campañas con la regla antigua de proximidad conservan el daño habitual.

## 9. Muerte, altares y derrota

### Confirmado

- Un jugador con cero puntos de vida queda muerto.
- Puede ser revivido mediante una estatua o altar disponible en una stage posterior.
- Las stages 1 y 2 no contienen altares de resurrección.
- Los altares comienzan a aparecer a partir de la stage 3.
- Si muere todo el grupo, la partida termina y se inicia una nueva.

### Excepción provisional de la demo

En los mapas abiertos de la demo, el patio incluye un revividor y el Santuario tiene el Altar de las almas. Un superviviente gasta su acción para revivir a todos los caídos con 1 PV cada uno. Cada altar admite un solo uso compartido. Si no hay caídos o faltan casillas libres para alguno, se rechaza la interacción sin gastar la acción ni el altar. La derrota de todo el grupo sigue siendo definitiva.

En la [expedición por fases](#expedición-por-fases-en-la-demo) sin muerte permanente se puede auxiliar a un aliado durante el combate. Al entrar a la siguiente fase, el grupo recupera la vida, incluidos los caídos, con los modificadores del encuentro entre fases. Con muerte permanente, la primera baja impide el auxilio y el acceso al tesoro.

### Pendiente

- Vida con la que se revive, costo, usos y quién activa el altar.
- Destino y disponibilidad de los objetos de un personaje muerto.
- Qué puede ver o hacer el jugador mientras espera ser revivido.
- No se ha establecido que todas las stages posteriores contengan un altar.

## 10. Cofres, botín e inventario

### Confirmado

- Al limpiar una sala, sus cofres pendientes se abren automáticamente y entregan botín bueno: no generan mímicos, serpientes, trampas ni otras consecuencias negativas.
- Confirmado el 06/11/2026: se pueden abrir cofres antes de matar a todos los enemigos. La apertura manual sortea armamento de la clase del personaje seleccionado que abre, poción o serpiente.
- Las probabilidades descritas como 33 %, 33 % y 33 % se interpretan como tres resultados equiprobables de un tercio cada uno, para sumar el 100 %.
- Botín posible: pociones, armas, piezas de armadura y otros ítems por definir.
- Consecuencias negativas posibles: mímico, serpiente, trampa y otras por definir.
- Los jugadores pueden pasarse objetos entre ellos. En la demo 0.3 pueden [compartir objetos y monedas](docs/eventos-botin.md#compartir-entre-viajeros) en los descansos de campaña y del Abismo, antes de marcarse como listos. En ese momento la entrega no exige distancia ni gasta acción.
- Cada instancia de objeto es única; no puede duplicarse.
- Un personaje solo puede recibir y tener en su bolsa o equipo objetos compatibles con su clase. No puede recoger, conservar ni equipar objetos exclusivos de otra clase; la restricción también se aplica al botín, recompensas y futuras transferencias. Por ejemplo, un paladín no puede tener arcos de arquera ni botas de mago. Confirmado por el responsable el 20/10/2026.
- Bolsa de cuatro espacios, más cuatro ranuras de equipo: casco, pechera, arma y botas. En el inventario, el casco queda arriba de la pechera, el arma a su derecha y las botas debajo.
- Las pociones ocupan cuatro casillas propias en una fila debajo de Movimiento y Tu acción; no consumen espacio de bolsa. Al recibir botín o recolectar, se comprueba el cupo correspondiente. Se prevén pociones de defensa, fuerza y recurso para más adelante; sus efectos aún no están definidos.
- El paladín equipa escudos en su ranura de arma y no espadas. El escudo inicial sustituye a la espada provisional de la demo; las instancias guardadas se convierten sin cambiar su ID.
- Estas piezas son objetos obtenibles como botín. Modifican estadísticas, sin cambiar la apariencia del personaje.
- Se puede descartar un objeto de la bolsa o de las casillas de pociones. Equipar, desequipar, consumir y descartar deben pedir confirmación explícita para evitar acciones accidentales; cancelar no ejecuta la acción.
- Desequipar requiere un espacio libre en la bolsa. Al equipar una pieza en una ranura ocupada, ambas piezas se intercambian: la anterior ocupa exactamente el espacio de bolsa de la nueva, incluso con bolsa llena. Confirmado por el responsable el 20/10/2026.

### Conjuntos y rarezas provisionales de la demo

Cada clase dispone de un conjunto exclusivo de casco, botas, pechera y arma. Las piezas comunes existentes carecen de conjunto. Las raras, épicas y legendarias añaden un atributo extra y cuentan para el conjunto de su clase. Se pueden combinar rarezas. Solo cuentan las piezas equipadas. Con dos o tres se activa la primera bonificación y con cuatro se aplican ambas. Al quitar una pieza se recalculan los bonos.

La apertura manual mantiene los tres resultados equiprobables. **Solo si sale un arma** se tira un D100 para determinar su rareza. Del 1 al 65 es rara, del 66 al 90 épica y del 91 al 100 legendaria. El arma corresponde a la clase de quien abrió el cofre. Si falta espacio, el objeto conserva su identidad y atributos hasta que lo recoja un personaje compatible. Recogerlo o limpiar la sala después no vuelve a sortearlo. La apertura automática conserva el botín bueno configurado para cada cofre.

En mapa abierto, del nivel 2 al 6, cada personaje obtiene además una [recompensa de equipo por nivel](docs/demo.md#recompensas-de-equipo). Se reclaman en orden, una sola vez por nivel, durante el turno propio, con el personaje vivo y sin D6 de daño pendiente. Reclamar conserva la acción. Si falta un espacio de bolsa, la entrega queda pendiente.

### Requisitos operativos propuestos

- Un cofre se resuelve una sola vez. Su estado, contenido y consecuencia quedan registrados.
- Un cofre resuelto antes de limpiar la sala no genera una segunda recompensa al limpiarla.
- Los monstruos creados por cofres quedan incorporados al estado de la sala.
- Transferir un objeto cambia su propietario en una operación indivisible; nunca crea una segunda instancia.

### Pendiente

- Cantidad, calidad y tabla del botín bueno entregado automáticamente tras limpiar la sala.
- Reparto del botín automático y tratamiento de un inventario lleno.
- Tablas y balance definitivos dentro del armamento y las pociones; la demo usa armas compatibles y pociones comunes del catálogo.
- Costos y distancias definitivos para abrir cofres y transferir objetos fuera del descanso.

## 11. Salas, stages, progresión y final

### Confirmado

- Encontrar y usar una puerta permite pasar a la sala siguiente.
- Es posible avanzar sin matar enemigos y sin obtener botín.
- Las zonas posteriores tienen enemigos más fuertes, por lo que evitar combates y recompensas dificulta el avance.
- Los personajes suben de nivel durante la aventura y mejoran sus estadísticas base.
- Cada clase prioriza estadísticas distintas al subir de nivel. Las estadísticas puntuadas tienen un máximo base de 10; el equipo puede elevarlas por encima de ese límite. Los valores y ritmos concretos siguen pendientes de balance.
- La ficha muestra daño físico y mágico junto con los atributos puntuados; la barra de vida indica HP actuales y máximos.
- El equipo obtenido modifica sus estadísticas.
- Al pasar de stage recuperan la mitad de la vida que habían perdido.
- Completar el juego termina la partida. Puede iniciarse otra.

### Experiencia y talentos provisionales de la demo

Cada integrante del grupo recibe la recompensa completa, incluidos los personajes caídos. Activar un pilar otorga **25 XP**. Derrotar a un enemigo otorga **25 XP**, salvo un centinela (**50 XP**) o cualquiera de los dos jefes, el Rey de los Goblins y Selene (**100 XP** cada uno). Cada recompensa se concede una sola vez.

| Nivel | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- |
| XP acumulada necesaria | 0 | 50 | 125 | 225 | 350 | 500 |
| Puntos de talento obtenidos en total | 0 | 1 | 2 | 3 | 4 | 5 |

La experiencia de cada personaje tiene un tope de 500 XP, correspondiente al nivel 6. Al subir, cada clase mejora sus atributos según la [tabla de crecimiento](packages/content/src/prototype.ts). Los atributos base puntuados tienen un límite de 10. Un personaje vivo suma a su vida actual la diferencia entre el máximo nuevo y el anterior. Si tenía 20 de 40 y su máximo sube a 46, queda con 26 de 46. Los caídos conservan 0 de vida.

Desde el nivel 2 se gana un punto por nivel. Cada clase tiene dos ramas de cuatro talentos. Cada talento cuesta un punto y, a partir del segundo de la rama, exige el anterior. El cuarto de cada rama otorga una [especialización](docs/demo.md#especializaciones). Los cinco puntos disponibles permiten especializarte y aprender el primero de la otra rama o combinar tres talentos de una rama y dos de la otra.

Solo un personaje vivo puede aprender talentos durante su propio turno y sin una tirada de daño pendiente. Aprender conserva la acción del turno y la elección es permanente dentro de la campaña. La [guía de la demo](docs/demo.md#nivel-y-talentos) explica cómo hacerlo desde el celular.

### Salida de stage: confirmado

- La puerta no traslada automáticamente a todo el grupo.
- Cada jugador vivo debe cruzarla individualmente.
- Quien cruza queda inhabilitado para seguir jugando en la stage actual y espera a los demás.
- La stage siguiente comienza cuando cruzan todos los jugadores vivos. Los personajes muertos no bloquean esta condición.
- El estado de espera individual debe persistirse si se guarda la partida a mitad de la salida.

### Compatibilidad con la muerte: confirmado

Los personajes muertos avanzan con el estado del grupo a las stages siguientes y conservan su condición de muertos. Solo reviven al activar un altar según las reglas de resurrección. No tienen que cruzar físicamente la puerta ni recuperan vida por la transición de stage.

### Santuario provisional de la demo

En el patio abierto con etapas hay que activar los cinco pilares y derrotar al Rey de los Goblins. El resto de los enemigos puede quedar vivo. Cruzar exige estar sobre la salida o a distancia Manhattan 1. Consume la acción y termina el turno. Quien cruza espera fuera del tablero, sin turnos, ataques enemigos ni daño final por veneno. Esta protección es provisional.

El Santuario comienza cuando todos los supervivientes han cruzado, incluso si el último personaje que quedaba en el patio cayó. El grupo conserva recursos, progreso, inventario y equipo. Los vivos recuperan la mitad de la vida perdida, redondeada hacia arriba. Se eliminan los efectos temporales y el botín abandonado. No hay regreso al patio. El [inicio directo](docs/demo.md#santuario-de-la-luna-sumergida) crea personajes nuevos con su equipo inicial.

Los [objetos del Santuario](docs/demo.md#objetos-del-santuario) son opcionales y se habilitan al entrar en la etapa, tanto por cruce como por inicio directo. Los guardados que ya estaban en el Santuario sin objetos conservan esa modalidad. Para interactuar hace falta estar sobre el objeto o a distancia Manhattan 1 y disponer de la acción. Un uso válido consume la acción y cierra el movimiento.

- Los cinco cofres lunares siguen las reglas de apertura y botín. Abrir un cofre no libera su casilla. Si queda botín pendiente, recogerlo requiere compatibilidad de clase, espacio y otra acción.
- Cada uno de los cuatro lotos de rocío entrega una poción menor una sola vez. Sin espacio de pociones, la flor queda disponible.
- Los dos obeliscos de marea tienen una carga compartida por obelisco. Quien usa uno recupera hasta 100 puntos de su recurso de clase, sin superar el máximo.
- La fuente de loto cura hasta 8 PV una vez por personaje en esta etapa. El uso de la fuente del patio se cuenta por separado.
- Con el recurso o la vida al máximo se rechaza el uso del obelisco o de la fuente, respectivamente. Se conservan la acción y el uso.
- El Altar de las almas aplica la [excepción de resurrección de la demo](#excepción-provisional-de-la-demo).

Las siguientes mecánicas y cifras son provisionales.

- **Espectro lunar**. Puede recorrer hasta tres pasos de ruta libre en un salto. Solo se materializa en la última casilla, así que el sangrado cuenta un paso y la fisura comprueba la entrada en el destino. Su garra mágica alcanza una casilla.
- **Guardián de cristal**. Ataca a un paso con daño físico. Cada golpe mágico directo que le quita vida devuelve al atacante el 25 % de los puntos realmente perdidos, redondeado hacia arriba. También puede reflejar un golpe letal.
- **Sirena abisal**. Su canto mágico alcanza tres pasos. Si causa daño y el blanco sobrevive, lo atrae una casilla cardinal libre hacia ella. Prioriza el eje con mayor separación y, en empate, el horizontal. Si no hay paso libre, el blanco permanece en su lugar.
- **Sauce maldito**. Está fijo y causa daño físico hasta a tres pasos. Si daña al blanco y este sobrevive, **Raíces** impide su movimiento durante el próximo turno. El personaje conserva su acción.
- **Selene, reina del eclipse**. Ataca con magia a tres pasos. Con más de dos tercios de vida solo daña al blanco. Al quedar en dos tercios o menos entra en **luna llena** y alcanza también a los compañeros a distancia Manhattan 1 del blanco. Con un tercio o menos entra en **eclipse** y el radio sube a 2. El área exige trayectoria libre desde el blanco. Cada compañero afectado recibe la mitad del daño principal tras la protección del paladín, redondeada hacia abajo.

Si Selene cae y queda al menos un personaje vivo, el grupo gana sin tener que eliminar a los demás enemigos ni usar otra puerta. Si cae todo el grupo, pierde.

### Recuperación entre stages: interpretación operativa

Para un personaje vivo:

vida nueva = vida actual + 0,5 × (vida máxima − vida actual).

Ejemplo: con 100 de vida máxima y 40 actuales, recupera 30 y queda con 70.

Un personaje muerto permanece muerto: la recuperación entre stages no sustituye al altar.

### Pendiente

- Recompensas, reparto de experiencia, crecimiento y talentos definitivos de la aventura.
- Cantidad y estructura de salas y stages.
- Cómo se distinguen las puertas internas de una sala y las salidas de stage, si son mecanismos diferentes.
- Definir para la aventura completa qué sucede con enemigos y cofres de una sala abandonada y si se puede volver.
- Recuperación de recursos de habilidades entre etapas. En la demo se conserva el saldo.
- Redondeo definitivo de la recuperación de vida. En la demo se redondea hacia arriba.

## 12. Guardado y continuación

### Requisito confirmado

Guardar los ítems y todos los datos de la partida para poder continuarla posteriormente. La recuperación se realizará mediante un código privado, sin exigir cuentas de usuario.

### Diseño recomendado

El servidor conserva una instantánea persistente del estado. El guardado automático ocurre después de cada operación de juego confirmada, incluyendo las tiradas. Un guardado manual o «guardar y salir» puede usar el mismo mecanismo.

Para una sola acción, el resultado y el cambio de estado deben persistirse juntos. Cargar una partida restaura un resultado ya resuelto; no vuelve a sortearlo. La continuación recupera el último punto confirmado.

| Área               | Datos necesarios                                                                                                                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identidad y reglas | Identificador de partida, versión del formato, versión de reglas y contenido, estado activa/pausada/ganada/perdida y mecanismo de código privado de recuperación.                                    |
| Grupo              | Posiciones del lobby, asociación de cada jugador con su personaje y mecanismo para recuperar el control.                                                                                             |
| Personajes         | Clase, nivel, experiencia, talentos aprendidos, último nivel de equipo reclamado, salud, estadísticas base, modificaciones, equipo, inventario, recursos, efectos, posición, condición vivo/muerto y estado de espera después de cruzar la salida de stage. |
| Mundo              | Stage y sala actual, salas visitadas, puertas y objetivos resueltos, posiciones y estados de objetos.                                                                                                |
| Enemigos           | Salud, posición, orientación, recursos, condición, percepción/alarma y objetivos o última posición conocida cuando proceda.                                                                          |
| Cofres y botín     | Cofres abiertos, resultados ya determinados, consecuencias activadas e identificadores y propietarios únicos de objetos.                                                                             |
| Turnos             | Número de ronda, fase jugadores/enemigos, actor activo, jugadores pendientes de cruzar, fase movimiento/acción, tirada de movimiento ya realizada y casillas restantes.                              |
| Resultados         | Tiradas resueltas, eventos confirmados e identificadores de comandos procesados para impedir duplicación. Si se usa aleatoriedad reproducible, estado del generador.                                 |

Las animaciones se reconstruyen desde los eventos o el estado confirmado. No hace falta guardar un fotograma del tablero.

### Recomendaciones de integridad

- Cada partida tiene un único estado autoritativo y una única línea de continuación activa.
- Las órdenes repetidas por doble toque o reconexión no aplican dos veces la misma acción.
- La partida no depende de que permanezca conectada la notebook o el creador de la sala.
- Los identificadores de objetos se mantienen al cargar y al transferirlos.
- Se restauran los personajes muertos y sus posibilidades de resurrección.
- Los datos se escriben en almacenamiento persistente del backend, además del estado que mantiene una sala activa en memoria.

### Pendiente

- Cómo se emite y recupera el código privado y cómo cada celular vuelve a controlar su personaje. Se recomienda distinguir el código de entrada al lobby del código para recuperar el guardado.
- Quién puede guardar, pausar, continuar y cerrar la partida.
- Reacción a la desconexión de la pantalla compartida. La desconexión del control activo ya está contemplada en el reloj de turno.
- Política para partidas ganadas/perdidas: conservar como historial y bloquear su continuación, reiniciar o permitir regresar a un guardado previo.
- Política de compatibilidad con cambios futuros de reglas y contenido.

## 13. Arquitectura propuesta, sin decisión nueva de stack

Se mantiene como propuesta inicial TypeScript, Phaser para el tablero, React para las interfaces, Node.js con Colyseus para las salas y un módulo propio para las reglas. La demo local usa PostgreSQL y Docker Compose por solicitud posterior; el alojamiento público sigue pendiente. Ver [alcance implementado](docs/demo.md).

Separar las responsabilidades:

- Pantalla compartida: representación del estado y animaciones.
- Control móvil: ficha, selección y envío de intenciones del jugador.
- Servidor: validación, turnos, tiradas, enemigos, propiedad del botín y persistencia.
- Motor de reglas: resolución del combate, movimiento, percepción y progresión.
- Contenido: clases, enemigos, habilidades, ítems, mapas y aventuras.

La arquitectura debe permitir completar esas tablas de contenido más adelante sin incrustarlas en las pantallas.

## 14. Próximas decisiones de mayor impacto

1. Concretar el redondeo y el mínimo de daño después de aplicar defensa.
2. Decidir si se mantiene en la aventura completa la protección durante la espera que usa la demo.
3. Ajustar los parámetros de percepción, alarma y búsqueda tras probar la exploración por turnos.
4. Determinar costos de abrir cofres, pasar objetos y revivir, además del reparto del botín automático.
5. Definir quién controla la recuperación mediante código y las políticas de desconexión.

Las estadísticas, habilidades y tablas definitivas de objetos permanecen en standby. La capacidad de bolsa y las cuatro ranuras de equipo ya están confirmadas.

## Decisiones confirmadas: barras de clase y roles

Paladín tanque: mayor vida y armadura, menor daño; Fe dorada. Guerrero: equilibrio entre vida y daño físico; Furia roja. Mago: mayor daño y resistencia mágica, poca vida y alcance 2; Maná celeste. Arquera: alcance 3, poca vida y alto daño; Enfoque verde claro. Ya es seleccionable con estadísticas provisionales.

Barra dividida en tercios: especial consume uno, ulti los tres. Básicos e ítems recuperan recurso. Para la demo se aceptaron inicio en 1/3, recarga de 1/3 por básico o poción y habilidades de daño aumentado. Valores, nombres y multiplicadores numéricos temporales en [contrato de demo](docs/demo.md); no fijan balance definitivo.

Por decisión del responsable, **Impacto consagrado** aumenta un **75 %** la armadura (defensa física) y la resistencia mágica del paladín y un **25 %** ambos atributos de los aliados vivos que estén a una casilla al lanzarlo. No causa daño. La demo mide esa distancia en pasos horizontales y verticales (distancia Manhattan), por lo que excluye las diagonales.

**Juicio del guardián** causa daño alrededor del paladín. La demo incluye las ocho casillas vecinas, también las diagonales. La duración de la mejora, el redondeo y la resolución de dados siguen las políticas temporales del [contrato de demo](docs/demo.md#habilidades-del-paladín).

## Estados provisionales de la demo

Estos efectos y valores son de prueba. El ataque debe causar daño y el blanco debe sobrevivir. Los estados distintos pueden coexistir. Repetir uno renueva su duración sin acumularlo, salvo el veneno.

| Ataque | Efecto en el enemigo | Fases enemigas |
| --- | --- | ---: |
| Paladín · básico | Provocación. Solo puede atacar al paladín que lo provocó mientras siga vivo. | 1 |
| Guerrero · Corte furioso | Armadura rota. Pierde el 40 % de la armadura, con la reducción redondeada hacia arriba. | 2 |
| Guerrero · Furia desatada | Quemadura. Pierde 3 de vida antes de actuar en cada fase. | 2 |
| Mago · Lanza de hielo | Congela al blanco, salvo Choque térmico. No se mueve y puede atacar si tiene un objetivo a su alcance. Los enemigos de las ocho casillas vecinas pierden un paso por ralentización. | 1 |
| Mago · Sobrecarga arcana | Aturdimiento. Puede moverse y pierde el ataque. Superconducción lo amplía a dos fases. | 1 |
| Arquera · Disparo triple | Marca. Recibe un 25 % más de daño directo tras la defensa, redondeado hacia arriba. Los tres impactos se reparten el daño total al mismo blanco tras descontar la defensa una sola vez. | 2 |
| Arquera · Flecha del firmamento | Sangrado. Pierde 2 de vida por casilla recorrida. | 2 |
| Druida · Raíces ancestrales | Raíces. El enemigo permanece en su casilla y aún puede atacar si tiene un objetivo a su alcance. | 1 |
| Bardo · Acorde de trueno | Aturdimiento. El enemigo puede moverse y pierde el ataque. | 1 |

El [mando](docs/demo.md#habilidades-dirigidas) muestra los objetivos previstos de cada ulti dirigida antes de lanzar. La trayectoria respeta los muros.

- **Furia desatada** abre una fisura horizontal o vertical de hasta cinco casillas. El suelo arde durante dos fases enemigas. Hay una sola fisura activa en el tablero, por lo que una nueva sustituye a la anterior, incluso si la abrió otro guerrero. Cada enemigo recibe 3 de daño al entrar en el fuego (6 con el talento Magma), como máximo una vez por fase, además de la posible quemadura del ataque.
- **Sobrecarga arcana** alcanza hasta cuatro enemigos. El primero debe estar a dos casillas o menos. Cada salto elige al enemigo vivo más cercano que todavía no recibió el rayo y esté a dos casillas o menos del anterior. Conserva el 85 % de la potencia del salto anterior.
- **Flecha del firmamento** atraviesa enemigos y prolonga la dirección del tiro hasta seis pasos horizontales o verticales en total. Admite apuntar en diagonal. Cada enemigo aplica la mitad de su armadura, redondeada hacia abajo.
- **Florecer eterno** golpea a un único enemigo. Al causar daño, restaura hasta 12 de vida a cada personaje vivo del tablero, incluida Elyra.
- **Acorde de trueno** alcanza al objetivo y a los enemigos de sus ocho casillas vecinas con trayectoria libre desde el objetivo.

El especial **Himno de valor** del bardo restaura hasta 75 puntos de recurso a cada compañero vivo del tablero cuando inflige daño. El bardo queda fuera de ese reparto. Los apoyos respetan los máximos de vida y recurso y se activan también con un golpe letal. Los [talentos](docs/demo.md#nivel-y-talentos) permiten mejorar esas recuperaciones.

La **serpiente del cofre** envenena al causar daño. El personaje pierde 2 de vida al final de su siguiente turno y 4 al final del segundo. Otra mordida no reinicia un veneno activo. El **Eco errante** inflige daño mágico, reducido por la resistencia mágica. La [guía de la demo](docs/demo.md#estados-de-combate) explica cómo consultar los contadores.

## Pasivas provisionales de la demo

El [motor de pasivas](packages/core/src/passives.ts) aplica estas reglas de prueba mientras el personaje siga vivo. El [botón Pasiva](docs/demo.md#pasivas-de-clase) muestra el valor actual.

- **Paladín · Juramento de hierro.** Absorbe el 30 % del daño directo que recibiría un aliado vivo a una casilla horizontal o vertical tras aplicar su defensa. La transferencia se redondea al entero más cercano y se limita a la vida actual del paladín. La primera transferencia positiva de cada ronda le da 25 de Fe, hasta el tope de 300.
- **Guerrero · Sed de batalla.** Cada 10 % completo de vida máxima perdida añade un 5 % de daño. Recuperar vida reduce la bonificación según los mismos umbrales.
- **Arquera · Ojo de halcón.** Durante su turno, hasta dar el primer paso, gana un 20 % de daño adicional. En la expedición suma 6 puntos al sector verde de ataque, con un máximo del 48 %. En los mapas abiertos suma 15 puntos porcentuales de acierto, con un máximo del 95 %.
- **Druida · Brote vital.** Si Espina silvestre causa daño, restaura hasta 4 puntos de vida al personaje vivo del tablero que más vida haya perdido en puntos absolutos. Puede ser la propia Elyra. Los empates se resuelven por orden de turno.
- **Bardo · Compás compartido.** Si Nota punzante causa daño, el compañero vivo del tablero con menos recurso recupera hasta 25 puntos. El bardo queda excluido. Los empates se resuelven por orden de turno.
- **Mago · Resonancia elemental.** Sus ataques activan las reacciones siguientes si causan daño. El hielo incluye congelación y escarcha. Al expirar la congelación queda escarcha durante una fase enemiga, sin impedir el movimiento.

| Reacción | Condición | Resultado |
| --- | --- | --- |
| Choque térmico | Básico contra hielo o especial contra quemadura normal o intensa | +50 % de daño. Consume hielo y quemadura. El especial no congela. |
| Superconducción | Ulti contra hielo | Consume el hielo y aturde durante dos fases enemigas. |
| Combustión | Básico contra quemadura normal o intensa | Quemadura intensa de 6 de daño por fase durante dos fases enemigas. |
| Explosión tóxica | Básico contra una serpiente sin hielo ni quemadura | Su veneno natural causa 4 de daño a los demás enemigos de las ocho casillas vecinas. |

## Ritmo visual confirmado

Respetar la duración de las animaciones originales y no habilitar la siguiente fase hasta que termine la reproducción. La figura del personaje ocupa aproximadamente una casilla y media; el paladín es algo más alto. Esto no amplía su casilla lógica ni hitbox.
