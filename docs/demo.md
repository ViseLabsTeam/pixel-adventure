# Demo implementada: contrato y políticas de prueba

Revisión del 26 de diciembre de 2026. Versión de aplicación 1.0.0, reglas de demo `0.5-demo`, contenido `prototype-content-0.3.0`, formato de guardado `2`. Ver [arranque](../README.md) y [evidencia](estado-mvp.md).

## Flujo disponible

### Campaña y controles en la versión 1.0

En la portada podés abrir el [diario del viajero](diario.md) y elegir **Historia** para jugar la campaña con enemigos que tienen un 25 % menos de vida y hacen 2 puntos menos de daño directo. También podés comparar la dificultad en el [laboratorio](laboratorio.md#compará-el-balance-de-la-primera-sala). Al cambiar de Historia al Abismo, la selección vuelve a Normal.

En las Forjas y en el Abismo, las nuevas [misiones](misiones.md) cuentan dos apoyos ejecutados o dos esquives del grupo. Las salas que ya estaban guardadas conservan el objetivo original. En el descanso de campaña pueden aparecer el Alquimista lunar y el Cuervo de la fortuna.

El diario de cada control muestra récords por clase, medallas y doce desenlaces recientes. El diario y las [preferencias de lectura](accesibilidad.md) se guardan en ese navegador. En dispositivos compartidos cualquiera con acceso al mismo perfil puede consultarlos. La recuperación de la mesa conserva la partida del servidor y el equipo de sus viajeros.

### Combate en la versión 0.4

En campaña y Abismo, el control muestra el detalle de la [orden elegida](combate-simultaneo.md) antes de confirmarla y el comprobante privado durante la espera. Los [avisos](avisos-combate.md) usan el plazo común y la información visible. El servidor conserva las decisiones automáticas por vencimiento.

La mesa muestra un [resumen por ronda](resumen-ronda.md) mientras el grupo elige la próxima jugada y al terminar el encuentro. Las salas antiguas incorporan el recuento al iniciar su próxima ronda completa.

### Cooperación en la versión 0.3

Durante la planificación, los celulares pueden [señalar en el mapa](combate-simultaneo.md#señales-en-el-mapa) y enviar [órdenes de apoyo](combate-simultaneo.md#apoyar-a-un-compañero). La orden se mantiene privada hasta su resolución. Las señales se comparten de inmediato y caducan sin alterar el guardado.

Las [misiones secundarias](misiones.md) y las [técnicas de pareja](elite-combos.md#técnicas-de-pareja) se resuelven en el servidor. Al ganar, los jugadores pueden [compartir objetos y monedas](eventos-botin.md#compartir-entre-viajeros) durante el descanso. Las clases son únicas en las mesas nuevas y cada pieza de equipo pertenece a una sola clase. Entre clases distintas se pueden entregar pociones, tónicos y elixires.

### Expedición por fases

Al crear una partida local u online desde la web, el grupo entra en la primera fase del patio. Para empezar en el Santuario con personajes de nivel 1, usá **Explorar el nivel 2 → Jugar nivel 2** o [el acceso directo](http://localhost:8088/#/santuario). Los mapas abiertos siguen disponibles en guardados previos. La vista previa de mapas funciona por separado.

Al comenzar cada combate se sortean las tropas entre los [enemigos del nivel](combate-dungeon.md#cómo-leer-la-formación). La fase determina el núcleo de la formación. Las tropas ligeras completan los roles que faltan y el resto de las plazas hasta alcanzar tres enemigos por viajero. La dificultad puede sumar un refuerzo cuerpo a cuerpo y luego otro de retaguardia.

| Fase | Núcleo de la formación | Equipo al superar la fase, en orden de nivel |
| --- | --- | --- |
| 1 | Un pícaro o tanque y un tirador o apoyo | Casco, pechera, guantes |
| 2 | Un tanque y dos roles distintos entre apoyo, tirador y pícaro | Botas, corona, grebas |
| 3 | En el patio, [el Rey de los Goblins, dos guardias y un arquero](combate-dungeon.md#la-guardia-del-rey). En el Santuario, Selene. En las Forjas, Varkhul. | Arma legendaria de la clase, más potente en cada nivel |

En cada sala el grupo empieza en combate con el equipo puesto. En las [expediciones nuevas](combate-simultaneo.md) todos confirman primero la posición y después el ataque. Cada decisión tiene un límite común de 20 segundos. Elegí hasta cuatro pasos y cuidá la vida de tus aliados más frágiles. Hay trampas ocultas de un solo uso en los destinos. Las órdenes se ejecutan en el orden del lobby. Frená la [ruleta](combate-dungeon.md#ruleta-de-combate) en verde para acertar o esquivar.

En las dos primeras fases, derrotá a todos los enemigos. En la tercera, [la caída del jefe](combate-dungeon.md#cómo-ganar-la-sala) mata a su escolta y termina el combate. Al superar cada fase, todos ganan la experiencia necesaria para subir un nivel de personaje hasta el máximo de 6. Una baja aislada no da experiencia. Si cae todo el grupo o hay una baja en muerte permanente, termina la partida.

Para probar el [auxilio entre compañeros](combate-dungeon.md#auxiliar-a-un-compañero), acercate a la cruz de un aliado caído y elegilo desde **Auxiliar**. Verificá que los PV que muestra la mesa coincidan con los del control y que no puedas atacar después de ayudarlo. Al recargar, el héroe debe conservar la vida y la posición confirmadas. Con **Reducir movimiento**, la mesa muestra la cantidad recuperada sin el haz de luz.

La [dificultad según el grupo](combate-dungeon.md#dificultad-según-el-grupo) se aplica en las nueve salas, también si empezás directamente en el Santuario, y en el duelo opcional del Anfitrión. Para comprobarlo, entrá en la primera sala del patio en **Normal**. Con dos viajeros deben aparecer seis enemigos y con seis viajeros, dieciocho. En **Difícil** deben aparecer siete y diecinueve respectivamente.

Compará varias partidas con el mismo grupo y dificultad. Pueden cambiar los nombres, el reparto de roles y las casillas iniciales. Desconectá un control y volvé a entrar. Si nadie actuó entre tanto, debés encontrar los mismos rivales con la misma vida y posición. Una sala guardada antes de incorporar el sorteo conserva su formación hasta la siguiente fase.

Las casillas rojas con una exclamación anuncian los golpes de zona que se resuelven al final de la ronda. En las expediciones nuevas aparecen tras elegir posición. Tratá de neutralizar a quien las amenaza. Consultá los [patrones de cada jefe, flanqueo, sinergias, oportunidades y afinidades](combate-dungeon.md). La entrada de cada jefe dura 5,5 segundos antes de que empiece a correr el reloj del turno. Al llegar a la mitad de la vida, el jefe potencia el área, pasa al [golpe fuerte](combate-dungeon.md#ataques-de-los-jefes) y cambia su música.

Después del último golpe, la pantalla principal muestra **¡Victoria!** durante 4,2 segundos. Los celulares muestran un aviso estático para mirar la mesa. El **Camino al jefe** marca la fase superada y las que faltan. En el patio se pasa de Las ruinas a La guardia y luego al Rey de los Goblins. En el Santuario se pasa de El umbral lunar a La arboleda y luego a Selene. En las Forjas del Abismo se recorren Las minas abandonadas y La fundición infernal antes de enfrentar a Varkhul. Si volvés a cargar una partida que ya llegó al tesoro, entrás directamente a la sala.

En la **Sala del tesoro** cada héroe está frente a su propio cofre. No hay reloj ni orden de turno. Desde tu celular podés aprender talentos y abrir el cofre una vez, incluso si caíste. Elegí la poción antes de abrir. Con las cuatro casillas de poción ocupadas podés liberar una o abrir sin poción.

La fase determina la ranura del equipo. Al abrir, el servidor sortea una de tres variantes de tu clase con igual probabilidad. La bonificación adicional puede ser precisión, agilidad o esquive. Solo la pantalla principal reproduce la apertura y sus sonidos. La escena dura 3 segundos. Tu héroe levanta la pieza a los 1,75 segundos. Después de abrir, el control permite revisar la pieza y [votar en el Consejo](eventos-botin.md#desde-tu-celular) cuando hay otra fase. En **Preparate** podés elegir talentos y revisar la bolsa mientras el resto vota. **Reducir movimiento** en la mesa muestra el resultado directamente.

La pieza se equipa al abrir y la anterior pasa a la bolsa. Si falta espacio, el cofre queda cerrado y el sorteo espera. Descartá una pieza guardada y volvé a intentarlo. El descarte es permanente. Reconectar después de abrir conserva la misma pieza.

| Opción de poción | Efecto al consumirla en combate |
| --- | --- |
| Curación | Recuperás hasta 12 PV y 100 de recurso. |
| Furia | Recuperás hasta 6 PV y sumás 3 de daño durante tus dos turnos siguientes. |
| Pureza | Recuperás hasta 8 PV y eliminás veneno y raíces. |

Tocá **Estoy listo** al terminar. Se bloquean tus elecciones y se espera al resto de la mesa. Cuando todos confirman, se limpian los estados temporales, se recupera la vida y se aplican las consecuencias del encuentro. El grupo conserva equipo, consumibles, recurso y progreso. El tesoro del Rey conduce al Santuario. El de Selene abre las Forjas del Abismo. El de Varkhul cierra la expedición. Las partidas anteriores ya ganadas al derrotar a Selene permanecen terminadas.

### Encuentros entre fases

En cada sala de tesoro salvo la última, el servidor sortea un encuentro común al grupo. Abrir el cofre te da dos monedas. Antes de confirmar podés participar una vez o seguir de largo. Una recarga conserva el encuentro, la decisión y el premio. Los valores son provisionales.

| Encuentro | Elección desde tu control |
| --- | --- |
| Mercader errante | Comprá Furia por una moneda o equipo épico por dos. Dejá un espacio libre en el cinturón o la bolsa según la compra. |
| Altar maldito | Aceptá el pacto para empezar la siguiente fase con el 60 % de la vida y sumar 4 de daño durante esa fase. |
| Herrero | Por 1 moneda, grabá una runa en tu arma equipada (+2 de daño) o en la pechera equipada (+2 de armadura y resistencia mágica). Reemplaza la runa anterior y funciona mientras uses la pieza. |
| Fogata | Ganá 2 de armadura y resistencia mágica durante la próxima fase. |
| Santuario misterioso | Acuerden una bendición para la próxima fase. La primera elección otorga a todo el grupo 2 de daño adicional o 2 de esquive. |
| Cofre mimético | Con espacio en la bolsa, tocá **Arriesgarme**. Tenés un 50 % de probabilidad de conseguir un arma legendaria de tu clase. Una mordida te cuesta hasta dos monedas y te deja con el 45 % de vida al entrar a la próxima fase. |
| [Alquimista lunar](eventos-botin.md#alquimista-lunar-y-cuervo-de-la-fortuna) | En rondas simultáneas, entregá 100 de recurso por 2 de daño o 2 de armadura y resistencia mágica durante la próxima fase. |
| [Cuervo de la fortuna](eventos-botin.md#alquimista-lunar-y-cuervo-de-la-fortuna) | En rondas simultáneas, comprá 2 de esquive para la próxima fase por una moneda o arriesgá una moneda para ganar dos netas con un 50 % de probabilidad. |

La tabla describe las expediciones nuevas. Los [pactos de grupo](eventos-botin.md) pueden reducir aún más tu vida. En guardados anteriores, el pacto personal y la mordida mantienen el 75 % de vida inicial y la mordida no quita monedas.

Con el **Herrero**, revisá la pieza, el efecto y el precio antes de tocar **Grabar**. El saldo es personal y se conserva entre fases. Si abrís tu primer cofre y grabás una runa, te queda una moneda. La mejora requiere una pieza equipada que todavía no tenga tu runa. El servidor descuenta el precio al confirmar la mejora.

La mesa y los celulares muestran a quién pertenece la mejora. El martillo golpea tres veces y cada golpe produce chispas. Las mejoras de varios jugadores se muestran en orden. Esperá a que termine la secuencia para tocar **Estoy listo**. **Reducir movimiento** mantiene el aviso estático y respeta el sonido de cada dispositivo. Al recargar, verificá que se conserven el saldo y la runa sin repetir la secuencia.

El desafío del **Cofre mimético** es individual y opcional. Una vez que el servidor confirma la decisión, el [mimético](../apps/web/src/features/mimic.tsx) despierta frente a tu héroe en la pantalla principal. Cierra las fauces a los 1,4 segundos. A los 1,8 segundos ves a tu personaje alzar el arma o retroceder por la mordida, cada resultado con su propio sonido. A los 3,6 segundos queda la pose final y vuelven los botones del celular. El arma ganada va a la bolsa y podés equiparla antes de confirmar.

Para comprobarlo, abrí el cofre normal y desafiá al mimético cuando aparezca. Compará el desenlace de tu héroe en la mesa con el mensaje del control. Si recargás la sala después de decidir, debe conservarse el resultado por personaje sin repetir el sonido, el sorteo ni la entrega.

### Balance de la expedición

Al ganar o perder, la mesa y los controles muestran el balance del grupo. Abrí **Crónica de los viajeros** para comparar las diez categorías y consultar el equipo de cada héroe. El [recuento](../apps/web/src/features/expedition-results.ts) reconoce a todos los viajeros empatados en el primer puesto de cada categoría con un valor positivo. El [puntaje de la figura de la expedición](combate-dungeon.md#figura-de-la-expedición) se calcula por separado.

Después de una victoria, los totales suben mientras se llenan las barras y aparecen los sellos de las medallas. Cada color indica qué parte de esa cifra corresponde a un viajero. Buscá su banderín debajo del balance. Las cifras exactas de cada personaje están en la crónica. Podés abrirla, aceptar el duelo o volver al inicio sin esperar al recuento. Si activás **Reducir movimiento** en el juego o en el dispositivo, o si el grupo pierde, el resultado aparece fijo desde el primer momento.

**Medallas personales** aparece cuando alguien alcanza una meta. Tocá el nombre del viajero para desplegar sus medallas y comparar cada resultado con el mínimo requerido. Dos compañeros pueden ganar la misma medalla aunque obtengan cifras distintas. Son distinciones de esta expedición y no modifican el botín, los atributos ni la próxima partida.

| Medalla | Meta de la demo |
| --- | --- |
| Luz del umbral | Rescatar a un compañero caído |
| Acero del desquite | Ejecutar 2 contraataques |
| Abrecaminos | Derribar un muro |
| Bálsamo de plata | Curar 20 PV |
| Paso de sombra | Esquivar 5 golpes |
| Golpe de fortuna | Lograr 3 críticos |
| Azote de la mazmorra | Abatir 5 enemigos |
| Furia de dragón | Infligir 100 de daño |
| Muralla de hierro | Recibir 60 de daño |
| Llave del tesoro | Encontrar 6 piezas de equipo |

Los rescates, contraataques y muros se cuentan cuando se resuelven. Si dos viajeros eligen el mismo muro, el reconocimiento es de quien lo derriba. En partidas anteriores a la actualización, esas tres categorías solo registran las acciones nuevas. Un guion indica un dato ausente. Si faltan registros se omite la comparación afectada.

### Dados de la mesa y el control

El D6 turquesa indica movimiento, el D20 rubí indica ataque y el D6 ámbar calcula el daño. Los [dados](../assets/dados/README.md) giran durante 1,6 segundos y muestran en la cara el valor confirmado por el servidor. El daño final se informa aparte. Un halo dorado acompaña los críticos. Con **Reducir movimiento**, la cara aparece sin giro y respeta la espera compartida de la mesa.

### Cámara de la mesa

Abrí **Configuración → Modo de cámara** en la pantalla compartida. El modo elegido se guarda en ese dispositivo. Cambiarlo reactiva el seguimiento automático. En la entrada de un jefe de expedición, los modos dinámico y cinematográfico acercan la cámara y la devuelven al grupo antes del primer turno. Con movimiento reducido se mantiene la vista general.

| Modo | Encuadre automático |
| --- | --- |
| Estratégico | Mantiene una vista amplia y estable. Si el ataque ya cabe en pantalla, conserva el encuadre. |
| Dinámico | Es el modo inicial. Sigue al personaje activo y al grupo cercano, encuadra cada ataque y vuelve al grupo al terminar. |
| Cinematográfico | Alterna acercamientos y planos de conjunto según el ataque. Sigue el recorrido de las ultis, resalta los cambios de fase de Selene y añade una vibración breve en algunos impactos. |

La cámara ajusta el zoom cuando el grupo se separa. Un retrato con una flecha en el borde indica la dirección de cada compañero vivo fuera de campo que siga en el escenario. Los retratos son indicadores. Para ver a todos a la vez, usá **Mapa completo**.

- **Mover la vista**. Arrastrá el tablero con el mouse o un dedo.
- **Acercar y alejar**. Girá la rueda sobre la casilla que querés mantener bajo el puntero, separá o juntá dos dedos en la pantalla táctil o usá **+** y **−**. Los botones ajustan el zoom desde el centro.
- **Manual**. Al arrastrar o cambiar el zoom, el encuadre queda a tu cargo incluso si hay ataques o cambia el turno. Tocá **Volver al personaje activo** para retomar el seguimiento.
- **Mapa completo**. Pulsá el botón del mapa para ver todo el escenario. Volvé a pulsarlo para seguir al grupo. Si ajustás el zoom o arrastrás desde el mapa completo, pasás a la vista manual.

Con **Reducir movimiento**, la cámara actualiza el encuadre sin transiciones animadas, planos de ataque ni vibración. Los controles manuales siguen disponibles. Mover la cámara conserva la posición de los personajes, las reglas de detección y el tiempo del turno.

### Santuario de la Luna Sumergida

Esta sección describe la modalidad de mapa abierto. Para las partidas nuevas de la web, consultá [Expedición por fases](#expedición-por-fases).

- **Desde el patio**, activá los cinco pilares en cualquier orden y derrotá al Rey de los Goblins. Pueden quedar otros enemigos vivos. En tu turno, llegá a la salida o a una casilla contigua en horizontal o vertical y tocá **Cruzar al Santuario**. Gastás la acción y termina tu turno. Esperás fuera de peligro mientras juegan los demás. Cada superviviente debe cruzar.
- **Desde la API**, una campaña con `stage: 2` y sin `dungeon: true` empieza en el mapa abierto con personajes de nivel 1 y equipo inicial. El recorrido de `/mapas/santuario` es una vista previa independiente.

Al pasar desde el patio, el grupo conserva objetos propios, recursos y progreso. Cada superviviente recupera la mitad de la vida perdida, redondeada hacia arriba. Los caídos siguen a cero. Podés revivirlos en el patio antes de cruzar o llegar hasta el Altar de las almas en el Santuario.

En las 43 × 51 casillas del Santuario hay 16 enemigos al empezar. Estos [valores de prueba](../packages/content/src/moon-enemies.ts) pueden cambiar.

| Enemigo | Cantidad | Vida | Pasos | Alcance | Cómo enfrentarlo |
| --- | ---: | ---: | ---: | ---: | --- |
| Espectro lunar | 4 | 25 | 3 | 1 | Salta hasta el final de un camino libre y ataca con magia. Mantené la distancia. |
| Guardián de cristal | 4 | 46 | 1 | 1 | Golpea con daño físico. Refleja parte del daño mágico directo, así que vigilá la vida del lanzador. |
| Sirena abisal | 4 | 27 | 1 | 3 | El canto mágico te atrae un paso si te daña y hay espacio. |
| Sauce maldito | 3 | 38 | 0 | 3 | Está fijo. El daño físico de sus raíces anula el movimiento de tu próximo turno. Conservás la acción. |
| Selene, reina del eclipse | 1 | 156 | 2 | 3 | Al bajar a 104 y 52 de vida, su ataque mágico se extiende a uno y dos pasos del blanco. Separá al grupo. |

Derrotá a Selene con al menos un superviviente para ganar. Consultá las [reglas de transición y combate lunar](../rpg-cooperativo-reglas-v01.md#santuario-provisional-de-la-demo). En las campañas sin etapa guardada se mantiene el final anterior en el patio. Hay que eliminar a todos los enemigos y usar la salida.

### Objetos del Santuario

Los [13 puntos de interacción](../packages/content/src/moon-sites.ts) son opcionales. Aparecen al cruzar desde el patio o crear una partida directamente en el Santuario. Si retomás un guardado que ya estaba en la segunda etapa antes de incorporar los objetos, el escenario conserva sus listas vacías.

En la **vista previa**, tocá un objeto del mapa o abrí **Objetos → Elegir ubicación**. La ficha indica sus coordenadas, su efecto y desde dónde se usa. **Acercarme** recorre la ruta sin gastar acciones ni entregar botín.

En una **partida**, consultá **Personaje → Estados → Objetos del Santuario** desde el celular. En tu turno, ubicate en la casilla del objeto o a un paso horizontal o vertical. Los cofres y obeliscos se usan desde una casilla vecina. Tocá el botón de interacción que aparece cerca del objeto. Cada uso válido consume la acción y termina el movimiento.

| Objeto | Cantidad | Uso en la partida |
| --- | ---: | --- |
| Cofre lunar | 5 | Al abrirlo puede salir un arma de tu clase, una poción o una serpiente, con un tercio de probabilidad cada una. Si falta espacio, una gema en el cofre abierto indica que queda botín. Un personaje compatible puede recogerlo después con otra acción. |
| Loto de rocío | 4 | Cada flor entrega una poción menor. Necesitás una casilla libre de pociones. |
| Altar de las almas | 1 | Revive a todos los caídos con 1 PV cerca del altar. El grupo puede usarlo una vez. |
| Obelisco de marea | 2 | Recuperás hasta 100 puntos de tu recurso de clase. Cada obelisco tiene una única carga compartida. |
| Fuente de loto | 1 | Recuperás hasta 8 PV. Cada personaje puede beber una vez en el Santuario, aunque ya haya usado la fuente del patio. |

El celular indica cuánto recuperarías o por qué no podés usar un objeto. Por ejemplo, si tenés la vida al máximo, conservás tu acción y tu uso de la fuente. La fuente sigue marcada en la mesa porque otros integrantes pueden necesitarla.

### Habilidades del paladín

**Impacto consagrado** consume 100 de Fe y la acción. No causa daño ni requiere tiradas. Aumenta un **75 %** la armadura (defensa física) y la resistencia mágica del paladín. Los aliados vivos que estén a una casilla de distancia Manhattan al lanzar la habilidad reciben un **25 %** adicional en ambos atributos. Cuentan las casillas de arriba, abajo, izquierda y derecha. Las diagonales quedan fuera. Moverse después del lanzamiento no cambia quién recibe la mejora.

El porcentaje se aplica a la suma de la base y el equipo de cada personaje. El incremento de cada atributo se redondea hacia arriba. La mejora no se acumula y se conserva al guardar. En guardados antiguos con dos paladines, si ambos la lanzan, se mantiene la protección más fuerte con su duración original. A igual porcentaje cuenta el último lanzamiento. Su duración provisional termina al inicio del próximo turno del paladín. Si el paladín cae, vence al comenzar la siguiente ronda.

Al recuperar una partida anterior, una mejora que ya estaba activa conserva sus destinatarios y porcentajes originales hasta que venza. Los próximos lanzamientos usan los valores actuales.

**Juicio del guardián** consume 300 de Fe y la acción. Afecta a los enemigos de las ocho casillas vecinas, incluidas las diagonales, sin dañar aliados ni elegir objetivo. Los objetivos se fijan al lanzar y comparten un D20 y, salvo al abrir desde sigilo, un D6 de daño. Cada enemigo aplica su defensa. En la expedición, una ruleta decide el impacto para todos los blancos. En mapa abierto el impacto de esta ulti es automático. El multiplicador de ulti sigue siendo 2,5. El tablero reproduce una sola animación y muestra los resultados de todos los objetivos al terminar.

Estas dos habilidades sustituyen para el paladín el comportamiento genérico de daño aumentado descrito más abajo.

### Druida y bardo

Ambos personajes usan daño mágico. Para lanzar una habilidad elegí un enemigo a dos pasos o menos con trayectoria libre. El apoyo se activa si el ataque inflige daño, incluso cuando derrota al enemigo. Los valores son de prueba.

| Clase | Básico y pasiva | Especial · 100 | Ulti · 300 |
| --- | --- | --- | --- |
| Druida · Elyra | **Espina silvestre** activa **Brote vital**. Quien más vida haya perdido en puntos recupera hasta 4 PV. Puede ser Elyra. | **Raíces ancestrales** impide moverse durante una fase enemiga. El blanco aún puede atacar a alguien a su alcance. Con el [balance 0.2](combate-dungeon.md#dificultad-según-el-grupo), causar daño también cura hasta 6 PV a quien más vida le falte. | **Florecer eterno** daña a un enemigo y cura hasta 12 PV a cada personaje vivo del tablero, incluida Elyra. |
| Bardo | **Nota punzante** activa **Compás compartido**. El compañero con menos recurso recupera hasta 25 puntos. | **Himno de valor** restaura hasta 75 puntos de recurso a cada compañero vivo del tablero. | **Acorde de trueno** daña al objetivo y a los enemigos en sus ocho casillas vecinas con trayectoria libre desde él. Los que reciben daño pierden el ataque de una fase, pero pueden moverse. El acorde conserva un aturdimiento más largo de Superconducción del mago. |

En los empates de las pasivas tiene prioridad el primer personaje en el orden de turno. Los apoyos respetan los máximos de vida y recurso, excluyen a quienes cayeron o salieron del tablero y nunca restauran la propia Inspiración del bardo.

Para probarlos, gastá recurso con un aliado herido. Revisá **Pasiva** desde el control de Elyra o del bardo, lanzá un básico contra un enemigo y compará el cambio de vida o recurso del destinatario con la previsión. Recargar debe conservar el valor aplicado una sola vez.

### Nigromante

El Nigromante es la séptima clase elegible para un grupo de hasta seis viajeros. Usa **Ánima** y ataca con magia a un enemigo vivo a una o dos casillas con trayectoria libre. Probalo en [Osario](laboratorio.md#osario) o abrí el [visor de animaciones](assets.md#nigromante). Los valores son de prueba.

| Habilidad | Efecto |
| --- | --- |
| Dardo fúnebre · Básico | Daña al rival y genera 100 de Ánima incluso si falla. |
| Alzar a los caídos · 100 | Golpea al rival y liga durante tres rondas el espíritu del cadáver disponible más cercano al blanco. |
| Legión de ultratumba · 300 | Daña en cruz al blanco y a los enemigos en sus cuatro casillas vecinas. Liga por una ronda a todos los espíritus disponibles de la sala. |
| Diezmo de almas · Pasiva | Al agotarse un vínculo tras el último golpe del espíritu, el Nigromante recupera hasta 2 PV. |

El especial y la ulti infligen daño aunque aún no haya cadáveres. Para invocar, el ataque tiene que causar daño y debe quedar algún rival vivo. También sirven los cuerpos que acaba de dejar ese golpe. Los jefes, los cuerpos ya vinculados y los enemigos que un élite devolvió a la vida quedan excluidos. Un élite Nigromante tampoco puede robar un cuerpo usado por un viajero.

Los [espíritus aliados](../packages/core/src/necromancy.ts) permanecen en su casilla sin bloquear el paso. Antes de los peligros y del primer ataque enemigo, cada espíritu golpea al enemigo vivo más cercano por 4 de daño fijo, incluso a través de muros. Se cuentan pasos horizontales y verticales. Los empates se resuelven por orden de formación. La ronda de invocación ya cuenta. Si el invocador cae, los vínculos pierden duración sin golpear ni curarlo. Al entrar en la sala del tesoro se disuelven.

El servidor conserva el dueño y las rondas restantes en `bound` de cada enemigo caído. Un vínculo en cero marca un cadáver gastado. Al retomar una ruleta de esquive, la tanda de golpes ya resuelta se conserva. El laboratorio y el informe de la expedición atribuyen el daño efectivo al Nigromante.

### Mesa y controles

Las partidas locales y online admiten de dos a seis jugadores. La pantalla compartida coordina la mesa sin ocupar plaza. Cada teléfono controla un personaje.

En partidas nuevas, cada viajero elige una clase distinta entre paladín, guerrero, mago, arquera, druida, bardo y nigromante. Todas están disponibles para el primer jugador. Si recuperás un guardado con clases repetidas se conservan los personajes y sus pertenencias.

Al elegir clase, el servidor reserva la plaza durante 30 segundos y el formulario la renueva cada 10 segundos. La reserva se consume al unirse, se libera al volver o cambiar el código y vence si se abandona la página. El servidor procesa una solicitud por vez en cada mesa. Si la última plaza ya está reservada, el resto de los controles debe esperar a que se libere o venza la reserva.

Al crear una mesa se elige `LOCAL` u `ONLINE`. `LOCAL` es el valor predeterminado y los guardados anteriores sin el campo `mode` se leen como locales. En online, el anfitrión comparte la mesa por videollamada y envía un enlace HTTPS para los controles remotos. El modo queda en el snapshot y se conserva al recuperar; no cambia las reglas, las identidades, los permisos ni el flujo de comandos. El enlace de invitación contiene solo el código público; los tokens y el código privado de recuperación no se incluyen.

En expediciones nuevas, el celular muestra el tablero táctico durante **Posición** y **Ataque**. En **Resolución**, seguí las jugadas en la mesa y usá el control para las ruletas. En los mapas abiertos y expediciones previas se conserva el control por turnos con tres vistas.

- **Personaje** reúne salud, movimiento, dados y acciones. En **Tu acción** elegí **Básico**, **Especial** o **Ulti** por su ícono de clase. Empezás el turno con el básico seleccionado. Para volver a él, tocá su botón. La selección indica el nombre y el costo de la técnica. La tirada o la activación del paladín confirma la acción. Los cofres y zonas adyacentes muestran una acción contextual.
- **Inventario** muestra el saldo, la bolsa, el equipo, las runas y las pociones. Tocá una pieza para ver sus detalles antes de decidir.
- **Ficha** permite consultar los atributos de tu personaje, su nivel, vida, recurso, experiencia, estados, bonificaciones, pasiva, habilidades y talentos. En expedición también muestra sus resultados acumulados. El reloj sigue corriendo mientras leés.

En el modo por turnos, la composición móvil sigue `ui celular.jpeg` (referencia externa al repositorio). La ficha y el recurso aparecen arriba. Movimiento y Tu acción comparten una fila debajo. Las cuatro casillas de pociones ocupan un contenedor horizontal bajo esos paneles. La bolsa 2 × 2 y el equipo aparecen junto al personaje en la otra pestaña. Atacar, interactuar, usar un objeto o finalizar turno cierran el movimiento según la acción. La ficha muestra ocho atributos puntuados con símbolos en dos columnas. Son precisión, esquive, agilidad, defensa física, resistencia mágica, alcance y potencias física y mágica. La barra de vida muestra los puntos actuales y máximos. Los atributos base se representan en escala 0–10. El equipo se suma después del límite y puede superar 10. Las potencias y el crecimiento por clase son provisionales.

La lista de ataque del control muestra únicamente enemigos vivos a seis casillas o menos, contando pasos horizontales y verticales desde el personaje. Se ordenan por cercanía y se recalcula al moverse o cuando cambia su vida. Si no hay ninguno, el control indica que no percibe enemigos cercanos. Esta lista no altera el alcance de las armas ni las comprobaciones de trayectoria que decide el servidor.

La bolsa tiene cuatro referencias de equipo y las pociones tienen cuatro casillas independientes. El equipo nuevo tiene casco, pechera, arma y botas, con una referencia por ranura. El inventario coloca casco arriba de pechera, arma a su derecha y botas debajo. Las campañas anteriores conservan guantes y pantalones equipados y pueden desequiparlos. Equipar intercambia el ítem de bolsa por el de esa ranura; desequipar requiere un espacio libre. El propietario e ID se conservan. La apariencia depende de la clase, nunca del equipo.

Al tocar una pieza de la bolsa o una poción de Personaje se abre una ventana con sus acciones y los botones **Cancelar** y **Confirmar**. Elegir **Descartar** cambia el aviso y exige **Confirmar descartar**: el objeto se elimina definitivamente de su casilla. Para desequipar se toca la ranura ocupada y se confirma; con bolsa llena la confirmación queda deshabilitada y se explica que hay que liberar espacio. Equipar una ranura ocupada muestra qué pieza volverá exactamente al espacio de la pieza nueva; funciona también con bolsa llena. Usar una poción también pide confirmación. Cancelar o presionar Escape no gasta la acción. Si cambia el estado o turno, se cierra la ventana para revisar la intención otra vez; la confirmación conserva la revisión revisada y no se envía contra un estado más reciente sin volver a revisar.

En las expediciones nuevas, durante **Posición** podés gestionar equipo y usar una poción por ronda antes de confirmar. Durante un turno individual, equipar, desequipar, consumir y descartar gastan la acción y cierran el movimiento al confirmarse. `DISCARD_ITEM` acepta un objeto propio presente en la bolsa o las casillas de pociones; una pieza equipada debe desequiparse primero. El servidor elimina la referencia y el objeto en la misma transacción que el recibo y el evento. Reintentar un descarte confirmado recupera su recibo; un fallo de guardado conserva el objeto y el espacio originales. Eliminar botín no reinicia el cofre ni el interactuable que lo generó.

Todo equipo del [catálogo](../packages/content/src/items.ts) pertenece a una sola clase mediante `allowedClasses`. El servidor valida la posesión, el equipo inicial, reparto de cofres, recolección, equipar y desequipar. La apertura automática de un cofre entrega su objeto al primer vivo compatible con espacio en las casillas correspondientes; si no hay espacio o destinatario compatible, conserva el objeto junto al cofre con el mismo ID. Intentar recoger equipo de otra clase devuelve `ITEM_WRONG_CLASS` sin gastar la acción ni modificar el botín. Las pociones de demo son consumibles comunes, compatibles con las siete clases. Una bolsa llena no impide recibir pociones si hay una casilla de poción libre.

Los guardados incorporan `itemClassRulesVersion: 1`. Al iniciar el servidor, la actualización transaccional respalda cada snapshot anterior en `campaign_save_backups` con la etiqueta `class-items-v1` y convierte el equipo genérico antiguo en la variante de su propietario. Conserva identidades de ítems, referencias de bolsa/equipo, turno, revisión y recibos. La espada genérica antigua de un mago pasa a bastón, con el mismo bono numérico aplicado al atributo mágico. La actualización es idempotente y revierte tanto el respaldo como los cambios si falla el guardado. Un snapshot moderno que contenga equipo de otra clase es rechazado.

Los guardados actuales incorporan `potionSlotsVersion: 1` y cuatro casillas `potions` por personaje. Al iniciar, una migración transaccional guarda el snapshot anterior como `potion-slots-v1` y mueve las pociones que estaban en la bolsa a las casillas nuevas, conservando ID, propietario, revisión y recibos. El cupo de pociones y el de equipo se validan por separado. Curación, Furia y Pureza usan las mismas casillas.

El paladín equipa escudos en la ranura `weapon`. El escudo inicial común aporta +2 de daño físico. Los guardados anteriores incorporan `paladinShieldVersion: 1`. La migración `paladin-shield-v1` convierte la antigua definición `rusty-sword` del paladín en `paladin-shield`, con respaldo y sin cambiar el ID de instancia, las referencias, la revisión ni los recibos.

### Recompensas de equipo

En mapa abierto, abrí **Inventario → Recompensa** en el celular y revisá la pieza de tu clase. Tocá **Reclamar nivel** durante tu turno, con el personaje vivo y sin un D6 de daño pendiente. La pieza va al primer espacio libre de la bolsa. Podés reclamarla incluso si ya gastaste tu acción. Equiparla sigue costando una acción.

| Nivel | Pieza garantizada | Rareza | Atributo extra |
| --- | --- | --- | --- |
| 2 | Casco | Rara | +1 de precisión |
| 3 | Botas | Rara | +1 de agilidad |
| 4 | Pechera | Épica | +1 de esquive |
| 5 | Arma | Épica | +1 de precisión |
| 6 | Arma | Legendaria | +2 de precisión |

Si tenés varias entregas pendientes, reclamá primero la de menor nivel. Si la bolsa está llena, la recompensa espera. Para liberar un espacio podés equipar una pieza en una ranura vacía. Al reemplazar una pieza equipada, la anterior vuelve a la bolsa y ocupa el mismo espacio.

El mando envía `CLAIM_GEAR` con `level`. El servidor determina la pieza según la clase y el nivel que corresponde reclamar. El personaje conserva en `claimedGearLevel` el último nivel entregado. Un guardado sin ese dato equivale al nivel 1 para los reclamos. Descartar una recompensa no vuelve a habilitarla.

### Conjuntos de clase

Tocá una pieza en **Inventario** para consultar su rareza, el atributo extra y las bonificaciones del conjunto. Las piezas comunes iniciales no pertenecen a un conjunto. Para comprobar el primer bono, equipá el casco y las botas de nivel. Con cuatro piezas equipadas conservás el primer bono y sumás el segundo.

| Clase | Conjunto | Desde 2 piezas | Extra con 4 piezas |
| --- | --- | --- | --- |
| Paladín | Alba eterna | +2 de resistencia mágica | +3 de defensa física |
| Guerrero | Forja carmesí | +1 de defensa física | +3 de daño físico |
| Mago | Círculo astral | +1 de resistencia mágica | +3 de daño mágico |
| Arquera | Senda del tejo | +1 de esquive | +3 de daño físico |
| Druida | Bosque primigenio | +1 de resistencia mágica | +3 de daño mágico |
| Bardo | Corte del ruiseñor | +1 de esquive | +3 de daño mágico |
| Nigromante | Vigilia del osario | +1 de resistencia mágica | +3 de daño mágico |

Las armas del [catálogo de conjuntos](../packages/content/src/gear.ts) aportan +3 de daño si son raras, +4 si son épicas y +5 si son legendarias. El mago, la druida, el bardo y el nigromante suman daño mágico. El guerrero, el paladín y la arquera suman daño físico. Estos puntos y los de conjunto se aplican a los ataques y contraataques [antes de descontar la defensa y aplicar Marca](../rpg-cooperativo-reglas-v01.md#críticos-esquivas-y-contraataques-de-la-demo).

### Nivel y talentos

En mapa abierto, abrí **Personaje → Nivel**. En la expedición por fases, aprendé talentos en la Sala del tesoro. La experiencia (XP) se comparte con todo el grupo, incluidos los caídos. Consultá las [recompensas y los umbrales de nivel](../rpg-cooperativo-reglas-v01.md#experiencia-y-talentos-provisionales-de-la-demo). Para probarlo en el patio abierto, activá dos pilares. Cada uno da 25 XP y al llegar a 50 cada personaje sube al nivel 2 y recibe su primer punto.

Tocá un talento para consultar su efecto y sus requisitos. Con tu personaje vivo y durante tu turno, elegí el primero de una rama y pulsá **Confirmar · 1 punto**. Si tenés pendiente el D6 de daño, resolvelo antes. Aprender un talento gasta un punto y deja disponible la acción si todavía la tenías. La elección se conserva toda la campaña. Al recargar, comprobá que el talento siga aprendido y que el punto se haya gastado una sola vez.

Cada clase tiene dos ramas de cuatro talentos. Al nivel máximo podés repartir tus cinco puntos entre ambas ramas de dos maneras. Si invertís cuatro en una, aprendés su **especialización** y aún podés tomar el primer talento de la otra. Si repartís tres y dos, combinás talentos de ambas ramas. Al elegir el segundo de una rama, el menú te advierte qué especialización descartás. En la ficha, una estrella identifica la especialización aprendida.

| Clase | Rama | Tercer talento | Efecto |
| --- | --- | --- | --- |
| Paladín | Bastión | Consuelo | Impacto consagrado cura hasta 6 de vida a cada personaje protegido. |
| Paladín | Justicia | Veredicto | Juicio del guardián suma 5 de daño a cada blanco. |
| Guerrero | Acero | Partemallas | Corte furioso suma 6 de daño. |
| Guerrero | Fragua | Magma | El daño al entrar en la fisura sube de 3 a 6. |
| Mago | Elementos | Catalizador | Provocar una reacción suma 4 de daño directo. |
| Mago | Tormenta | Alta tensión | Los tres saltos de Sobrecarga arcana suman 2, 4 y 6 de daño, respectivamente. |
| Arquera | Cacería | Perforación | Flecha del firmamento suma 5 de daño a los blancos secundarios. |
| Arquera | Acecho | Tiro instintivo | El contraataque suma 5 de daño. |
| Druida | Arboleda | Primavera | Florecer eterno cura hasta 17 de vida por personaje. |
| Druida | Zarzal | Savia brava | Florecer eterno suma 6 de daño. |
| Bardo | Trova | Bis | Himno de valor restaura hasta 100 puntos de recurso a cada compañero. |
| Bardo | Tormenta sonora | Reverberación | Acorde de trueno suma 4 de daño por blanco. |
| Nigromante | Tras el velo | Paso espectral | +1 de esquive. |

#### Especializaciones

Tocá la corona de cada rama para anticipar su efecto. Tras aprender el tercer talento, la corona se convierte en una opción de compra. Si ahorraste para esa rama, podés confirmarla con tu cuarto punto al llegar al nivel 5. El [catálogo de talentos](../packages/content/src/progression.ts) detalla los requisitos. Los bonos de vida y protección se calculan en el momento en que se resuelve el efecto.

| Clase | Rama | Especialización | Efecto adicional |
| --- | --- | --- | --- |
| Paladín | Bastión | Hospitalario | Con la mitad de vida o menos, Impacto consagrado cura hasta 8 PV extra a cada héroe protegido. |
| Paladín | Justicia | Justiciero | Mientras estés bajo Impacto consagrado, sumás 6 de daño al contraatacar. |
| Guerrero | Acero | Berserker | Con la mitad de vida o menos, Corte de espada suma 6 de daño. |
| Guerrero | Fragua | Forjador | Cada enemigo que entra en tu fisura recibe 9 de daño en vez de 6. |
| Mago | Elementos | Alquimista | Una reacción elemental suma 5 de daño directo adicional. |
| Mago | Tormenta | Heraldo del rayo | Cada salto de Sobrecarga arcana pasa de sumar 2 a sumar 3 de daño acumulativo. |
| Arquera | Cacería | Halcón | Con más de la mitad de vida, Disparo triple suma 5 de daño total. |
| Arquera | Acecho | Acechadora | Con la mitad de vida o menos, sumás 7 de daño al contraatacar. |
| Druida | Arboleda | Guardabosques | Con la mitad de vida o menos, Florecer eterno cura hasta 7 PV extra a cada aliado, incluyéndote. |
| Druida | Zarzal | Espina roja | Con más de la mitad de vida, Raíces ancestrales suma 6 de daño. |
| Bardo | Trova | Trovador real | Himno de valor restaura hasta 25 de recurso extra a cada compañero. |
| Bardo | Tormenta sonora | Voz del trueno | Acorde de trueno suma 5 de daño a cada blanco secundario. |
| Nigromante | Tras el velo | Custodio del velo | Diezmo de almas cura hasta 4 PV por espíritu en vez de 2. |
| Nigromante | Ritos funerarios | Señor del osario | Tus espíritus infligen 5 de daño en vez de 4. |
| Nigromante | Ritos funerarios | Toque de difuntos | Legión de ultratumba suma 4 de daño directo por blanco. |

El servidor valida la intención `LEARN_TALENT` y obtiene el personaje de la sesión. El mando solo elige el `talentId`. El guardado conserva la XP y los identificadores de los talentos aprendidos en `progress`. El [motor de progresión](../packages/core/src/progression.ts) calcula el nivel y los puntos disponibles a partir de esos datos.

Las campañas anteriores sin datos de progresión parten de 0 XP y conservan sus valores guardados. El crecimiento sigue [`statsAtLevel`](../packages/content/src/prototype.ts). Al subir de nivel, un personaje vivo recupera tantos puntos de vida como aumenta su máximo. Un personaje caído también progresa y permanece con 0 de vida.

### Estados de combate

En el celular, abrí **Personaje** y tocá **Estados**. Ahí podés consultar los efectos de tu clase y los estados activos de tu personaje y de los enemigos visibles. Los iconos del tablero y de la ficha indican cuántas fases enemigas quedan, salvo el veneno, que cuenta turnos propios. El escudo de Impacto consagrado muestra el porcentaje de mejora.

Los [estados provisionales](../rpg-cooperativo-reglas-v01.md#estados-provisionales-de-la-demo) y sus contadores se guardan con la partida. Para comprobarlo, aplicá Marca con la especial de la arquera y terminá la ronda. Si el blanco sigue vivo, el contador baja de 2 a 1 y conserva ese valor al recargar. Contra el Eco errante, la resistencia mágica reduce el daño de sus ataques.

### Resultados de combate

En **Personaje → Estados** podés consultar las [reglas provisionales de críticos, esquivas y contraataques](../rpg-cooperativo-reglas-v01.md#críticos-esquivas-y-contraataques-de-la-demo). La mesa y el mando distinguen el crítico del D6, la esquiva y el fallo común. En la expedición, el sector verde determina el acierto al atacar. En los mapas abiertos, si el enemigo esquiva tu ataque, termina la acción sin pedir el D6.

En un mapa abierto, con 65 % de acierto y evasión 4, el margen de esquiva es de 12 puntos. Un D100 de 66 a 77 indica esquiva y desde 78 indica fallo. **Un 100 siempre es un fallo simple**, incluso si el margen de esquiva llegara a cubrirlo.

En la expedición, frená en **verde** para esquivar o en el **azul del centro** para esquivar y contraatacar. El azul aparece si el enemigo está a alcance básico, hay línea libre y aún no contraatacaste en esta fase enemiga. En los mapas abiertos el contraataque sigue siendo automático al esquivar bajo esas mismas condiciones. La crónica y el pie del mando muestran la respuesta sin pedir otra tirada ni consumir recurso.

### Habilidades dirigidas

En **Personaje**, elegí un enemigo y tocá la ulti del guerrero, el mago, la arquera, la druida, el bardo o el nigromante. La ulti del guerrero y la de la arquera pueden llegar más lejos que su ataque básico. El porcentaje junto a cada blanco se actualiza para la habilidad elegida. Tocá el contador de enemigos en **Tu acción** para ver a quiénes alcanzaría antes de tirar los dados. El detalle solo identifica a los enemigos que percibís.

El mando consulta `GameView.targets[id].ultimate` del [protocolo](../packages/protocol/src/index.ts) para conocer la validez, el porcentaje, las casillas y los objetivos previstos. El servidor valida el ataque y resuelve el resultado. Las especiales cuestan 100 y las ultis 300. Consultá **Estados** para revisar los [efectos y duraciones de prueba](../rpg-cooperativo-reglas-v01.md#estados-provisionales-de-la-demo). Las [habilidades del paladín](#habilidades-del-paladín) siguen sin requerir un objetivo.

### Pasivas de clase

En **Personaje**, tocá **Pasiva** junto a **Estados**. El panel muestra cómo se activa la habilidad y su valor actual. El paladín ve a quién protege y si ya usó la bonificación de Fe, el guerrero ve su daño adicional, la arquera puede comprobar si mantiene el enfoque y el mago ve las reacciones posibles contra enemigos visibles. Elyra y el bardo ven quién recibiría el próximo apoyo de su básico. El Nigromante ve cuántos espíritus tiene activos. Las pasivas se desactivan al caer.

Los valores siguen las [reglas provisionales](../rpg-cooperativo-reglas-v01.md#pasivas-provisionales-de-la-demo). El servidor los calcula con el [motor de pasivas](../packages/core/src/passives.ts) y los comunica mediante [`PlayerView.passive`](../packages/protocol/src/index.ts).

## Fixtures del encuentro

Fuente ejecutable: [prototype.ts](../packages/content/src/prototype.ts). No es balance definitivo.

| Clase    | Vida | Precisión | Esquive | Agilidad | Defensa | Resistencia | Alcance |
| -------- | ---: | --------: | ------: | -------: | ------: | ----------: | ------: |
| Paladín  |   60 |         7 |       3 |        3 |       6 |           2 |       1 |
| Guerrero |   48 |         8 |       4 |        5 |       3 |           1 |       1 |
| Mago     |   32 |         8 |       4 |        4 |       1 |           6 |       2 |
| Arquera  |   34 |         9 |       6 |        7 |       1 |           2 |       3 |
| Druida   |   36 |         8 |       4 |        4 |       2 |           5 |       2 |
| Bardo    |   38 |         9 |       5 |        6 |       2 |           3 |       2 |
| Nigromante | 34 |         8 |       3 |        4 |       1 |           5 |       2 |

El patio usa 58 × 70 casillas lógicas. Hay 41 enemigos, 11 cofres, una fuente y una salida. La silueta transitable provisional se genera desde el PNG. [collision.json](../assets/mapas/collision.json) registra la base de los muros y los troncos: solo esas casillas bloquean movimiento, visión y ataques; las piedras del piso y las escaleras quedan libres. Los cuadrados sólidos de prueba dejaron de dibujarse. Las copas se superponen a los personajes según la posición de sus pies. El eje vertical crece hacia abajo; las flechas envían pasos cardinales. `caminata_W.gif` muestra subida (−Y), `caminata_s.gif` bajada (+Y), y la caminata lateral se refleja a la izquierda.

El nuevo preset se aplica al crear una campaña. Las campañas ya guardadas mantienen su arreglo de bloqueos persistido. El editor local `/map-editor.html` de Vite permite corregir el JSON; agregar otro mapa al juego requiere conectarlo expresamente al contenido. El trazado de prueba actual procede de [mapa_con_arqueros.json](../assets/mapas/mapa_con_arqueros.json): conserva 1197 casillas bloqueadas y seis copas generadas; el árbol noroeste no tiene silueta y tres árboles todavía no tienen tronco marcado. El mapa incluye 15 centinelas, un eco errante, 14 goblins y 11 goblins arqueros; las cuatro apariciones del editor conservan sus coordenadas anteriores. El catálogo completa las [apariciones para seis jugadores](../assets/mapas/README.md#apariciones-para-seis-jugadores) en cada mapa abierto. Las salas de la expedición usan sus propias posiciones.

El editor permite agregar y mover apariciones de enemigos del [catálogo compartido](../packages/content/enemy-recipes.json), por arrastre, coordenadas o lista de selección. `collision.json` guarda sus IDs, tipos y posiciones; el generador alimenta el preset de partidas nuevas con esa lista. Los JSON antiguos sin enemigos conservan los tres originales de demo; una lista vacía explícita los elimina. Las campañas guardadas conservan sus enemigos y estado persistido. El editor no agrega estadísticas ni habilidades al colocar una aparición.

El editor registra también cuatro apariciones, cofres con objeto de botín e interactuables. La demo incluye ocho plantas de prueba que entregan una poción al personaje adyacente: se usa una vez, exige espacio libre en las casillas de pociones y consume la acción. Pueden estar dibujadas sobre un obstáculo si se alcanzan desde una casilla vecina. `object-5` aún no tiene ninguna casilla accesible adyacente en el mapa actual; queda pendiente corregirlo en el editor. Su estado y la identidad del objeto quedan guardados. Los guardados anteriores sin esta lista se recuperan con lista vacía. Esta política no define el comportamiento de palancas u otros mecanismos.

- Centinela: 24 de vida, alcance 1, movimiento 1. Eco: 18 de vida, alcance 2, movimiento 1. Los enemigos con un jugador a la vista buscan por anchura una casilla de ataque, respetando alcance, trayectoria, obstáculos y ocupación. Pueden alejarse temporalmente del objetivo para rodear un bloqueo.
- Cada personaje empieza con poción (+12 vida y +1/3 recurso), botas de su clase (+1 defensa), equipo de su ranura `weapon` (+2 al atributo de daño físico o mágico) y pechera de su clase (+2 defensa, +1 resistencia). Paladín recibe escudo, guerrero espada, mago bastón y arquera arco. Son valores provisionales de prueba.
- El patio incorpora un revividor de prueba en `(10,-14)`. Un personaje vivo adyacente puede activarlo una sola vez, consumiendo su acción, para devolver a los caídos con 1 punto de vida. El primer compañero reaparece dos casillas al sur `(10,-12)`; los demás se ubican en casillas libres cercanas sin superponerse. Sin caídos o sin espacio legal se rechaza sin consumir la acción. El uso y las nuevas posiciones se guardan junto con el comando; las campañas existentes conservan sus interactuables. Si cae todo el grupo, la partida pasa a derrota y se muestra Game Over: ya no puede activarse el revividor. Esta es una política temporal de la demo.

- Los 11 cofres del patio tienen una poción configurada para su apertura automática al limpiar. La apertura manual usa el sorteo por tercios descrito abajo. El catálogo mantiene casco y variantes de clase del equipo anterior para campañas guardadas. Tras limpiar, el botín bueno se asigna por orden al primer vivo compatible con espacio; si no hay espacio o destinatario compatible queda asociado al cofre y puede recogerse cerca por la clase correspondiente.
- La fuente cura 8 una vez por personaje en este encuentro.

### Políticas temporales

| Tema               | Implementación de esta demo                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Distancia          | Manhattan.                                                                                                                           |
| Trayectoria        | Los muros lógicos bloquean la línea entre centros de casilla. No hay cobertura parcial. |
| Redondeo y defensa | Redondeo hacia abajo tras multiplicar, suma de bonos fijos, descuento de la defensa y mínimo cero. Después se aplica Marca. |
| Omisiones          | Se permite terminar movimiento o turno sin gastar todo.                                                                              |
| Acciones           | Atacar, equipar, desequipar, consumir, descartar e interactuar gastan la acción y cierran el movimiento. Fallar un ataque también consume la acción. Reclamar equipo de nivel y aprender talentos la conservan. |
| Cofres             | Abrir un cofre cercano gasta una acción. El arma de clase, la poción y la serpiente tienen un tercio de probabilidad cada una. Al limpiar se abren los cofres pendientes con botín bueno. |
| Salida | En campañas de mapa abierto con etapas cada superviviente cruza por separado tras derrotar al rey. En el Santuario gana el grupo que derrota a Selene. |
| Enemigos           | La fase enemiga completa se confirma atómicamente con el fin del último turno. No existe un estado intermedio de enemigo persistido. |
| Turno cronometrado | 20 segundos compartidos por etapa en expediciones nuevas. 45 segundos útiles por jugador en turnos individuales.             |
| Desconexión        | La cuenta continúa si se desconecta el control activo. El turno vence aunque no se reconecte.                                      |
| Resultado terminal | Se conserva en PostgreSQL; sus comandos de juego quedan bloqueados. Se puede crear otra mesa desde inicio.                           |

## Percepción, alarmas y sigilo

Estas reglas son provisionales y se aplican a los mapas abiertos con percepción. La mesa dibuja los campos de visión. El control muestra **Sigilo**, **¡Alerta!** o **Buscando**. En **Personaje → Estados** podés consultar la regla durante la partida.

- **Vigilancia.** Un enemigo sin información permanece quieto. Ve hacia adelante en un cono de 90° que incluye ambos bordes. El alcance es de cinco pasos Manhattan, seis para el goblin arquero, el Rey de los Goblins y Selene. Los muros cortan la visión. Pasar justo por detrás no provoca detección por cercanía.
- **Detección (!).** Si un enemigo ve a un héroe, comunica su posición a quienes pueden ver al enemigo que dio la alarma. Hay un solo salto. Un receptor que no ve al héroe no retransmite la noticia.
- **Búsqueda (?).** Sin visión directa, el enemigo investiga la última casilla conocida durante dos fases enemigas. Para atacar necesita volver a ver a un héroe y cumplir las reglas de alcance y trayectoria.
- **Sigilo grupal.** Cuando ningún enemigo está alertado ni buscando, todo el grupo explora. Atacar revela al atacante incluso si falla. Si acierta, el D20 recibe el factor ×1,50 sin tirar D6 de daño. Se mantiene la comprobación de impacto con D100 en los ataques que la requieren. Juicio del guardián sigue sin D100 y aplica el mismo beneficio a toda el área.

Para probarlo, acercate por detrás de un goblin mientras el resto del grupo permanece fuera de los conos. Atacá desde una casilla válida y comprobá que la acción termine tras el D20. Si el goblin sobrevive, alejate de su vista y observá la búsqueda durante las fases enemigas.

La serpiente de un cofre y el Rey de los Goblins aparecen con la posición de quien los invocó. El sigilo permite rodear a los demás enemigos y llegar hasta la salida tras derrotar al rey.

## Contratos ejecutables

- [protocol](../packages/protocol/src/index.ts): comandos validados con Zod. Sobre `commandId + expectedRevision + action`. No acepta actor, daño, tirada ni posición elegidos por el cliente.
- El protocolo acepta `START`, `PLAN_MOVE`, `PLAN_ATTACK`, `ROLL_MOVEMENT`, `MOVE_STEP`, `FINISH_MOVEMENT`, `ATTACK`, `CAST_PALADIN`, `STOP_WHEEL`, `ROLL_ATTACK_D6`, `REVIVE`, `ROAD_DEAL`, `INTERACT`, `EQUIP`, `UNEQUIP`, `USE_ITEM`, `DISCARD_ITEM`, `LEARN_TALENT`, `CLAIM_GEAR`, `OPEN_TREASURE`, `READY_ROOM` y `END_TURN`.
- Los eventos confirmados `EQUIP`, `UNEQUIP` y `HEAL` incluyen `actorId` para ubicar la presentación en la mesa. `HEAL` conserva su tipo y distingue `source: "POTION" | "FOUNTAIN"`; ambos orígenes comparten el sonido de curación, pero sólo la poción produce el efecto verde. El origen es opcional para leer eventos de guardados anteriores de formato 2. No se publica el ID privado del objeto consumido.
- HTTP: POST `/api/campaigns`, `/api/join`, `/api/recover`, `/api/connect`, `/api/reclaim` y `/api/claim`. La creación acepta `{ "mode": "LOCAL" | "ONLINE" }`; si falta, usa `LOCAL`. La web incluye `"dungeon": true` para jugar por fases. Omitirlo conserva el mapa abierto. Agregá `"stage": 2` al crear para empezar en el Santuario. Si se omite la etapa, la campaña empieza en el patio. Las rutas de coordinación requieren token Bearer; los códigos privados van en el cuerpo, nunca en la URL.
- El [servidor HTTP](../apps/server/src/http.ts) marca las respuestas de `/api` con `Cache-Control: no-store`. Rechaza orígenes no permitidos (403) y limita la API a 120 solicitudes por IP en cada ventana de un minuto (429).
- Express devuelve `INVALID_INPUT` ante JSON inválido (400), cuerpos JSON de más de 16 KiB (413) o codificaciones incompatibles (415). Estos errores omiten el contenido de la solicitud tanto en la respuesta como en los registros. En Docker, [Nginx](../infra/nginx.conf) puede rechazar cuerpos de más de 32 KiB antes de que lleguen a Express.
- Salud: `/health/live` y `/health/ready`. El segundo consulta PostgreSQL.
- Colyseus envía mensajes `state`, `receipt`, `failure` y `storage-error`. El cliente envía `sync`, `select` y `command`. Se usan snapshots públicos dirigidos, sin clases Schema ni parches automáticos en esta versión.
- La web valida sesiones guardadas, comandos pendientes, respuestas HTTP y mensajes de sala con esquemas de `protocol` antes de adoptarlos. Una respuesta inválida no reemplaza el estado confirmado ni borra un comando pendiente.
- Las sesiones son tokens opacos; la base conserva hashes SHA-256. El código público solo permite crear slots mientras el lobby está abierto. El privado permite recuperar coordinación. Los códigos de reemplazo duran diez minutos y se canjean una vez.

## Guardado y concurrencia

Las [migraciones](../apps/server/migrations/0001-campaigns.sql) crean campañas, slots, sesiones, recibos y eventos; la [segunda migración](../apps/server/migrations/0002-player-claims.sql) agrega códigos de reemplazo. La [séptima migración](../apps/server/migrations/0007-six-players.sql) admite posiciones de 0 a 5 en `campaign_players` sin reasignar jugadores. `schema_migrations` se administra al arrancar.

Cada campaña se bloquea con `SELECT … FOR UPDATE`. Se consulta el recibo autorizado antes de rechazar una revisión vieja. La resolución usa una copia del estado; snapshot, eventos y recibo se confirman juntos. Solo después se responde y sincroniza. La revisión SQL evita sobrescrituras obsoletas. Un sobre ya confirmado con otro payload se rechaza.

Después del commit, el aviso de actualización de campaña dispara una sola difusión de la sala para cada comando. La escena conserva la grilla y decoración hasta que cambien sus datos; las posiciones, objetivos y barras se actualizan con el estado confirmado.

El registro de salas y la promesa de creación por campaña mantienen una sala por proceso. La creación pública directa está bloqueada; solo el endpoint autenticado puede crearla. **El despliegue soportado es un único backend**; no escalar réplicas sin diseñar exclusión distribuida. La base es la autoridad durable; las salas solo mantienen presencia y selección visual. El guardado se valida con Zod antes de cargar y se rechaza si las versiones no coinciden.

La web espera el primer estado válido de la campaña antes de habilitar órdenes. Si se corta la conexión, espacia los reintentos de uno a quince segundos. Una sesión reemplazada deja de reintentarlo. El servidor vuelve a comprobar las sesiones de los destinatarios en una consulta por actualización. Tras un minuto sin clientes puede liberar salas sin reloj pendiente y recuperarlas desde PostgreSQL cuando vuelva el grupo.

Los comandos pendientes se conservan en sessionStorage para conciliar tras recarga. La última sesión se guarda localmente para volver desde el dispositivo. Los códigos de recuperación no forman parte del estado público. Reasociar conserva personaje e inventario y revoca el token anterior al canjear el código.

## Límites de esta entrega

Sin cuentas, alojamiento público permanente, TLS propio configurado, backups/restauración operativa, limpieza programada de campañas o salas inactivas, múltiples réplicas. El [CI del repositorio](../.github/workflows/viselabs-ci.yml) valida los PR a master. El acceso online de prueba depende de un túnel HTTPS temporal hacia la misma web, API y WebSocket; deja de funcionar cuando se detiene el túnel. Sin pruebas físicas Android/iOS ni mediciones de latencia/FPS. El Santuario tiene animaciones propias para sus cinco tipos de enemigos. Siguen pendientes las orientaciones definitivas y el audio narrativo.

El Anfitrión es el guía visible. La decisión narrativa de que sea el villano final queda documentada en las reglas, sin textos de revelación ni encuentro final en el cliente actual.

## Recursos y presentación de la segunda iteración

El mapa de la mesa ocupa toda la ventana. Una franja superpuesta arriba reúne las tarjetas de personajes con vida y recurso, el actor activo, la ronda, los segundos restantes y las casillas de movimiento. Las tarjetas se compactan al aumentar el grupo; si no caben con un tamaño legible, la franja permite desplazamiento horizontal. Abajo a la izquierda, la crónica deja visibles las dos acciones recientes en orden temporal, con texto ligeramente translúcido: omite avisos de incorporación, narración inicial y cambio de turno; el D20 pendiente aparece hasta que el ataque completo lo sustituye. Los pasos individuales no generan entradas. El menú compacto ofrece invitación, recuperación de controles, configuración, salida, revisión de guardado y leyenda. Las tiradas mantienen su tarjeta animada debajo de la franja superior. El móvil conserva la ficha sin tablero.

Valores temporales aceptados por el responsable: capacidad 300, inicio 100, básico +100 incluso al fallar, poción +100 (tope 300), especial cuesta 100 y ulti 300 incluso al fallar. Un comando inválido no consume ni tira dados. Todos los ataques gastan la acción y respetan alcance y obstáculos. Multiplicadores de daño: paladín 0,65; guerrero 1; mago 1,35; arquera 1,2. Los multiplicadores de prueba de la druida y del bardo son 1,05 y 0,95 respectivamente. El nigromante tiene un multiplicador base de 1. En rondas tácticas, el mago y el nigromante reciben un 25 % adicional en los golpes y trampas. El nigromante aplica un factor de 0,85 al daño directo. El mago aplica 0,95 en campaña y laboratorio desde el [ajuste de la 0.2](combate-dungeon.md#dificultad-según-el-grupo) y conserva 0,85 en el Abismo y en salas anteriores. Especial multiplica por 1,5 y ulti por 2,5 antes del redondeo y defensa. Nombres y efectos no son habilidades definitivas.

Las barras de recurso se dividen en tercios. El paladín usa Fe dorada, el guerrero Furia roja, el mago Maná celeste, la arquera Enfoque verde claro, la druida Savia turquesa, el bardo Inspiración ámbar y el nigromante Ánima violeta.

La [migración 0003](../apps/server/migrations/0003-class-resources.sql) guarda el snapshot anterior en campaign_save_backups, actualiza las estadísticas de clase y añade recursos/consumibles. Conserva IDs, revisión, turnos, tiradas, recibos y equipo. Conserva vida absoluta limitada al nuevo máximo; no cura al aumentar máximos. Solo procesa guardados versión 1 una vez; recargar nunca reinicia la barra. El respaldo de migración no sustituye backups operativos.

## Presentación y avance entre fases

Los comandos de tirada de movimiento, movimiento y ataque guardan animationUntil y animationPending dentro del mismo snapshot y transacción del resultado. El servidor rechaza nuevos comandos durante la espera mínima de animación; acepta la confirmación autorizada de la mesa o libera la espera al alcanzar `animationUntil`. El recibo original se recupera antes de estas comprobaciones: un reintento no repite animaciones ni gastos. La mesa envía animation-complete con la revisión al terminar todos los desplazamientos, ataques y efectos; solo coordinador/display autorizado puede confirmar la revisión vigente. La confirmación se persiste sin avanzar la revisión jugable ni duplicar eventos. Hay un margen de sincronización de 300 ms sobre el tiempo de la animación.

Son campos opcionales compatibles con los guardados anteriores versión 2. Al recargar/reconectar la mesa se reconstruye el último estado sin repetir eventos históricos, se confirma esa reconstrucción y se respeta el tiempo mínimo restante. Si la mesa queda cerrada, el servidor libera la espera al alcanzar `animationUntil` y reanuda el reloj del turno; el control desconectado no lo pausa. Con movimiento reducido, se omite reproducción pero se mantiene la espera común. La fase enemiga sigue resolviéndose atómicamente; sus desplazamientos duran 2 s y los ataques se presentan después, uno por uno. El próximo jugador espera la duración mínima de esa presentación.

En turnos individuales cada viajero dispone de 45 segundos útiles. En [rondas simultáneas](combate-simultaneo.md), todos comparten hasta 20 segundos por etapa de elección. La mesa muestra la cuenta. Se pausa durante las animaciones y las ruletas, y sigue corriendo si se desconecta el control. Cada ruleta tiene su propio plazo. Una reconexión conserva el tiempo restante y los resultados confirmados. Al vencer el turno, el servidor guarda el avance antes de difundirlo. En un ataque de dos pasos pendiente, resuelve primero el D6 de daño una sola vez.

La grilla se alinea con piedras de 16 px mediante el mapa ampliado; cuerpos de 1,5 casillas, paladín 1,6, colisión de una casilla.

El inicio y la sala de espera comparten el [fondo del castillo](../assets/mapas/README.md#inicio-y-sala-de-espera). Debajo del menú, [el Anfitrión](../assets/maestro/README.md) presenta las clases y cambia de postura al pasar el cursor o enfocar **Crear una partida** o **Unirse a una partida**.

## Exploración y goblin de demo

En los mapas abiertos con percepción la alerta o búsqueda de cualquier enemigo pone al grupo en **Combate**. Las partidas anteriores conservan la proximidad como único criterio de combate, con al menos un enemigo vivo a siete pasos Manhattan o menos de un jugador vivo. Estas partidas no otorgan el crítico de sigilo. En ambas versiones, **Exploración** conserva turnos y una acción, pero da seis pasos sin D6. Política temporal de transición: al volver a explorar, el saldo es seis menos los pasos ya gastados; al entrar en combate se limita a cuatro menos los pasos gastados, con mínimo cero. No se permite tirar movimiento después de haber recibido el cupo de exploración en ese turno. Cambiar repetidamente de modo no repone pasos. El siguiente turno de combate vuelve al D6 habitual.

La apertura manual de un cofre sortea una sola vez entre arma, poción de vida y recurso o serpiente. Si sale un arma, el servidor tira un D100 para determinar la [rareza](../rpg-cooperativo-reglas-v01.md#conjuntos-y-rarezas-provisionales-de-la-demo). El 65 % de las armas son raras, el 25 % épicas y el 10 % legendarias. Si falta espacio, el objeto queda junto al cofre con el mismo ID. Al volver a acercarte, solo aparece la opción de recogerlo si tu clase es compatible. Recargar y recoger conservan el resultado original.

La serpiente nace en la casilla legal libre más cercana al cofre. Si no existe ninguna casilla legal, se rechaza la apertura antes de gastar acción o azar. Los cofres sin resolver conservan el botín bueno configurado para su apertura automática al limpiar.

El catálogo y el editor incluyen `goblin-archer`, con 14 puntos de vida de prueba frente a 20 del goblin normal, alcance de prueba de tres casillas, reposo, caminata y ataque derivados de sus GIF. El patio abierto coloca 11 arqueros al empezar; las campañas guardadas conservan sus enemigos y ubicaciones. Los botones de dado usan caras vectoriales. [Reducir movimiento](#dados-de-la-mesa-y-el-control) omite la animación.

La ventana compartida sigue el centro del grupo cercano al personaje activo; los pasos siguen siendo de una casilla y el servidor valida límites, silueta transitable, muros y ocupantes. El origen (0,0) corresponde al píxel (494,366) del PNG. La máscara de 58 × 70 es provisional: separa las ruinas del vacío exterior, pero árboles, escaleras y objetos pintados necesitan colisiones diseñadas a mano antes de una aventura definitiva. El goblin aparece inicialmente fuera de la vista, en (12,6), con reposo y ataque derivados de sus GIFs. Los otros enemigos conservan marcadores provisionales.

La animación lateral, el reposo y el ataque miran a izquierda/derecha mediante reflejo horizontal. Las caminatas W suben y S bajan. Cada paso cardinal de las siete clases dura 2 s. El guerrero usa su caminata de perfil para los pasos laterales. Al atacar, primero termina el clip; entonces aparecen el daño o «Fallo» y la crónica. Tras 650 ms comienza a cambiar la barra de vida durante 450 ms, en el tablero y en las fichas. Un fallo conserva la vida. El servidor ya guarda el resultado autoritativo, pero espera estas fases visuales antes del próximo comando.

Al mostrarse un impacto confirmado que inflige daño positivo, el objetivo —personaje o enemigo— se tiñe completamente de rojo durante 1 s, se desplaza unos píxeles en dirección opuesta al atacante y emite un breve estallido de partículas rojas, sin salir de su casilla visual. El movimiento vuelve a su punto de apoyo al terminar; no modifica la posición lógica, la colisión ni el daño confirmado. Fallos y ataques con daño final cero no producen estos efectos ni el sonido de daño. La opción de movimiento reducido omite la presentación visual. Los eventos históricos no se reproducen al reconstruir la mesa.

Equipar una pieza confirmada emite partículas claras e ilumina al personaje con un desvanecimiento de 1 s. Consumir una poción usa partículas y brillo verdes con la misma duración. Desequipar y beber de la fuente no producen ese brillo. La mesa usa cuatro efectos en archivos individuales, 89 efectos en el banco de sonidos y 16 bucles musicales. Cada una de las nueve fases tiene música propia. Tras el preludio común, el Rey de los Goblins entra con cuernos y redobles, Selene con coros y tresillos de cristal, y Varkhul con golpes de yunque. A media vida se acelera el tema del jefe y se suman instrumentos o notas. Si el navegador bloquea el audio, activalo desde la mesa. También hay un tema de tesoro y dos para los mapas abiertos. Los archivos y el generador están en el [inventario de audio](../assets/audio/README.md). Los sonidos se disparan desde eventos confirmados. La presentación no modifica el turno, la vida ni la posición persistida.

El ajuste local `tableSound` controla el audio de la mesa y comienza activado. La preferencia `sound` habilita los clics y los golpes del herrero en los controles. Ambos ajustes usan el volumen local y se conservan en el dispositivo. Reducir movimiento omite partículas y brillos, pero no silencia el audio. Si el navegador bloquea la reproducción hasta un gesto, el anfitrión puede usar **Activar sonido de la mesa**; un fallo de audio no impide una acción confirmada.

Las expediciones nuevas ejecutan las órdenes confirmadas durante **Ataque**. En los turnos individuales el D6 de movimiento queda sobre las flechas. En las expediciones anteriores, **Tirar D20 + D6** inicia el ataque en una sola pulsación. Después aparece la [ruleta](combate-dungeon.md#ruleta-de-combate). El servidor confirma el resultado y ambos dados al resolverla. Un acierto aplica el daño a cada blanco según sus defensas, un fallo consume la acción sin causar daño. El control muestra la ruleta completa y la mesa una versión reducida.

En los mapas abiertos, el D20 inicia la acción y una comprobación de impacto independiente determina el acierto. Si falla, termina la acción. Si acierta desde sigilo se aplica ×1,50 sin tirar D6. En los demás aciertos el servidor guarda el D20 en `pendingAttack` hasta que se resuelva el D6. Esta vía permite también completar un ataque pendiente de un guardado anterior. El recibo del comando evita repetir tiradas y gastos.

En teléfonos altos, el retrato crece en la vista Personaje hasta aprovechar el espacio que dejan los controles; Inventario coloca un retrato grande debajo del equipo. En teléfonos bajos conserva el tamaño necesario para que los botones y ranuras sigan en una sola pantalla.

El mago usa `caminata_w.gif` al subir (−Y) y `caminata_s.gif` al bajar (+Y), según las vistas de espalda y frente observadas. Los GIF de caminata de paladín, mago, guerrero y arquera conservan todos los fotogramas y distribuyen sus retardos a 2 s por casilla. Los originales no se modifican. La [druida y el bardo](assets.md#druida-y-bardo) y el [nigromante](assets.md#nigromante) cuentan con secuencias propias de reposo, pasos y ataques.

El reflejo horizontal también invierte el origen visual de cada clip (`1 − originX`), porque los GIF conservan márgenes transparentes asimétricos. El contenedor del actor, su casilla y su hitbox permanecen en la misma coordenada al mirar a la izquierda o cambiar entre reposo, desplazamiento y ataque.

La interfaz y los textos de Phaser usan la fuente bitmap local Pixel Operator (regular y negrita), distribuida bajo CC0; desarrollo y Docker sirven los mismos TTF desde `assets/fuentes`.

Las [recetas de actores](../packages/content/actor-recipes.json) asignan carpeta, retrato, altura visual y clips a cada clase o tipo de enemigo. El generador y Phaser consumen la misma receta. Las estadísticas de clase y las plantillas de enemigo están en [prototype.ts](../packages/content/src/prototype.ts); cada aparición de enemigo conserva identidad y posición propias. `archetypeId` permite reutilizar una plantilla visual en varias apariciones y los guardados anteriores usan el ID como valor implícito. El lienzo Phaser adopta el tamaño del contenedor y la cámara recalcula el encuadre al cambiar las dimensiones de la pantalla.

La [migración 0004](../apps/server/migrations/0004-explorable-courtyard.sql) respalda los snapshots 0.2, amplía sus límites y agrega el goblin únicamente en campañas no terminadas que aún no lo tienen. Conserva revisión, identidad, posición, turnos, recibos e ítems. La máscara de terreno pertenece al contenido versionado, no se duplica en cada guardado.
