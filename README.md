# Umbral — RPG cooperativo web

Demo para **2 a 6 jugadores**, en modo local u online. Una pantalla compartida muestra el tablero; cada celular muestra su ficha y envía acciones. En online, el anfitrión comparte la pantalla del tablero por videollamada. Revisado el **18 de diciembre de 2026**.

## Probar con Docker

Requisito: Docker Desktop en ejecución, con contenedores Linux y Docker Compose.

```sh
docker compose up -d --build
docker compose ps
```

Abrí **http://127.0.0.1:8088**. Compose crea PostgreSQL 18, aplica las migraciones al iniciar el servidor y sirve la web con Nginx. Las partidas se guardan en el volumen `campaign_data`. Para detener sin borrar las partidas: `docker compose stop`; para continuar: `docker compose up -d`.

La imagen Docker usa los recursos derivados incluidos en el árbol de trabajo. Cuando cambien los GIF, el mapa fuente o los sonidos generados, ejecutar `pnpm assets:prepare` antes de `docker compose up -d --build`; el build local `pnpm build` también los regenera.

Los valores predeterminados son para desarrollo local. `.env.example` documenta puertos y variables. PostgreSQL solo publica su puerto en `127.0.0.1:5434`; la web publica `8088`. El servidor y los WebSockets quedan detrás del proxy. El modo online usa el mismo servidor; un enlace temporal HTTPS permite acceder desde otras redes mientras el túnel está activo. No hay alojamiento permanente.

### Vista previa de animaciones

