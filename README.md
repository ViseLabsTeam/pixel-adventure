# Umbral — RPG cooperativo web

Demo para **2 a 6 jugadores**, en modo local u online. Una pantalla compartida muestra el tablero y cada celular muestra su ficha y envía acciones. En online, el anfitrión comparte la pantalla del tablero por videollamada. Revisado el **26 de diciembre de 2026**.

**Para probar en solitario**, abrí [Laboratorio de combate](http://127.0.0.1:8088/laboratorio) con la demo levantada o elegilo desde el inicio. Armá una pelea con 1 a 6 héroes y hasta 18 enemigos. Podés [comparar el daño golpe por golpe](docs/laboratorio.md) sin reloj o [simular hasta 1.000 combates por equipo](docs/laboratorio.md#simulá-combates-y-compará-equipos) sin crear una campaña. Para probar al **Nigromante** y sus espíritus aliados, elegí [Osario](docs/laboratorio.md#osario).

En el inicio también podés [aprender a jugar y practicar las ruletas](docs/entrenamiento.md). Durante la expedición, consultá [enemigos élite y técnicas de pareja](docs/elite-combos.md), [votaciones y equipo legendario](docs/eventos-botin.md) y [las opciones al terminar](docs/combate-dungeon.md#la-última-apuesta).

El [análisis de la mesa y el control](docs/analisis-ui-ux.md#estado-del-rediseño) distingue los cambios de interfaz ya implementados de las propuestas pendientes.

**Para jugar por oleadas**, elegí [El Abismo Eterno](docs/abismo-eterno.md) en el inicio antes de crear la mesa. El grupo intenta superar su récord entre descansos, jefes y maldiciones. La [hoja de ruta](docs/hoja-de-ruta.md) reúne las seis líneas de trabajo.

## Novedades de la versión 1.0

- **Empezá con Historia.** En campaña y laboratorio podés elegir rivales con un 25 % menos de vida y 2 puntos menos de daño directo. [Normal](docs/combate-dungeon.md#dificultad-según-el-grupo) sigue siendo la opción inicial. El Abismo conserva sus dificultades.
- **Guardá tus marcas.** El [Diario del viajero](docs/diario.md) reúne medallas y récords de cada clase, además de los últimos doce desenlaces. Abrilo en el inicio o al finalizar la partida en el celular. El diario se guarda en el navegador de ese control.
- **Probá dos encuentros nuevos.** El [Alquimista lunar y el Cuervo de la fortuna](docs/eventos-botin.md#alquimista-lunar-y-cuervo-de-la-fortuna) ofrecen mezclas, una pluma y una apuesta en los descansos de campaña. En las Forjas y el Abismo, dos [misiones](docs/misiones.md) premian los apoyos y esquives del grupo.
- **Ajustá la lectura.** En [Configuración](docs/accesibilidad.md), activá la fuente del sistema y el alto contraste. Podés distinguir las señales por su forma y recorrer las opciones con el teclado.

## Novedades de la versión 0.4

- **Revisá tu orden en el celular.** La [vista de combate](docs/combate-simultaneo.md) mantiene el destino o blanco junto a los botones. Al elegir una habilidad podés comprobar el coste, la probabilidad de impacto y por qué un blanco queda fuera de alcance. Una vez confirmado el ataque, solo vos ves tu orden mientras esperás.
- **Anticipá el vencimiento.** Los [avisos de combate](docs/avisos-combate.md) indican cuándo queda poco tiempo, qué hará el personaje si no confirmás y qué compañeros siguen pendientes o se desconectaron. También avisan de peligros y oportunidades de auxilio.
- **Compará los resultados.** En la mesa, tocá **Detalle** en el [resumen de la última ronda](docs/resumen-ronda.md) para consultar las cifras del grupo y de cada viajero. El reloj de planificación sigue corriendo.

## Novedades de la versión 0.3

- **Coordiná al grupo.** Durante Posición o Ataque, usá [Señal](docs/combate-simultaneo.md#señales-en-el-mapa) para marcar un enemigo, acordar dónde reunirse o advertir de un peligro. La marca aparece en la mesa y los controles durante un máximo de siete segundos.
- **Apoyá a un aliado.** En lugar de atacar, podés [protegerlo, interceptar un golpe o darle dos pasos más](docs/combate-simultaneo.md#apoyar-a-un-compañero) en la próxima ronda.
- **Combiná técnicas.** Probá [Fractura espectral y Flor de sangre](docs/elite-combos.md#técnicas-de-pareja) con Guerrero y Nigromante, o Arquera y Druida.
- **Cumplí una misión opcional.** Cada combate táctico nuevo de campaña o del Abismo ofrece [uno de cinco objetivos](docs/misiones.md). Si lo cumplen y ganan, cada viajero recibe una moneda extra hasta el límite de 50.
- **Compartí el botín.** En el descanso, antes de marcarse como listos, pueden [entregar objetos compatibles o monedas](docs/eventos-botin.md#compartir-entre-viajeros). Revisá el destinatario y la entrega en tu celular antes de confirmar.

## Novedades de la versión 0.2

- **Tutorial.** En [Cómo jugar](docs/entrenamiento.md#cómo-jugar) practicá una ronda simultánea junto al paladín. Elegí posición y ataque, frená las ruletas, usá una poción y decidí qué hacer en la sala del tesoro.
- **Reconexión.** Si se corta la red, la mesa y los controles [espacian los reintentos](docs/entrenamiento.md#vibración-y-desconexiones). Cuando vuelven a recibir el estado de la partida, recuperan la orden pendiente con su identificador original.
- **Ausencias.** Si alguien se desconecta entre combates, quien coordina puede marcarlo como listo para ese descanso. Consultá las reglas de [cofres y votos en campaña](docs/eventos-botin.md#gestionar-una-ausencia) y de [maldiciones en el Abismo](docs/abismo-eterno.md#gestionar-una-ausencia).
- **Balance de campaña.** En las [rondas simultáneas](docs/combate-simultaneo.md), el mago pega más fuerte y el especial de la druida también cura. La primera pelea del patio en Normal da más margen para aprender a esquivar. Los enemigos comunes ganan menos vida al aumentar el grupo. El balance sigue en prueba.

## Jugar en Windows

1. Abrí Docker Desktop y esperá a que esté en marcha con contenedores Linux.
2. En la carpeta principal del proyecto, hacé doble clic en [**Jugar Umbral.cmd**](Jugar%20Umbral.cmd). El [lanzador](scripts/jugar-local.ps1) inicia los servicios de Docker Compose si hace falta y abre la mesa en **http://127.0.0.1:8088** o en el puerto que esté publicado.
3. Dejá abierta la ventana del lanzador mientras juegan. Detecta en segundos los cambios de dirección de la PC y actualiza el QR de la sala de espera y el enlace de la mesa. Seguí los pasos de [partida local](#partida-local-una-mesa-y-varios-celulares).

El lanzador reutiliza los contenedores existentes. Si venís de una versión anterior o modificaste `WEB_PORT` en `.env`, aplicá una vez los [pasos de Docker](#probar-con-docker) antes de abrir el lanzador.

## Probar con Docker

Requisito: Docker Desktop en ejecución, con contenedores Linux y Docker Compose.

```sh
docker compose up -d --build
docker compose ps
```

Abrí **http://127.0.0.1:8088**. Compose crea PostgreSQL 18, aplica las migraciones al iniciar el servidor y sirve la web con Nginx. Las partidas se guardan en el volumen `campaign_data`. Para detener sin borrar las partidas: `docker compose stop`; para continuar: `docker compose up -d`.

Docker compila la web con los derivados del árbol de trabajo y sirve el contenido de `apps/web/dist` según el [catálogo de recursos web](docs/assets.md#recursos-web). Si cambiaste los GIF, el mapa fuente o el generador de sonidos, ejecutá `pnpm assets:prepare` antes de reconstruir la imagen. El comando local `pnpm build` ya regenera los derivados.

Los valores predeterminados son para desarrollo local. `.env.example` documenta puertos y variables. PostgreSQL solo publica su puerto en `127.0.0.1:5434`; la web publica `8088`. El servidor y los WebSockets quedan detrás del proxy. El modo online usa el mismo servidor; un enlace temporal HTTPS permite acceder desde otras redes mientras el túnel está activo. No hay alojamiento permanente.

### Música de inicio

En la pantalla donde elegís partida, usá **Activar música** o tocá el título para escuchar el [tema de inicio](assets/audio/README.md#música-de-inicio). **Silenciar música** guarda tu elección en este dispositivo. Cambiá el volumen en **Configuración**. La música se detiene al entrar a una mesa, un formulario, la guía o el entrenamiento de ruletas. Los sonidos de la mesa y los controles mantienen sus propios ajustes.

### Vista previa de animaciones

Probá [Florecer eterno de Elyra](http://127.0.0.1:8088/animaciones?personaje=druid&animacion=ultimate) y [Acorde de trueno del bardo](http://127.0.0.1:8088/animaciones?personaje=bard&animacion=ultimate) en el visor.

Para ver las ultis contra **Varios enemigos**, abrí la [fisura del guerrero](http://127.0.0.1:8088/animaciones?personaje=warrior&animacion=ultimate&alcance=1), el [rayo del mago](http://127.0.0.1:8088/animaciones?personaje=mage&animacion=ultimate&alcance=1) o la [flecha de la arquera](http://127.0.0.1:8088/animaciones?personaje=archer&animacion=ultimate&alcance=1). Son ejemplos con posiciones fijas. En partida, elegí la ulti y tocá el número de enemigos en **Tu acción** para ver los objetivos y la probabilidad de acierto antes de tirar.

Con la demo levantada, abrí [Animaciones](http://127.0.0.1:8088/animaciones) en otra pestaña. Elegí el goblin arquero para comparar **Original** y **En juego**. La partida usa nueve animaciones refinadas de reposo, caminata y disparo, con reflejo lateral para mirar a la izquierda. Se conservan las estadísticas y los tiempos.

Con el [goblin de las ruinas](http://127.0.0.1:8088/animaciones?personaje=goblin), compará el reposo y el ataque con los originales. La caminata lateral solo aparece en **En juego** y el tablero también la usa para subir y bajar. Elegí una de las cuatro casillas vecinas para revisar el golpe cuerpo a cuerpo.

El Centinela del umbral, la Serpiente del cofre, el Eco errante y el Rey de los Goblins también tienen [animaciones propias en el tablero](docs/assets.md#animaciones-de-enemigos-en-juego). En el visor, elegí una casilla para probar el ataque de cada uno. El Eco conserva la comparación con sus GIF originales. También podés [comparar la animación con un GIF local](docs/assets.md#comparar-animaciones) sin modificar la partida.

### Partida local: una mesa y varios celulares

1. En la notebook o TV, elegí el [nivel de dificultad](docs/combate-dungeon.md#nivel-de-dificultad) y tocá **Crear una partida**. La pantalla compartida no ocupa un jugador.
2. Guardá el **código privado de recuperación** del lobby. Compartí únicamente el QR, el enlace de invitación o el código público.
3. Conectá los celulares al mismo Wi-Fi que la PC. También podés conectar la PC por cable al mismo router. Escaneá el QR en cada celular y elegí nombre y personaje.
4. Si preferís ingresar a mano, abrí en el celular la **Dirección para celulares** que muestra la mesa, elegí **Unirse a una partida** e ingresá el código público.
5. El coordinador inicia con 2–6 viajeros, todos conectados. En **Personaje** tenés el movimiento, los dados, las pociones y tres botones de ataque con íconos de tu clase. Cada turno empieza con **Básico** seleccionado. Podés elegir **Especial** o **Ulti** antes de fijar el objetivo. La lista muestra enemigos vivos a seis casillas o menos.
6. En **Inventario** revisá tus monedas, tu bolsa y las piezas equipadas. En **Ficha** consultá los atributos, estados, pasiva, habilidades y talentos de tu héroe. El tablero solo aparece en la pantalla compartida.

#### Cómo se elige la dirección para celulares

Si abriste la mesa mediante una IP o un dominio válido, la invitación usa esa dirección y su puerto. Al abrirla en `localhost` o `127.0.0.1`, el lanzador busca la IPv4 privada del Wi-Fi con puerta de enlace. Si no encuentra una, prueba con Ethernet. Si cambian de red, conectá todos los celulares a la nueva red y compartí el enlace actualizado. Los enlaces anteriores siguen apuntando a la dirección vieja.

Si no se detecta una dirección, la web puede usar `SHARE_ORIGIN` de la compilación. Dejalo vacío si usás distintas redes. Para una dirección fija, configurá por ejemplo `SHARE_ORIGIN=http://192.168.1.10:8088` en `.env` con la IP y el puerto reales de la PC y ejecutá `docker compose up -d --build web`.

También podés editar **Dirección para celulares** en la sala de espera o en las opciones de la mesa. La dirección manual se conserva en esa pestaña para la partida. Tocá **Usar dirección automática** para que el QR vuelva a seguir los cambios de Wi-Fi.

#### Si el QR no abre el juego

- Probá la dirección de la PC en el navegador del celular. Si abre, entrá con el código público. En el celular, `localhost` y `127.0.0.1` apuntan al propio teléfono.
- Si no abre, revisá que todos estén en la misma red. Las redes de invitados pueden impedir que los dispositivos se vean entre sí.
- En una red de confianza, comprobá que el firewall permita las conexiones entrantes a Docker Desktop por el puerto TCP publicado, normalmente `8088`. Mantené el firewall activo.

### Partida online: mesa por videollamada

1. Levantá la demo con Docker y abrí un [Quick Tunnel de Cloudflare](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) hacia `http://127.0.0.1:8088`:

   ```sh
   cloudflared tunnel --url http://127.0.0.1:8088
   ```

   Si el DNS de Windows no resuelve `api.trycloudflare.com`, en esta demo se comprobó esta alternativa con Docker:

   ```sh
   docker run --rm -d --name umbral-demo-tunnel --dns 8.8.8.8 --network umbral-demo_default cloudflare/cloudflared:latest tunnel --no-autoupdate --url http://web:80
   docker logs umbral-demo-tunnel
   ```

   Ese contenedor queda activo al cerrar la consola. Para apagar el enlace, ejecutá `docker stop umbral-demo-tunnel`.

2. En la computadora del anfitrión, elegí el [nivel de dificultad](docs/combate-dungeon.md#nivel-de-dificultad) y tocá **Crear partida online**. En el lobby, ingresá la dirección `https://…trycloudflare.com` que mostró `cloudflared` si la invitación todavía no la usa. También podés poner `ONLINE_ORIGIN=https://…trycloudflare.com` en `.env` y reconstruir la web para sugerirla desde el inicio. La dirección online debe ser un origen HTTPS público, sin usuario, contraseña, ruta ni parámetros.
3. Compartí **solo el enlace de invitación para controles** o su código público con los jugadores. Cada uno lo abre en su dispositivo, elige nombre y personaje; el anfitrión comparte la ventana de la mesa por videollamada. El código privado de recuperación se conserva fuera de la invitación y de la videollamada.
4. Con 2–6 viajeros y todos los controles conectados, el anfitrión inicia desde la mesa. Los turnos, el guardado y la recuperación funcionan mediante el mismo servidor que en una partida local. Al detener `cloudflared`, el enlace deja de funcionar; la partida persiste en PostgreSQL y puede recuperarse con su código privado cuando vuelva a haber un enlace disponible. Al iniciar otro túnel, actualizá la dirección de invitación del lobby porque cambia el hostname.

El túnel es una vía temporal de prueba, no un alojamiento permanente. Una dirección con formato válido no demuestra que otro dispositivo pueda conectarse: comprobá el enlace desde otra red antes de invitar al grupo. La [guía de Cloudflare](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) indica que cualquier persona con la URL puede abrir el servicio mientras el túnel esté activo.

**Cómo elegir personaje.** Cada jugador elige una clase libre entre paladín, guerrero, mago, arquera, druida, bardo y [nigromante](docs/demo.md#nigromante). Podés elegir cualquiera desde el primer puesto. La selección reserva esa clase durante 30 segundos y se renueva con el formulario abierto. Los guardados que ya tenían clases repetidas conservan a todos sus personajes.

**Elyra, la druida**, cura con sus espinas e impide que un enemigo avance. **El bardo** recarga el recurso de sus aliados y aturde grupos con el laúd. Para probar sus [habilidades de apoyo](docs/demo.md#druida-y-bardo), elegí un enemigo y revisá **Pasiva** desde tu ficha.

Las estadísticas y los talentos de la demo son provisionales. Tenés **4 espacios de equipo** en la bolsa y **4 casillas de pociones** aparte. En la expedición podés equipar casco, pechera, arma, botas, guantes y piernas. El [códice de equipo](docs/eventos-botin.md#elegir-equipo) compara las piezas antes de que confirmes el cambio.

Después de la primera victoria en el patio, abrí tu cofre y esperá a que cierre el Consejo. Entrá en la [Cripta de los ecos](docs/eventos-botin.md#pasajes-y-reliquias) desde el celular para elegir tu primera reliquia. Desde el nivel 5 podés desbloquear una [especialización](docs/demo.md#especializaciones).

### Guardado y recuperación

Cada operación confirmada guarda snapshot, eventos y recibo juntos. Una recarga reutiliza la sesión del dispositivo y un reintento conserva el comando y recupera su resultado original. En una [expedición nueva](docs/combate-simultaneo.md) todo el grupo tiene hasta **20 segundos para posicionarse y 20 para elegir ataques**. Si todos confirman antes, avanzan sin esperar. La resolución sigue el orden del lobby. Los mapas abiertos y las expediciones previas conservan los turnos de 45 segundos útiles.

- **Mesa perdida:** Inicio → Continuar una aventura guardada → código privado. Conserva personajes, orden, vida, turno y objetos.
- **Celular perdido:** el coordinador abre «Recuperar un control perdido», elige el personaje y entrega el código privado de un uso. En el celular nuevo: Continuar → Recuperar mi personaje. Vence en 10 minutos y reemplaza el control anterior al canjearlo.
- **Guardado incierto:** la interfaz conserva la operación pendiente. «Reintentar» concilia esa misma operación; no vuelve a generar una tirada confirmada.

## Alcance de esta demo

Tanto en local como en online podés elegir **Campaña** o **El Abismo Eterno**. En el Abismo, la compañía conserva su vida entre peleas y recibe monedas tras cada victoria. Consultá [cómo comprar y votar entre oleadas](docs/abismo-eterno.md#entre-oleadas).

### Campaña por fases

En la [expedición por fases](docs/demo.md#expedición-por-fases), cada nivel tiene dos combates y un jefe. En las dos primeras fases derrotá a todos los enemigos. En la tercera, [derrotar al jefe](docs/combate-dungeon.md#cómo-ganar-la-sala) elimina al instante a su escolta. Al superar la fase, la pantalla compartida muestra **¡Victoria!**, marca el avance en el camino al jefe y abre la **Sala del tesoro**.

La mesa empieza con **Normal** seleccionado. Cada sala reúne **tres enemigos por viajero** más los refuerzos de la dificultad elegida. El jefe cuenta dentro de ese total. Abrí **Tácticas** en el celular para ver el [ajuste por tamaño del grupo](docs/combate-dungeon.md#dificultad-según-el-grupo). En **Hardcore** la primera baja termina la partida de todos.

Al entrar en cada fase se sortean los enemigos del nivel y sus posiciones según el rol. Antes de avanzar, mirá [cómo se organiza el enemigo](docs/combate-dungeon.md#cómo-leer-la-formación). Los tanques ocupan el frente y los pícaros buscan los costados. Si todo el grupo corre hacia el centro, los tiradores y los apoyos pueden actuar desde atrás. Una revancha vuelve a sortear la formación. Recargar la partida conserva la que te tocó.

La persona que coordina puede [pausar el combate](docs/combate-dungeon.md#pausa-de-la-mesa) desde la pantalla compartida, incluso durante una ruleta. La pausa se guarda si recargan la página.

En combate, buscá la cruz verde de un compañero caído. Acercate a su casilla o a una contigua, sin diagonales. Tocá [**Auxiliar**](docs/combate-dungeon.md#auxiliar-a-un-compañero) en el celular y elegí al compañero. Gastás la acción del turno y vuelve con el 30 % de su vida máxima, redondeado hacia arriba.

En tu celular elegí la poción y tocá **Abrir mi cofre**. Mirá la pantalla principal para ver a tu héroe levantar la pieza que se equipa automáticamente. Cada cofre suma dos monedas a tu saldo. Si aparece el **Herrero**, elegí grabar una runa en el arma o la pechera por una moneda. Los tres golpes del yunque lanzan chispas en la mesa y en los controles. Si aparece el **Cofre mimético**, cada jugador puede tocar **Arriesgarme** y ver en la mesa si gana un arma legendaria o recibe una mordida. Cada jefe entrega un arma legendaria de tu clase. Antes de tocar **Estoy listo** podés elegir talentos y participar del [encuentro entre fases](docs/demo.md#encuentros-entre-fases). El grupo avanza cuando todos confirman. Tras derrotar al [Rey de los Goblins](docs/combate-dungeon.md#la-guardia-del-rey) y recoger el botín empieza el Santuario. El tesoro de Selene conduce a las Forjas del Abismo. Después de abrir el tesoro de Varkhul y confirmar, verán el [balance de la expedición](docs/demo.md#balance-de-la-expedición).

Entre combates se recupera toda la vida, incluidos los caídos. En expediciones nuevas, un [pacto de sangre o maldición](docs/eventos-botin.md) puede dejarte con el 60 % de vida. La mordida del mimético te deja con el 45 %. Ambos riesgos juntos te dejan con el 27 %. El equipo inicial ya está puesto. Si tu mochila está llena y vas a reemplazar una pieza, liberá un espacio antes de abrir el cofre. En el tesoro no hay turnos ni cuenta atrás.

En combate, las casillas con una exclamación anticipan el peligro al final de la ronda. A mitad de vida cada jefe potencia sus ataques. Consultá los [patrones, afinidades y combinaciones](docs/combate-dungeon.md) antes de entrar.

### Campañas guardadas de mapa abierto

Los guardados anteriores conservan su recorrido. En el patio con pilares, el grupo debe activar los [cinco pilares numerados del mapa](assets/mapas/README.md#pilares-del-patio) en cualquier orden. Acercate a la casilla marcada o a una contigua en horizontal o vertical y usá la acción del turno para activar el pilar. La quinta activación invoca una sola vez al **Rey de los Goblins** cerca de quien la realizó. Sus 100 puntos de vida son provisionales.

Cuando cae el rey, cada personaje vivo puede usar **Cruzar al Santuario** en la salida o a un paso de ella. Pueden quedar enemigos en el patio. Al cruzar el último superviviente, el grupo llega al [Santuario de la Luna Sumergida](docs/demo.md#santuario-de-la-luna-sumergida). Para ganar, derrotá a **Selene, reina del eclipse**. Las campañas anteriores sin etapa guardada conservan su final en el patio tras eliminar a todos los enemigos y usar la salida.

### Tablero y controles

Al ganar o perder, la mesa y los celulares muestran el **resumen de la expedición**. Incluye la ronda final y, para cada jugador, vida restante, daño infligido y recibido, curaciones, bajas, críticos, esquives, equipo obtenido, contraataques, rescates y muros derribados. Tocá un nombre en [Medallas personales](docs/demo.md#balance-de-la-expedición) para ver sus hazañas. El daño cuenta solo los puntos de vida perdidos. Los esquives también suman para elegir a la [figura de la expedición](docs/combate-dungeon.md#figura-de-la-expedición). En partidas iniciadas antes de incorporar los contadores, los acumulados pueden figurar como no disponibles.

El patio abierto incluye un revividor de prueba. Un personaje vivo puede activarlo una vez para devolver a los caídos con 1 punto de vida al sur del altar.

Inicio, configuración local de sonido/volumen/animación/grilla, lobby con QR, controles móviles, tablero explorable con cámara, barras de vida. El patio abierto tiene 41 enemigos de prueba incluidos 11 goblins arqueros, 11 cofres y zonas de fuente/salida. Las ubicaciones actuales proceden de `mapa_con_arqueros.json`. El mapa ocupa toda la ventana de la mesa; una franja superior muestra personajes, vida, recurso, turno, temporizador y movimiento. La crónica translúcida de abajo a la izquierda conserva las dos acciones recientes; invitación, recuperación y ajustes están en el menú de la mesa. Las barras de recurso siguen divididas en tercios. La [cámara de la mesa](docs/demo.md#cámara-de-la-mesa) sigue al grupo y encuadra los ataques en modo **Dinámico**. En **Configuración → Modo de cámara** también podés elegir **Estratégico** o **Cinematográfico**. El tablero reproduce spritesheets derivados de los GIF para movimiento y ataques. La tirada D6/D20 aparece sobre Personaje y en la mesa con el nombre de quien la hizo; revela el resultado y después se cierra. La ficha y el inventario móviles aprovechan el espacio disponible con un retrato ampliado. El Anfitrión guía la expedición sin revelar la trama final.

Para explorar el tablero, arrastrá el mapa y ajustá el zoom con la rueda sobre el punto que te interesa, una pinza táctil o los botones **−** y **+**. La vista manual se mantiene entre turnos. Tocá **Volver al personaje activo** para recuperar el seguimiento. **Mapa completo** muestra todo el escenario y, al pulsarlo otra vez, vuelve a seguir al grupo. Estos controles no gastan acciones ni pausan el turno.

En **Posición**, elegí un destino a un máximo de cuatro pasos. Cuidado con las trampas ocultas. En **Ataque**, elegí habilidad y blanco, tocá **Confirmar ataque** y, cuando se ejecute tu orden, frená la aguja en el verde con **Detener**. El D20 rubí y el D6 ámbar determinan el daño si acertás. Cuando te ataque un enemigo, frená en **verde** para esquivar o en el **azul del centro** para esquivar y contraatacar. El azul aparece solo cuando podés responder. Tenés 5,5 segundos por intento. La mesa muestra una miniatura de la ruleta. En los mapas abiertos se conservan las tiradas por separado y el crítico de sigilo.

En la mesa, quien recibe daño se tiñe de rojo, desprende partículas y retrocede dentro de su casilla. El impacto tiene un sonido propio. Cuando tu héroe asesta un crítico, el golpe y el retroceso se ven en cámara lenta sin alargar el ataque. Si rematás a un enemigo con un golpe directo o un contraataque, un corte parte un sello en su casilla y saltan brasas. **Reducir movimiento** omite estos efectos visuales. La [música de combate](docs/combate-dungeon.md#música-durante-la-pelea) sigue la salud del grupo. Después de la pelea, buscá los [comentarios del Anfitrión](docs/eventos-botin.md#la-voz-del-anfitrión) al cerrar el Consejo y el [recuento animado](docs/demo.md#balance-de-la-expedición) al ganar la expedición.

Cada clase tiene su propio conjunto y solo puede recibir equipo compatible. Al empezar recibís botas, pechera y un arma común de tu clase (escudo, espada, bastón o arco). En mapa abierto, desde el nivel 2, abrí **Inventario** en tu turno para [reclamar una pieza por nivel](docs/demo.md#recompensas-de-equipo). La entrega conserva tu acción. Si la bolsa está llena, la recompensa queda pendiente. Equipá dos piezas del conjunto para activar la primera bonificación y cuatro para sumar la segunda. Las piezas comunes quedan fuera del conjunto.

Tocá una pieza de la bolsa para equipar o descartar, o una poción de Personaje para usar o descartar. Después pulsá **Confirmar**. Tocá una pieza equipada para desequiparla si tenés espacio en la bolsa. Si equipás otra pieza en su lugar, la anterior vuelve al mismo espacio de bolsa de la nueva. En las expediciones nuevas, antes de confirmar tu posición podés gestionar el equipo y consumir una poción por ronda sin gastar el ataque. En un turno individual esas acciones gastan la acción del turno. **Cancelar** o Escape conservan el estado. Descartar elimina el objeto definitivamente y muestra ese aviso antes de confirmar.

Al equipar aparecen partículas y un brillo claro que se desvanece en un segundo. Consumir una poción produce el mismo efecto en verde. Equipar, desequipar y curarse tienen sonidos distintos en la mesa. Beber de la fuente comparte el sonido de curación, sin brillo verde. Desequipar tampoco produce brillo.

En **Configuración**, los sonidos de la mesa están activados por defecto. Activá **Sonidos de los controles** si también querés escuchar los golpes del herrero en tu celular. Cada dispositivo guarda su volumen. Si el navegador bloquea el audio, el anfitrión puede usar **Activar sonido** en la mesa. **Reducir movimiento** mantiene el audio.

En mapas abiertos con percepción, los enemigos vigilan un cono frontal. La mesa marca la detección con «!» y la búsqueda con «?». Cuando nadie está alertado ni buscando, todo el grupo entra en [exploración con sigilo](docs/demo.md#percepción-alarmas-y-sigilo). Cada turno conserva una acción y concede seis pasos sin D6. Las campañas anteriores conservan la exploración por proximidad a siete casillas Manhattan.

En mapa abierto, abrir un cofre cercano gasta la acción. Hay un tercio de probabilidad de obtener un arma de tu clase, otro de recibir una poción y otro de encontrar una serpiente. Si sale un arma, puede ser rara, épica o legendaria. Si falta espacio, el objeto queda en el cofre hasta que un personaje compatible lo recoja. Al eliminar a todos los enemigos, los cofres sin abrir entregan automáticamente botín bueno. Al pasar al Santuario se pierde el botín que quedó en los cofres. Ver [políticas y valores](docs/demo.md).

En mapa abierto, el grupo comparte la experiencia de cada enemigo derrotado y cada pilar activado. Desde el nivel 2, abrí **Personaje → Nivel** en tu turno para aprender [talentos de tu clase](docs/demo.md#nivel-y-talentos). Cada elección dura toda la campaña y conserva la acción del turno. La demo llega hasta el nivel 6.

La ficha móvil muestra ocho atributos con símbolos en dos columnas. Son precisión, esquive, agilidad, defensa física, resistencia mágica, alcance y daños físico y mágico. La barra de vida muestra los puntos actuales y máximos. Cada clase crece a un ritmo distinto. El límite de 10 corresponde a los atributos base y el equipo puede aumentarlos por encima de 10. La caminata lateral del guerrero reproduce 32 cuadros de perfil en dos segundos por casilla.

Quedan pendientes el balance definitivo de estadísticas, habilidades, progresión, percepción, alarmas y sigilo, las orientaciones definitivas de animaciones, las transferencias fuera del descanso y las reglas definitivas de resurrección.

## Nivel 2 · Santuario de la Luna Sumergida

Para empezar en la primera fase del segundo nivel, abrí [Inicio directo](http://localhost:8088/#/santuario) (`/#/santuario`) y creá una partida local u online. El grupo empieza con el equipo inicial. Al llegar desde el patio cada personaje conserva su progreso y equipo.

El [Santuario de mapa abierto](assets/mapas/README.md#santuario-de-la-luna-sumergida) de las campañas anteriores tiene 16 enemigos y [13 objetos y lugares opcionales](docs/demo.md#objetos-del-santuario). Hay cinco cofres, cuatro lotos, dos obeliscos, una fuente y un altar para revivir a los caídos. Las partidas que ya estaban en el Santuario antes de incorporar estos objetos conservan su mapa sin interacciones.

Para recorrer el mapa en solitario, elegí **Explorar el nivel 2** desde el inicio. Abrí **Objetos**, elegí una ubicación y usá **Acercarme** para practicar la ruta sin modificar campañas. En esa vista, **Jugar nivel 2** abre la pantalla de inicio directo. Durante una partida, consultá los efectos desde **Personaje → Estados** en el celular.

Con Docker en marcha, abrí [la vista previa del Santuario](http://localhost:8088/mapas/santuario). Para desarrollo con Vite, ejecutá `pnpm --filter @umbral/web dev` desde la raíz y abrí [el Santuario en desarrollo](http://localhost:5173/mapas/santuario). El recorrido en solitario solo requiere la web. Para jugar en grupo también hacen falta el servidor y la base de datos. Tocá una casilla o usá las flechas o WASD para mover al paladín. Probá **Fuente lunar** y **Salida norte** para caminar hasta esos puntos. Consultá [los controles y la regeneración del mapa](assets/mapas/README.md#recorrer-la-vista-previa).

## Desarrollo

### Despliegue preparado

El [despliegue con web estática en Vercel y servidor Colyseus persistente](docs/despliegue-servidor-persistente.md) conserva el contrato público `/api/*`, `/realtime/*` y `/health/*` mediante un gateway HTTPS delante de ambos. `vercel.json` compila solo `web`; el servicio `server` ejecuta un único proceso Node.js con PostgreSQL externo. La configuración está preparada, pero aún no se probó en un dominio público.

Node.js **22.12 o superior** (verificado localmente con 22.14; Docker usa 24), pnpm **10.34.7**. Un solo gestor y `pnpm-lock.yaml`.

```sh
npx --yes pnpm@10.34.7 install --frozen-lockfile
docker compose up -d db
npx --yes pnpm@10.34.7 db:migrate
npx --yes pnpm@10.34.7 assets:prepare
npx --yes pnpm@10.34.7 dev
```

En PowerShell podés usar `npx.cmd`. Si ya levantaste toda la demo Docker, detené primero web y servidor con `docker compose stop web server`; dejá db activo. La demo admite un único backend por base.

Desarrollo: web **http://localhost:5173**, servidor interno **2567** y PostgreSQL **5434**. Vite redirige API y WebSockets al servidor. El backend toma `DATABASE_URL` del entorno; con los valores locales de Compose funciona sin configurarla. Si cambiás contraseña/puerto, exportá también la URL correspondiente. Docker Compose lee `.env`; el comando de desarrollo no lo carga automáticamente.

El editor local de colisiones está en **http://localhost:5173/map-editor.html** durante desarrollo. Carga el PNG y el trazado de muros/troncos, permite corregir las siluetas de árboles y exporta un JSON para revisar e incorporar. Las partidas nuevas usan ese trazado; las guardadas conservan sus bloqueos.

Para abrirlo, ubicar apariciones, agregar o mover enemigos del catálogo, colocar cofres y plantas recolectables, y aplicar el JSON al juego, seguí el [tutorial del editor](docs/tutorial-editor-mapas.md).

| Script                  | Resultado                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `pnpm check`            | Tipos, `pnpm test`, validación de contenido y formato.                                         |
| `pnpm test`             | Pruebas unitarias de los paquetes, la web y el servidor sin PostgreSQL ni navegador.           |
| `pnpm build`            | Recursos derivados, tipos, bundle web y servidor.                                             |
| `pnpm test:integration` | Pruebas PostgreSQL sobre una base cuyo nombre termine en `_test`.                             |
| `pnpm test:e2e`         | Navegador contra la demo levantada; crea campañas de prueba.                                  |
| `pnpm assets:prepare`   | Regenera retratos, escenario, animaciones, tiempos de dados, banco de sonido y manifiesto. Conserva los originales. |
| `pnpm format`           | Formatea código y pruebas.                                                                    |
| `pnpm docs:check`       | Comprueba enlaces locales de Markdown.                                                        |

Para preparar integración, ejecutar una vez:

```sh
docker compose exec -T db psql -U umbral -d postgres -c "CREATE DATABASE umbral_test;"
npx --yes pnpm@10.34.7 test:integration
```

Puede cambiarse la conexión mediante `TEST_DATABASE_URL`. Las pruebas eliminan solo las campañas que crearon. E2E usa Microsoft Edge instalado; `PLAYWRIGHT_CHANNEL` permite elegir otro canal disponible y `DEMO_URL` cambiar el destino. El caso de recuperación se habilita con `RUN_RECOVERY_TESTS=1`: **reinicia el servidor y detiene brevemente PostgreSQL de esta demo local**. No ejecutarlo durante una partida de otras personas. No elimina volúmenes.

## Organización y documentación

- `apps/web`: React y tablero Phaser, cargado solo por la pantalla compartida.
- `apps/server`: HTTP/Colyseus, autorización, casos de uso y PostgreSQL.
- `packages/core`: reglas independientes y aleatoriedad inyectada.
- `packages/protocol`: contratos y validación de comandos.
- `packages/content`: catálogo público y preset exclusivo del servidor.
- `assets/{paladin,guerrero,mago,arquera,druida,bardo,nigromante,enemigos,mapas,maestro,dados,fuentes,audio}`: recursos por categoría; derivados dentro de `generated` cuando corresponde.
- `infra`, `scripts`, `tests/e2e`: contenedores, herramientas y pruebas.

| Documento                                                                                                               | Contenido                                                 |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| [Reglas](rpg-cooperativo-reglas-v01.md)                                                                                 | Decisiones confirmadas y pendientes, contenido v0.4.      |
| [Especificación técnica](rpg-cooperativo-especificacion-tecnica.md)                                                     | Diseño completo y referencia al subconjunto implementado. |
| [Brief](rpg-cooperativo-brief-mvp.md)                                                                                   | Alcance y criterios A01–A15.                              |
| [Arquitectura](docs/arquitectura.md)                                                                                    | Estructura y dependencias.                                |
| [Buenas prácticas](docs/buenas-practicas-desarrollo.md)                                                                 | Convenciones y verificación.                              |
| [Documentación](docs/documentacion.md)                                                                                  | Fuentes de verdad y mantenimiento.                        |
| [Flujo de trabajo con subagentes](docs/flujo-trabajo-agentes.md)                                                       | Delegación, revisión y reconstrucción de la demo.         |
| [Demo](docs/demo.md)                                                                                                    | Contratos implementados, fixtures y límites.              |
| [Estado del MVP](docs/estado-mvp.md)                                                                                    | Evidencia, resultados y casos no comprobados.             |
| [El Abismo Eterno](docs/abismo-eterno.md)                                                                               | Oleadas, campamento, maldiciones y récords.                |
| [Assets](docs/assets.md)                                                                                                | Inventario, recursos integrados y faltantes.              |
| [ADR inicial](docs/decisiones/0001-base-arquitectonica.md) / [ADR de la demo](docs/decisiones/0002-demo-persistente.md) | Decisiones y consecuencias.                               |
| [AGENTS](AGENTS.md)                                                                                                     | Instrucciones del repositorio.                            |