Probá [Florecer eterno de Elyra](http://127.0.0.1:8088/animaciones?personaje=druid&animacion=ultimate) y [Acorde de trueno del bardo](http://127.0.0.1:8088/animaciones?personaje=bard&animacion=ultimate) en el visor.

Para ver las ultis contra **Varios enemigos**, abrí la [fisura del guerrero](http://127.0.0.1:8088/animaciones?personaje=warrior&animacion=ultimate&alcance=1), el [rayo del mago](http://127.0.0.1:8088/animaciones?personaje=mage&animacion=ultimate&alcance=1) o la [flecha de la arquera](http://127.0.0.1:8088/animaciones?personaje=archer&animacion=ultimate&alcance=1). Son ejemplos con posiciones fijas. En partida, elegí la ulti y tocá el número de enemigos en **Tu acción** para ver los objetivos y la probabilidad de acierto antes de tirar.

Con la demo levantada, abrí [Animaciones](http://127.0.0.1:8088/animaciones) en otra pestaña. Elegí el goblin arquero para comparar **Original** y **En juego**. La partida usa nueve animaciones refinadas de reposo, caminata y disparo, con reflejo lateral para mirar a la izquierda. Se conservan las estadísticas y los tiempos.

Con el [goblin de las ruinas](http://127.0.0.1:8088/animaciones?personaje=goblin), compará el reposo y el ataque con los originales. La caminata lateral solo aparece en **En juego** y el tablero también la usa para subir y bajar. Elegí una de las cuatro casillas vecinas para revisar el golpe cuerpo a cuerpo.

El Centinela del umbral, la Serpiente del cofre, el Eco errante y el Rey de los Goblins también tienen [animaciones propias en el tablero](docs/assets.md#animaciones-de-enemigos-en-juego). En el visor, elegí una casilla para probar el ataque de cada uno. El Eco conserva la comparación con sus GIF originales. También podés [comparar la animación con un GIF local](docs/assets.md#comparar-animaciones) sin modificar la partida.

### Partida local: una mesa y varios celulares

1. En la notebook/TV, elegí **Crear una partida**. La pantalla compartida no ocupa un jugador.
2. Conservá el **código privado de recuperación** del lobby; es distinto del código público de invitación.
3. En cada celular, abrí la IP local de esa computadora con el puerto 8088, por ejemplo `http://192.168.1.10:8088`. Ambos dispositivos deben estar en la misma red y el firewall debe permitir ese puerto.
4. Elegí **Unirse a una partida**, ingresá el código público, nombre y personaje. El lobby muestra la **Dirección para celulares** y permite editarla; el QR requiere una dirección distinta de localhost. Para configurarla al construir Docker, agregá `SHARE_ORIGIN=http://IP-DE-LA-COMPUTADORA:8088` a `.env` y ejecutá `docker compose up -d --build web`. Si cambia la IP de la computadora, actualizá esa dirección.
5. El coordinador inicia con 2–6 viajeros, todos conectados. En **Personaje** tenés el movimiento, los dados, las pociones y tres botones de ataque con íconos de tu clase. Cada turno empieza con **Básico** seleccionado. Podés elegir **Especial** o **Ulti** antes de fijar el objetivo. La lista muestra enemigos vivos a seis casillas o menos.
6. En **Inventario** revisá tus monedas, tu bolsa y las piezas equipadas. En **Ficha** consultá los atributos, estados, pasiva, habilidades y talentos de tu héroe. El tablero solo aparece en la pantalla compartida.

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

2. En la computadora del anfitrión, elegí **Crear partida online**. En el lobby, ingresá la dirección `https://…trycloudflare.com` que mostró `cloudflared` si la invitación todavía no la usa. También podés poner `ONLINE_ORIGIN=https://…trycloudflare.com` en `.env` y reconstruir la web para sugerirla desde el inicio. La dirección online debe ser un origen HTTPS público, sin usuario, contraseña, ruta ni parámetros.
3. Compartí **solo el enlace de invitación para controles** o su código público con los jugadores. Cada uno lo abre en su dispositivo, elige nombre y personaje; el anfitrión comparte la ventana de la mesa por videollamada. El código privado de recuperación se conserva fuera de la invitación y de la videollamada.
4. Con 2–6 viajeros y todos los controles conectados, el anfitrión inicia desde la mesa. Los turnos, el guardado y la recuperación funcionan mediante el mismo servidor que en una partida local. Al detener `cloudflared`, el enlace deja de funcionar; la partida persiste en PostgreSQL y puede recuperarse con su código privado cuando vuelva a haber un enlace disponible. Al iniciar otro túnel, actualizá la dirección de invitación del lobby porque cambia el hostname.

El túnel es una vía temporal de prueba, no un alojamiento permanente. Una dirección con formato válido no demuestra que otro dispositivo pueda conectarse: comprobá el enlace desde otra red antes de invitar al grupo. La [guía de Cloudflare](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) indica que cualquier persona con la URL puede abrir el servicio mientras el túnel esté activo.

**Cómo elegir personaje.** Cada jugador elige una clase libre entre paladín, guerrero, mago, arquera, druida y bardo. Podés elegir cualquiera desde el primer puesto. La selección reserva esa clase durante 30 segundos y se renueva con el formulario abierto. Los guardados que ya tenían clases repetidas conservan a todos sus personajes.

**Elyra, la druida**, cura con sus espinas e impide que un enemigo avance. **El bardo** recarga el recurso de sus aliados y aturde grupos con el laúd. Para probar sus [habilidades de apoyo](docs/demo.md#druida-y-bardo), elegí un enemigo y revisá **Pasiva** desde tu ficha.

Las estadísticas y los talentos de la demo son provisionales. La bolsa tiene **4 espacios de equipo**, más **4 casillas de pociones** en una fila y las ranuras **casco, pechera, arma y botas**. Las pociones no ocupan la bolsa.

### Guardado y recuperación

Cada operación confirmada guarda snapshot, eventos y recibo juntos. Una recarga reutiliza la sesión del dispositivo; un reintento conserva el comando y recupera su resultado original. Cada turno nuevo dura **45 segundos útiles**. Las animaciones pausan la cuenta. Desconectarte o volver a entrar no te da tiempo adicional. El turno en curso conserva el plazo guardado, incluso en campañas anteriores. Al vencer, pasa al siguiente turno. La cuenta atrás aparece solo en la mesa.

- **Mesa perdida:** Inicio → Continuar una aventura guardada → código privado. Conserva personajes, orden, vida, turno y objetos.
- **Celular perdido:** el coordinador abre «Recuperar un control perdido», elige el personaje y entrega el código privado de un uso. En el celular nuevo: Continuar → Recuperar mi personaje. Vence en 10 minutos y reemplaza el control anterior al canjearlo.
- **Guardado incierto:** la interfaz conserva la operación pendiente. «Reintentar» concilia esa misma operación; no vuelve a generar una tirada confirmada.

## Alcance de esta demo

Las partidas locales y online creadas desde la web empiezan en una [expedición por fases](docs/demo.md#expedición-por-fases). Cada nivel tiene dos combates y un jefe. Cuando cae el último enemigo de la fase, la pantalla compartida muestra **¡Victoria!**, marca el avance en el camino al jefe y abre la **Sala del tesoro**.

En tu celular elegí la poción y tocá **Abrir mi cofre**. Mirá la pantalla principal para ver a tu héroe levantar la pieza que se equipa automáticamente. Cada cofre suma dos monedas a tu saldo. Si aparece el **Herrero**, elegí grabar una runa en el arma o la pechera por una moneda. Los tres golpes del yunque lanzan chispas en la mesa y en los controles. Si aparece el **Cofre mimético**, cada jugador puede tocar **Arriesgarme** y ver en la mesa si gana un arma legendaria o recibe una mordida. Cada jefe entrega un arma legendaria de tu clase. Antes de tocar **Estoy listo** podés elegir talentos y participar del [encuentro entre fases](docs/demo.md#encuentros-entre-fases). El grupo avanza cuando todos confirman. Tras derrotar al [Rey de los Goblins y su escolta](docs/combate-dungeon.md#la-guardia-del-rey) y recoger el botín empieza el Santuario. El tesoro de Selene conduce a las Forjas del Abismo. Después de abrir el tesoro de Varkhul y confirmar, verán el [balance de la expedición](docs/demo.md#balance-de-la-expedición).

Entre combates se recupera toda la vida, incluidos los caídos. El pacto del altar y la mordida del cofre mimético reducen la vida inicial al 75 % durante la siguiente entrada. El equipo inicial ya está puesto. Si tu mochila está llena y vas a reemplazar una pieza, liberá un espacio antes de abrir el cofre. Durante el combate se tira D6 para mover. En el tesoro no hay turnos ni cuenta atrás.

En combate, las casillas con una exclamación anticipan el peligro al final de la ronda. A mitad de vida cada jefe potencia sus ataques. Consultá los [patrones, afinidades y combinaciones](docs/combate-dungeon.md) antes de entrar.

### Campañas guardadas de mapa abierto

Los guardados anteriores conservan su recorrido. En el patio con pilares, el grupo debe activar los [cinco pilares numerados del mapa](assets/mapas/README.md#pilares-del-patio) en cualquier orden. Acercate a la casilla marcada o a una contigua en horizontal o vertical y usá la acción del turno para activar el pilar. La quinta activación invoca una sola vez al **Rey de los Goblins** cerca de quien la realizó. Sus 100 puntos de vida son provisionales.

Cuando cae el rey, cada personaje vivo puede usar **Cruzar al Santuario** en la salida o a un paso de ella. Pueden quedar enemigos en el patio. Al cruzar el último superviviente, el grupo llega al [Santuario de la Luna Sumergida](docs/demo.md#santuario-de-la-luna-sumergida). Para ganar, derrotá a **Selene, reina del eclipse**. Las campañas anteriores sin etapa guardada conservan su final en el patio tras eliminar a todos los enemigos y usar la salida.

### Tablero y controles

Al ganar o al caer todo el grupo, la mesa y los celulares muestran el **resumen de la expedición**. Incluye la ronda final y, para cada jugador, la vida restante, el daño infligido, el daño recibido y los enemigos abatidos. El daño cuenta solo los puntos de vida perdidos. En partidas iniciadas antes de incorporar estos contadores, los acumulados figuran como no disponibles.

El patio abierto incluye un revividor de prueba. Un personaje vivo puede activarlo una vez para devolver a los caídos con 1 punto de vida al sur del altar.

Inicio, configuración local de sonido/volumen/animación/grilla, lobby con QR, controles móviles, tablero explorable con cámara, barras de vida. El patio abierto tiene 41 enemigos de prueba incluidos 11 goblins arqueros, 11 cofres y zonas de fuente/salida. Las ubicaciones actuales proceden de `mapa_con_arqueros.json`. El mapa ocupa toda la ventana de la mesa; una franja superior muestra personajes, vida, recurso, turno, temporizador y movimiento. La crónica translúcida de abajo a la izquierda conserva las dos acciones recientes; invitación, recuperación y ajustes están en el menú de la mesa. Las barras de recurso siguen divididas en tercios. La [cámara de la mesa](docs/demo.md#cámara-de-la-mesa) sigue al grupo y encuadra los ataques en modo **Dinámico**. En **Configuración → Modo de cámara** también podés elegir **Estratégico** o **Cinematográfico**. El tablero reproduce spritesheets derivados de los GIF para movimiento y ataques. La tirada D6/D20 aparece sobre Personaje y en la mesa con el nombre de quien la hizo; revela el resultado y después se cierra. La ficha y el inventario móviles aprovechan el espacio disponible con un retrato ampliado. El Anfitrión guía la expedición sin revelar la trama final.

Para explorar el tablero, arrastrá el mapa y ajustá el zoom con la rueda sobre el punto que te interesa, una pinza táctil o los botones **−** y **+**. La vista manual se mantiene entre turnos. Tocá **Volver al personaje activo** para recuperar el seguimiento. **Mapa completo** muestra todo el escenario y, al pulsarlo otra vez, vuelve a seguir al grupo. Estos controles no gastan acciones ni pausan el turno.

Cada paso cardinal dura 2 segundos. El D6 de movimiento está centrado sobre las flechas. El [dado](docs/demo.md#dados-de-la-mesa-y-el-control) gira y muestra el número real sobre su cara. El movimiento usa turquesa, el ataque rubí y el daño ámbar. **Reducir movimiento** omite el giro. Para atacar, elegí objetivo y habilidad (básico si no seleccionás otra), tocá el dado D20 y esperá su resultado. Si impacta en combate, se habilita el dado D6 a su lado para calcular el daño final. Al abrir desde sigilo, un acierto aplica ×1,50 sin tirar D6. Si se acaba el turno con un D20 acertado y el D6 pendiente, el servidor tira ese D6 automáticamente una sola vez antes de avanzar. Después se reproduce el ataque, aparece el daño y cambia la barra de vida. Si falla, se muestra el fallo tras el D20 y no se tira D6. Los ataques enemigos conservan su presentación actual. Un fallo no reduce vida.

Cuando un jugador o enemigo recibe daño positivo, su figura se vuelve roja durante un segundo, retrocede levemente en sentido opuesto al atacante y desprende partículas rojas, sin cambiar de casilla. Los fallos y los golpes de daño cero no activan estos efectos visuales; la opción de movimiento reducido los omite. La mesa reproduce un sonido de impacto distinto de los de inventario y curación.

Cada clase tiene su propio conjunto y solo puede recibir equipo compatible. Al empezar recibís botas, pechera y un arma común de tu clase (escudo, espada, bastón o arco). En mapa abierto, desde el nivel 2, abrí **Inventario** en tu turno para [reclamar una pieza por nivel](docs/demo.md#recompensas-de-equipo). La entrega conserva tu acción. Si la bolsa está llena, la recompensa queda pendiente. Equipá dos piezas del conjunto para activar la primera bonificación y cuatro para sumar la segunda. Las piezas comunes quedan fuera del conjunto.

Tocá una pieza de la bolsa para equipar o descartar, o una poción de Personaje para usar o descartar. Después pulsá **Confirmar**. Tocá una pieza equipada para desequiparla si tenés espacio en la bolsa. Si equipás otra pieza en su lugar, la anterior vuelve al mismo espacio de bolsa de la nueva. Equipar, desequipar, consumir y descartar gastan la acción del turno. **Cancelar** o Escape conservan el estado. Descartar elimina el objeto definitivamente y muestra ese aviso antes de confirmar.

Al equipar aparecen partículas y un brillo claro que se desvanece en un segundo. Consumir una poción produce el mismo efecto en verde. Equipar, desequipar y curarse tienen sonidos distintos en la mesa. Beber de la fuente comparte el sonido de curación, sin brillo verde. Desequipar tampoco produce brillo.

En **Configuración**, los sonidos de la mesa están activados por defecto. Activá **Sonidos de los controles** si también querés escuchar los golpes del herrero en tu celular. Cada dispositivo guarda su volumen. Si el navegador bloquea el audio, el anfitrión puede usar **Activar sonido** en la mesa. **Reducir movimiento** mantiene el audio.

En mapas abiertos con percepción, los enemigos vigilan un cono frontal. La mesa marca la detección con «!» y la búsqueda con «?». Cuando nadie está alertado ni buscando, todo el grupo entra en [exploración con sigilo](docs/demo.md#percepción-alarmas-y-sigilo). Cada turno conserva una acción y concede seis pasos sin D6. Las campañas anteriores conservan la exploración por proximidad a siete casillas Manhattan.

En mapa abierto, abrir un cofre cercano gasta la acción. Hay un tercio de probabilidad de obtener un arma de tu clase, otro de recibir una poción y otro de encontrar una serpiente. Si sale un arma, puede ser rara, épica o legendaria. Si falta espacio, el objeto queda en el cofre hasta que un personaje compatible lo recoja. Al eliminar a todos los enemigos, los cofres sin abrir entregan automáticamente botín bueno. Al pasar al Santuario se pierde el botín que quedó en los cofres. Ver [políticas y valores](docs/demo.md).

En mapa abierto, el grupo comparte la experiencia de cada enemigo derrotado y cada pilar activado. Desde el nivel 2, abrí **Personaje → Nivel** en tu turno para aprender [talentos de tu clase](docs/demo.md#nivel-y-talentos). Cada elección dura toda la campaña y conserva la acción del turno. La demo llega hasta el nivel 6.

La ficha móvil muestra ocho atributos con símbolos en dos columnas. Son precisión, esquive, agilidad, defensa física, resistencia mágica, alcance y daños físico y mágico. La barra de vida muestra los puntos actuales y máximos. Cada clase crece a un ritmo distinto. El límite de 10 corresponde a los atributos base y el equipo puede aumentarlos por encima de 10. La caminata lateral del guerrero reproduce 32 cuadros de perfil en dos segundos por casilla.

Quedan pendientes el balance definitivo de estadísticas, habilidades, progresión, percepción, alarmas y sigilo, las orientaciones definitivas de animaciones, las transferencias, las reglas definitivas de resurrección y la revelación final.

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
| `pnpm check`            | Tipos, pruebas unitarias, contenido y formato.                                                |
| `pnpm build`            | Recursos derivados, tipos, bundle web y servidor.                                             |
| `pnpm test:integration` | Pruebas PostgreSQL sobre una base cuyo nombre termine en `_test`.                             |
| `pnpm test:e2e`         | Navegador contra la demo levantada; crea campañas de prueba.                                  |
| `pnpm assets:prepare`   | Regenera retratos, escenario, animaciones, vistas de dados, banco de sonido y manifiesto; conserva originales. |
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
- `assets/{paladin,guerrero,mago,arquera,druida,bardo,enemigos,mapas,maestro,dados,fuentes,audio}`: recursos por categoría; derivados dentro de `generated` cuando corresponde.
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
| [Assets](docs/assets.md)                                                                                                | Inventario, recursos integrados y faltantes.              |
| [ADR inicial](docs/decisiones/0001-base-arquitectonica.md) / [ADR de la demo](docs/decisiones/0002-demo-persistente.md) | Decisiones y consecuencias.                               |
| [AGENTS](AGENTS.md)                                                                                                     | Instrucciones del repositorio.                            |
