# RPG cooperativo web — Especificación técnica v0.1

Fecha: 14 de octubre de 2026. Actualización de formaciones enemigas del 21 de diciembre de 2026.

Estado (16/10/2026): diseño técnico completo. La primera demo está implementada; [contratos y límites reales](docs/demo.md), [lockfile](pnpm-lock.yaml) y [evidencia](docs/estado-mvp.md) identifican el subconjunto comprobado. Los estados, comandos y funciones de etapas futuras de este documento siguen siendo objetivos, no capacidades de la demo.

Documento de reglas asociado: [RPG cooperativo — Reglas y guardado](rpg-cooperativo-reglas-v01.md), contenido v0.4. Las decisiones de jugabilidad se mantienen allí. Una definición técnica no debe convertir una propuesta de reglas pendiente en una regla confirmada.

## 1. Objetivo y requisitos

Desarrollar un juego web cooperativo de pixel art para dos a seis jugadores. Se juega principalmente en una reunión presencial con Internet: una notebook conectada al televisor muestra el tablero y cada participante usa su celular como control y ficha. El juego dirige automáticamente la aventura y controla a los enemigos.

Requisitos que condicionan la arquitectura:

- Una misma partida debe verse coherentemente en todas las pantallas.
- El servidor determina posiciones, turnos, tiradas, daño, percepción, botín y progreso.
- Los jugadores entran mediante código/QR, eligen su personaje y conservan su posición del lobby.
- La partida completa se puede recuperar mediante un código privado, sin crear cuentas.
- Los objetos son instancias únicas, incluso después de transferencias, reconexiones o recuperación de un guardado.
- Salir de una stage es individual: el jugador espera hasta que hayan cruzado todos los vivos. Los muertos avanzan con el grupo y conservan su condición hasta un altar.
- El movimiento precede a una sola acción. Una acción realizada cierra el movimiento; una habilidad fallida consume su uso.
- El daño usa d20 como base y un d6 para multiplicadores 1, 1,25 o 1,50. El crítico por sigilo sustituye el d6 por el multiplicador 1,50.

La demo permite crear campañas `LOCAL` (predeterminado) u `ONLINE`. En online, el anfitrión comparte la pantalla de la mesa por videollamada; cada participante usa su propio dispositivo como control a través de un origen HTTPS público que también transporta WSS. Ambos modos reutilizan servidor, reglas y conexión. Una vista de tablero propia en cada dispositivo sigue siendo una posibilidad futura, no parte de esta opción.

## 2. Stack de referencia

| Área | Selección | Responsabilidad |
| --- | --- | --- |
| Lenguaje | TypeScript en modo estricto | Tipos compartidos y validación estática del frontend, servidor y reglas. |
| Runtime del servidor | Node.js 24 LTS | Ejecutar salas, HTTP, reglas y persistencia. [T01] |
| Tablero | Phaser 4 | Escenas, tiles, sprites, cámara y animaciones 2D. La plantilla oficial consultada usa esta línea. [T02] |
| Interfaces | React 19 y CSS | Lobby, ficha móvil, inventario, mensajes y paneles sobre el tablero. [T02, T03] |
| Compilación web | Vite | Desarrollo y builds del frontend. [T04] |
| Multiplayer | Colyseus, línea 0.18 | Salas de ejecución, transporte y sincronización. SDK y paquetes de esquema compatibles con la misma línea. [T05] |
| Transporte | HTTPS para operaciones de sesión; WSS para la partida | Crear/recuperar sesiones y enviar intenciones, resultados y estado. |
| Mapas | Tiled, exportación JSON | Crear escenarios con capas, puertas, obstáculos y propiedades. [T09] |
| Validación | Zod 4 | Validar mensajes, contenido y guardados en tiempo de ejecución. [T14] |
| Base de datos | PostgreSQL, línea 18 de referencia | Metadatos, instantáneas JSONB y transacciones del guardado. [T10, T11] |
| Acceso SQL | node-postgres, paquete pg | Pool de conexiones, consultas parametrizadas y transacciones. [T12] |
| Migraciones | SQL versionado y registro de migraciones aplicadas | Evolución explícita del esquema, ejecutada con un script del servidor. |
| Repositorio | Git y GitHub | Código, revisión y versiones de contenido. |
| Paquetes | pnpm workspaces | Un repositorio con aplicaciones y módulos compartidos. [T13] |
| Pruebas de reglas e integración | Vitest | Comprobar invariantes, cálculos y flujos de servidor. [T15] |
| Pruebas web | Playwright | Tablero y varios controles en contextos separados. [T16] |
| Entorno reproducible | Docker y Docker Compose | Backend y PostgreSQL local; contenedor de backend para despliegue. [T17] |
| Integración continua | GitHub Actions | Tipos, validaciones, pruebas y builds. [T18] |

La primera integración debe verificar Node.js, Phaser, React, Vite y Colyseus conjuntamente. Se conserva una sola combinación comprobada en el lockfile. Una actualización mayor es un cambio de proyecto que requiere comprobar esa integración nuevamente.

Se propone usar CSS propio para la interfaz; las necesidades actuales no exigen una biblioteca adicional de componentes. El acceso a PostgreSQL se concentra en un módulo, con SQL explícito para mantener visibles las operaciones de guardado.

## 3. Arquitectura general

Un backend modular con un único proceso inicial. Dentro de ese proceso, cada partida tiene un responsable de ejecución y su cola de operaciones. Los clientes envían intenciones; el servidor publica los resultados confirmados.

```mermaid
flowchart TD
    T["Notebook y tele: React + Phaser"] <-->|"Estado y eventos"| S["Servidor Node.js + Colyseus"]
    C["Celulares: React"] <-->|"Comandos y resultados"| S
    S --> R["Motor de reglas TypeScript"]
    S --> D["PostgreSQL: guardados y resultados"]
```

Identidades distintas:

- `campaignId`: identifica la partida persistente.
- `runtimeRoomId`: identifica la sala de ejecución actual. Puede cambiar tras reiniciar el backend o recuperar una partida.
- `playerId`: identifica a un participante y su personaje durante toda la partida.
- `sessionId`: identifica una conexión o sesión del transporte. No sustituye a `playerId`.

Una sala admite seis jugadores y una pantalla compartida, tanto en local como online. El límite de conexiones contempla esa pantalla y la reconexión. La pantalla no ocupa una posición de jugador. El mismo backend sirve las operaciones HTTP de sesión y las salas.

La [migración de plazas](apps/server/migrations/0007-six-players.sql) amplía `campaign_players.slot` al intervalo de 0 a 5 y conserva las posiciones existentes. La consulta de disponibilidad incluye `playerCount` y distingue las clases sin cupo de las reservadas por otros controles. El servidor serializa las reservas e incorporaciones por campaña y aplica la [selección de clase](rpg-cooperativo-reglas-v01.md#selección-de-clase-en-la-demo). La identidad de cada jugador es independiente de la clase.

La [migración 0008](apps/server/migrations/0008-druid-bard-reservations.sql) permite reservar `druid` y `bard` en `class_reservations`. El servidor y el motor rechazan la incorporación de una clase ya ocupada. La [validación del grupo guardado](packages/core/src/party.ts) admite las repeticiones históricas de las cuatro clases originales y exige identificadores únicos y plazas ordenadas.

Ambas clases usan `ATTACK` con un enemigo como objetivo. El [motor de apoyo](packages/core/src/support.ts) elige a los beneficiarios tras resolver el daño y registra `HEAL` o `RESOURCE` por cada recuperación efectiva. La vista `passive.targetId` anticipa el destinatario del básico o vale `null` cuando nadie puede recibir el beneficio. La selección de aliados se calcula en el servidor.

## 4. Responsabilidades y límites

| Componente | Responsabilidades |
| --- | --- |
| Tablero | Representar el mapa, entidades, salud, turnos, selección de objetivos, dados, narración y animaciones. |
| Control móvil | Mostrar ficha e inventario, acciones permitidas, movimiento restante, ruleta de ataque y esquiva en la expedición o probabilidad de impacto en el mapa abierto y errores comprensibles. |
| Motor de reglas | Resolver movimiento, percepción, ataques, recursos, muerte, botín, alarmas, progresión y condiciones de transición. |
| Sala de ejecución | Asociar conexiones con jugadores, serializar comandos y coordinar reglas, guardado y publicación. |
| Persistencia | Confirmar instantáneas, recibos de comandos y eventos; recuperar la partida. |
| Contenido | Describir clases, enemigos, ítems, habilidades, mapas y narrativa mediante datos versionados. |

El motor de reglas no depende de React, Phaser, sockets ni conexiones SQL. Recibe estado y una operación válida, utiliza una fuente de aleatoriedad inyectada y devuelve el siguiente estado y sus resultados. Esto permite probarlo sin abrir un navegador.

La simulación de enemigos y la narración inicial se implementan con comportamiento y eventos programados. No se requiere un modelo generativo para dirigir la aventura.

## 5. Organización del repositorio

Estructura propuesta; estas rutas describen el futuro repositorio, no archivos de código ya creados:

| Ruta | Contenido |
| --- | --- |
| `apps/web` | Aplicación React, rutas de lobby, tablero y control; Phaser se carga al abrir el tablero. |
| `apps/server` | Arranque Node.js, rutas HTTP, salas Colyseus, persistencia y servicios de sesión. |
| `packages/core` | Estado de dominio, reglas, aleatoriedad y simulación de enemigos. |
| `packages/protocol` | Contratos de comandos, eventos, errores y validadores Zod. |
| `packages/content` | Manifiestos de clases, enemigos, habilidades, ítems y aventuras. |
| `assets` | Sprites, tilesets, mapas de origen y sonidos. |
| `infra` | Dockerfiles, Compose, configuración de despliegue y documentación operativa. |
| `docs` | Reglas, especificación técnica y decisiones posteriores. |

El frontend puede importar tipos y contratos compartidos. Los secretos, la persistencia y los resultados futuros de cofres o tiradas permanecen en módulos exclusivos del servidor. El paquete de protocolo no debe arrastrar dependencias SQL al navegador.

## 6. Interfaces y rutas

| Ruta web propuesta | Función |
| --- | --- |
| `/` | Crear, unirse o recuperar una partida. |
| `/lobby` | Nombre, posición y selección de clase. |
| `/board/:campaignId` | Pantalla compartida; requiere autorización de pantalla. |
| `/controller/:campaignId` | Ficha y controles del personaje asociado al dispositivo. |
| `/resume` | Introducir el código privado de continuación. |

Un identificador en la URL no concede por sí solo control sobre una partida. El servidor comprueba la asociación del dispositivo y su rol.

El control usa botones táctiles para cuatro direcciones y avanza una casilla por orden. Durante una orden pendiente se evita emitir otro movimiento ambiguo. Se puede mostrar una vista previa, pero la posición confirmada procede del servidor. Un botón permite finalizar el movimiento y pasar a elegir la acción cuando se cierre esa regla operativa.

Phaser conserva las instancias del escenario y actualiza las entidades desde la conexión. React presenta paneles y formularios. La unión entre ambos usa un adaptador/eventos tipados; al desmontar el tablero se liberan escena, listeners y recursos. El celular no necesita cargar Phaser para mostrar su ficha.

## 7. Estado de dominio

Separar el estado persistente, las vistas de red y la presentación local.

| Grupo de datos | Campos necesarios |
| --- | --- |
| Partida | Identificador, estado, versiones de reglas/contenido/guardado, revisión y progreso. |
| Turno | Ronda, fase, actor, orden del lobby, movimiento, acción y reloj. En una expedición táctica también se conserva el plan de la ronda, con 20 segundos por etapa de elección. Los turnos individuales mantienen 45 segundos útiles. |
| Jugadores | Identidad estable, posición del lobby y asociación con personaje. |
| Personajes | Clase, salud, nivel, experiencia, estadísticas, efectos, recursos, inventario, equipo y posición. |
| Disponibilidad | Vivo/muerto; dentro de stage/esperando salida. La conexión online/offline es un dato separado. |
| Enemigos | Salud, posición, orientación, percepción, alarma, objetivo y estado de comportamiento. |
| Mundo | Stage, sala, puertas, obstáculos, cofres, altares y objetivos resueltos. |
| Objetos | Instancias por identificador y propietario/ubicación única; inventarios referencian esos identificadores. |
| Resolución | Comandos confirmados, resultados de tiradas y secuencia de eventos. |

Las clases de sincronización de Colyseus no son el formato definitivo del guardado. Implementar conversiones entre DTO persistente y estado de la sala. El servidor prepara vistas para tablero y controlador, usando filtros o mensajes dirigidos cuando corresponda. [T05, T07]

## 8. Máquina de turnos y avance

### Planificación simultánea

La web crea las expediciones locales y online con `dungeon: true` y `tactical: true`. La revancha conserva el modo. Los mapas abiertos y los guardados sin `tactical` mantienen sus turnos individuales. Las [reglas de ronda](docs/combate-simultaneo.md) y los [costos de los encuentros](docs/eventos-botin.md) dependen de ese indicador.

En combate táctico, el [motor](packages/core/src/battle-plan.ts) persiste `game.plan` con etapa, revisión inicial `since`, destinos, órdenes, consumidores de poción, trampas ocultas y trampas gastadas. Al terminar la ronda se conservan ambos conjuntos de trampas. Al llegar al tesoro se retira el plan. Una sala nueva se prepara con aleatoriedad inyectada. La vista comparte destinos, confirmaciones y trampas gastadas. El control recibe sus opciones y su orden. Las trampas activas y las órdenes ajenas quedan fuera de la vista.

| Etapa | Operación |
| --- | --- |
| `position` | `PLAN_MOVE` reserva un destino válido. Antes de confirmar admite equipo y una poción por viajero. Al cerrar, se aplican posiciones y trampas. |
| `attack` | `PLAN_ATTACK` confirma una orden de ataque, habilidad del paladín, auxilio o pase. |
| `resolve` | El servidor ejecuta `ADVANCE_PLAN` internamente en el orden del lobby y conserva las ruletas interactivas con `STOP_WHEEL`. |

Las dos etapas de elección terminan al confirmar todos los vivos o al vencer `planDurationMs` (20 000 ms por etapa). El [servicio de campañas](apps/server/src/application/campaigns.ts) admite una revisión atrasada de `PLAN_MOVE` o `PLAN_ATTACK` solo dentro de su misma etapa desde `since`. Se valida sobre el estado vigente, con actor de sesión, control de destino, orden única y recibo de reintento. Esta tolerancia permite confirmar en paralelo desde varios controles sin aceptar comandos de rondas anteriores.

### Turnos individuales y estados comunes

Fases de combate mínimas:

| Fase | Operaciones admitidas |
| --- | --- |
| `PLAYER_MOVEMENT` | Tirada de movimiento una vez y pasos cardinales válidos; pasar a acción según la regla de omisión. |
| `PLAYER_ACTION` | Una acción válida; se aplican costos aunque falle una habilidad. |
| `ENEMY_PHASE` | El motor resuelve los enemigos. En expedición, el blanco de cada ataque directo puede enviar `STOP_WHEEL` durante su ventana de esquiva. |
| `STAGE_TRANSITION` | Aplicar recuperación de vivos, conservar muertos y cargar el siguiente escenario. |
| `PAUSED` | Reconectar, consultar o reanudar desde la coordinación. La demo conserva el estado `ACTIVE` y expone `paused: true`. |
| `WON` / `LOST` | Fin de combate. En expedición, el coordinador puede iniciar una revancha o, tras ganar las Forjas, aceptar el desafío final. |

`WAITING_EXIT` es un estado del personaje. Quien cruzó deja de participar en los turnos de la etapa mientras los demás continúan.

En el modo por turnos individuales, el servidor asigna 45 segundos útiles por jugador. La cuenta se pausa durante animaciones y ruletas. La desconexión del control mantiene los plazos. La mesa muestra el reloj del turno. En la expedición, gastar la acción avanza el turno tras completar su resolución y la presentación. Un ataque pendiente de dos pasos espera su D6, que el servidor resuelve una única vez si vence el turno.

### Ruleta de ataque y esquiva

La [ruleta](packages/core/src/combat-wheel.ts) se aplica a expediciones con reloj del servidor. El [contrato](packages/protocol/src/index.ts) publica `wheel` con el tipo de intento, los identificadores del jugador y del enemigo, la habilidad, el porcentaje total de acierto `chance`, el período de giro, el desplazamiento inicial en milésimas de vuelta y los instantes de inicio y vencimiento. Los [clientes](apps/web/src/features/combat-wheel.tsx) usan `serverNow` para representar la aguja. Solo el control afectado puede pedir que se detenga.

En cada esquiva nueva, `counterChance` indica qué porcentaje de la vuelta ocupa el azul. Es cero si el héroe no puede responder. El servidor compara la posición en puntos porcentuales con el intervalo `[(chance − counterChance) / 2, (chance + counterChance) / 2)`. Dentro del intervalo hay esquiva y contraataque. El resto de `[0, chance)` permite esquivar y conserva la respuesta. El cliente solo envía la intención de detener la aguja y, opcionalmente, el tiempo del fotograma. Las ruletas guardadas de versiones anteriores conservan el giro y el sector originales. Si falta `counterChance` en una esquiva antigua, ese intento permite esquivar sin contraatacar.

Cada intento dispone de 5500 ms desde `startsAt`. El servidor evalúa `STOP_WHEEL` con su propio reloj, rechaza las pulsaciones prematuras y considera fallido el intento al alcanzar `endsAt`. El sector válido empieza al comienzo de la vuelta y excluye el extremo final. El porcentaje [depende de los atributos](rpg-cooperativo-reglas-v01.md#ruleta-en-la-expedición-por-fases). No se vuelve a sortear un D100. Al resolver el ataque se confirman D20 y D6 en la misma operación.

Durante la fase enemiga se resuelven primero las zonas de peligro. Cada ataque directo abre una ruleta de esquiva. El estado interno `enemySequence` conserva contraataques, oportunidades y brujería para continuar desde el enemigo pendiente. La reconexión recupera la misma ruleta con su plazo original.

Al comprobar la salida: primero se verifica si quedan personajes vivos. Si no queda ninguno, se aplica derrota; no se permite que una condición vacía de «todos los vivos cruzaron» avance una partida perdida. Si hay vivos y todos están esperando la salida, se realiza una única transición. Los muertos conservan su estado.

### Pausa de combate

El [servidor](apps/server/src/application/campaigns.ts) autoriza `PAUSE` y `RESUME` solo para la sesión `COORDINATOR`. El [motor](packages/core/src/pause.ts) exige una expedición activa en combate, fuera de animaciones y presentaciones. Al pausar, toma el saldo hasta `wheel.endsAt` si hay ruleta o hasta `turnDeadlineAt` en caso contrario. Un reloj vencido no se puede pausar.

Se guardan `pausedAt`, `turnRemainingMs` y `turnDeadlineAt: null`. La vista indica `paused: true`. La [sala](apps/server/src/rooms/campaign-room.ts) suspende los vencimientos y el motor rechaza acciones de los viajeros hasta reanudar. Recuperar un guardado conserva el saldo y la pausa. Al reanudar se restablece el vencimiento desde el saldo guardado. Si había una ruleta, el motor desplaza tanto `startsAt` como `endsAt` por el tiempo en pausa, conservando el intento y su estado de preparación o giro.

### Expedición por fases

La web envía `dungeon: true` y `challenge` a `POST /api/campaigns` en modo local y online. El acceso directo al Santuario añade `stage: 2`. El [contrato](packages/protocol/src/index.ts) admite `tontin`, `normal`, `dificil`, `descabellado` o `hardcore` solo para expediciones. El servidor llama a [enableDungeon](packages/core/src/dungeon.ts) en el lobby, antes de incorporar jugadores. El nivel elegido persiste en `dungeon.challenge` durante toda la partida. Omitirlo conserva las reglas de Normal y permite leer guardados anteriores. La ausencia de `dungeon` mantiene los contratos de mapa abierto.

El estado opcional `game.dungeon` guarda `room` (1–3), `treasure` y las listas de identificadores `claimed` y `ready`. La [validación de sala](packages/core/src/dungeon.ts) comprueba mapa, apariciones, ocupación y pertenencia de los jugadores. Solo puede figurar listo quien ya abrió su cofre. En tesoro, `activePlayerId` y `turnDeadlineAt` son nulos y los comandos se autorizan por sesión. Se mantiene la espera de la animación de la última baja.

El motor fija el [ajuste por tamaño de grupo](docs/combate-dungeon.md#dificultad-según-el-grupo) al resolver `START` y cada vez que la última confirmación de `READY_ROOM` prepara otra sala. Cuenta los héroes registrados en `game.players`, incluidos los caídos y los desconectados. Para grupos de tres a seis, el [contrato de sala](packages/protocol/src/index.ts) conserva y publica `dungeon.difficulty` con la cantidad de héroes, los porcentajes de vida y los bonos de ataque de enemigos comunes y jefes. Las parejas y los combates anteriores al ajuste carecen de ese bono. El [nivel de dificultad elegido](rpg-cooperativo-reglas-v01.md#nivel-de-dificultad-de-la-expedición) se aplica después. Cada refuerzo tiene un identificador propio y conserva el arquetipo de su plantilla. La recuperación valida la formación y los PV máximos respetando los PV restantes guardados.

El campo opcional `dungeon.formation` identifica la versión de la [formación enemiga](rpg-cooperativo-reglas-v01.md#formación-enemiga-de-la-expedición). Las salas de la expedición mantienen el valor `2`. Al abrir un combate con `START`, la última confirmación de `READY_ROOM` o `HOST_DUEL`, el motor obtiene una semilla de la fuente de azar del servidor y la guarda en `dungeon.encounterSeed`. La semilla es privada y vale solo para esa sala. El lobby, las oleadas del Abismo Eterno y el laboratorio quedan fuera de este sorteo.

Al recuperar la partida, el motor reconstruye la formación esperada con esa semilla, el nivel, la fase, los jugadores y la dificultad. Comprueba orden, identidades, arquetipos, atributos de combate, PV máximos y ocupación. Conserva los PV restantes y las posiciones alcanzadas sin pedir otra tirada. Los guardados anteriores sin semilla mantienen la formación previa hasta el próximo combate de la expedición.

La [distribución inicial](packages/core/src/squad.ts) reserva casillas libres según el rol. El [motor táctico](packages/core/src/enemy-tactics.ts) deriva el rol del arquetipo y puntúa posibles destinos y blancos. La provocación restringe los objetivos antes de comparar las rutas. Los bonos de apoyo y flanqueo se calculan según las posiciones y los estados del combate. Retomar una ruleta de esquive conserva el blanco y la posición ya alcanzada. Los mapas abiertos y las salas sin la marca de formación mantienen su comportamiento anterior.

En muerte permanente, la primera baja produce `LOST` sin actor activo, ruleta, ataque pendiente ni secuencia enemiga. La derrota prevalece sobre el paso al tesoro. El motor rechaza un guardado en combate que ya contenga una baja bajo esa regla.

<details>
<summary>Inicio de Tontín · contiene la sorpresa de entrada</summary>

La antesala usa la formación básica. Al resolver `START`, el servidor instala los refuerzos y fija `trickUntil` durante 6500 ms para mostrar la [presentación del Anfitrión](apps/web/src/features/challenge.tsx) sin consumir tiempo del primer turno. El cliente usa `serverNow` para mostrar solo la parte restante si se reconecta.

</details>

- `REVIVE` recibe solo el `targetId` del [compañero caído](docs/combate-dungeon.md#auxiliar-a-un-compañero). La sesión identifica al rescatista. El [motor](packages/core/src/index.ts) exige combate activo, turno y acción disponibles, sin ataque pendiente. Valida el alcance y el destino antes de consumir la acción. Si la casilla original está ocupada, prueba las vecinas del rescatista en orden de derecha, izquierda, abajo y arriba. El evento `REVIVE` registra `actorId`, `targetId` y los PV restaurados en `amount`. La [presentación de la mesa](apps/web/src/board/revive.ts) dura [1200 ms](apps/server/src/application/animation-duration.ts). Un reintento confirmado devuelve el mismo recibo y conserva una sola curación.
- `OPEN_TREASURE` acepta `potion` con valor `"potion"`, `"tonic"`, `"cleanse"` o `null`. Antes de tirar, el motor valida que el cofre esté pendiente y haya espacio para la pieza anterior y la poción solicitada. La clase, la etapa y la sala determinan las [tres variantes](packages/content/src/items.ts). Un D3 inyectado elige una. El motor equipa la pieza y emite `CHEST_OPEN` con el actor y el ID de instancia `<playerId>:treasure:<stage>:<room>`. El catálogo conserva las definiciones previas para cargar premios antiguos.
- `ROAD_DEAL` envía una elección tras abrir el cofre. El [motor de encuentros](packages/core/src/road.ts) valida pertenencia, oportunidad, coste y espacio. Al despejar la sala, salvo en la última, la campaña táctica sortea el encuentro con un D8. Las expediciones con turnos individuales conservan el D6. Los seis índices originales del Consejo se mantienen y las caras 7 y 8 ofrecen [Alquimista lunar y Cuervo de la fortuna](docs/eventos-botin.md#alquimista-lunar-y-cuervo-de-la-fortuna). El D2 del mimético o de la apuesta del cuervo se resuelve al aceptar el riesgo. El estado `roadStop` registra las decisiones confirmadas. Monedas, recurso, runa y efecto de la próxima fase se conservan por personaje.
- `READY_ROOM` bloquea nuevas acciones de ese viajero en tesoro. La última confirmación instala la siguiente sala o produce `WON` en la tercera sala del tercer nivel. Las partidas antiguas terminadas en el segundo nivel siguen siendo válidas. La revisión, el recibo y los eventos se confirman juntos. Reintentar un comando confirmado conserva su resultado aunque ya haya cambiado la sala.
- En la 0.2, `READY_ABSENT` recibe únicamente el identificador del viajero. Tras verificar la sesión y buscar el recibo, el servidor consulta la presencia de la sala con la campaña bloqueada. Exige revisión vigente, coordinador, al menos un jugador conectado y destinatario ausente. El motor exige descanso activo y destinatario pendiente. En una sola revisión resuelve el [cofre y el Consejo](docs/eventos-botin.md) o la [abstención en el Abismo](docs/abismo-eterno.md) y marca al viajero listo. La lista opcional `dungeon.absent` es un subconjunto de `ready` y desaparece con el cambio de sala. Las sesiones se conservan.
- `dungeon.balance: 2` identifica el [ajuste de combate de la 0.2](docs/combate-dungeon.md#dificultad-según-el-grupo). Las campañas tácticas lo adoptan al generar un encuentro. Un guardado sin esta marca conserva los valores anteriores durante el encuentro en curso.
- [Eventos y botín](docs/eventos-botin.md) detalla `ROAD_VOTE`, los empates y la compatibilidad con controles anteriores. [Élites y combos](docs/elite-combos.md) describe las marcas persistentes de resurrección y los desencadenantes de cada pareja.
- `HOST_DUEL` acepta solo la victoria del tesoro 3-3, con todos los controles presentes. Inicia una formación nueva con `dungeon.finale`, una presentación de 5500 ms y sin otra recompensa. `REMATCH` solo se acepta desde el resultado de la expedición. Conserva sesiones, identificadores y dificultad, regenera los héroes iniciales en el lobby del patio y mantiene la revisión creciente. Ambas órdenes son exclusivas del coordinador. Los recibos de vencimientos distinguen revisiones aunque se repita el turno en la misma sala.

El acceso a `stage: 3` se habilita tras el tesoro de Selene en una expedición. El [catálogo de las Forjas](packages/content/src/forge-enemies.ts) reúne los cuatro arquetipos de tropa, a Varkhul y al Anfitrión. Los muros y las recompensas de cada sala se definen en [dungeon.ts](packages/core/src/dungeon.ts). En cada entrada a una sala de jefe, el servidor establece `bossIntroUntil` para que los 5 500 ms de presentación no consuman tiempo del turno. La mesa y los celulares calculan el tiempo restante con `serverNow`.

La vista devuelve `dangerTiles` vacío en el tesoro y mientras se elige posición. En las demás etapas de combate incluye `dangerTiles`, calculado con el mismo [motor de combate](packages/core/src/dungeon-tactics.ts) que resuelve las zonas antes del movimiento enemigo. El [balance final](apps/web/src/features/expedition-results.ts) usa los contadores `battleStats` de cada jugador. El [registro del motor](packages/core/src/road.ts) suma a `dodges` los eventos nuevos `MISS` dirigidos al jugador con `outcome: "dodge"`. Si el campo falta en un guardado anterior, se computa desde cero. Cada esquive suma dos puntos para la [figura de la expedición](docs/combate-dungeon.md#figura-de-la-expedición).

La vista del viajero con cofre pendiente indica únicamente la ranura en `treasureSlot`. Una vez confirmado el comando, la mesa y el control muestran el objeto guardado en `items`. La [transición de victoria](apps/web/src/features/room-victory.tsx) se activa localmente si el cliente vio el combate y terminó la animación de la última baja. Recuperar una sala de tesoro entra directamente en ella.

Para aperturas, confirmaciones, grabados del herrero o desafíos del mimético simultáneos, el [servidor](apps/server/src/application/campaigns.ts) comprueba cada revisión intermedia bajo bloqueo de campaña. Solo admite una revisión anterior si cada paso omitido corresponde a la misma operación personal de un viajero distinto en esa sala. Una transición o una acción diferente exige actualizar la vista. El recibo de un reintento confirmado sigue teniendo prioridad.

La [presentación de dados](apps/web/src/ui/dice-roll.tsx) usa los valores confirmados en `event.dice`. Omite los valores mientras la presentación no autorice revelarlos y nunca tira de nuevo. El modo de movimiento reducido evita el giro sin acortar la espera de servidor.

### Transición del patio al Santuario en la demo

En mapa abierto, la [creación de campaña](apps/server/src/application/campaigns.ts) asigna `stage: 1` al patio o `stage: 2` al Santuario. El servidor prepara el escenario en el lobby y los personajes empiezan con su equipo inicial. Las campañas anteriores sin `stage` mantienen el final del patio.

En una partida activa de etapa 1 el mando envía `INTERACT` con `targetId: "exit"`. El [motor](packages/core/src/index.ts) exige proximidad, acción disponible, todos los pilares activos y el rey derrotado. La espera individual se guarda como `crossed: true`. El cruce emite `CROSS` y cierra el turno. Los personajes en espera quedan fuera de la selección de actores y blancos enemigos.

Al cerrarse la ronda con supervivientes en espera y nadie vivo en el patio, [enableSanctuary](packages/core/src/sanctuary.ts) instala el mapa de 43 × 51 casillas y las 16 [apariciones](packages/content/src/moon-enemies.ts). Reubica al grupo por plaza, aplica la recuperación, limpia la espera, los estados temporales, la fisura y el botín abandonado y reinicia la percepción. La transición emite `STAGE` dentro de la misma revisión. El [esquema de guardado](apps/server/src/persistence/save-schema.ts) admite etapa y espera opcionales. `validateStage` comprueba las condiciones de espera y la correspondencia del segundo escenario con el mapa y sus enemigos.

La vista expone `stage`, la espera individual y la fase de Selene en `lunarPhase`, calculada según la vida restante. El servidor resuelve la atracción (`PULL`), las raíces (`root`), el reflejo y el daño de área. Los cambios de fase se anuncian mediante `LUNAR_PHASE`. La derrota de Selene con supervivientes cierra la campaña en `WON`. Ver [reglas provisionales](rpg-cooperativo-reglas-v01.md#santuario-provisional-de-la-demo).

### Interacciones del Santuario

Al entrar en la segunda etapa por cruce o inicio directo, el motor fija `sanctuaryVersion: 1` y copia del [contenido](packages/content/src/prototype.ts) cinco cofres, siete interactuables y una zona de fuente. Reinicia `fountainUsed` para que beber en el patio no consuma el uso del Santuario. La versión pertenece al estado del escenario y es independiente de la versión general del guardado.

Los guardados ya situados en la etapa 2 sin `sanctuaryVersion` mantienen vacías las listas `chests`, `interactables`, `zones` y `fountainUsed`. Se evita insertar obstáculos bajo personajes existentes. Para la versión 1, [validateStage](packages/core/src/sanctuary.ts) comprueba el catálogo, las posiciones, los usos y las identidades de los objetos y de las serpientes generadas por los cofres. Cada uso de fuente corresponde a un jugador de la campaña y su identificador solo puede aparecer una vez.

El mando envía `INTERACT` con el `targetId` del sitio. El motor valida la distancia, la acción y las [condiciones de uso](docs/demo.md#objetos-del-santuario). Los obeliscos emiten `OBELISK` con el recurso efectivamente restaurado. El loto emite `GATHER`, el altar emite `REVIVE` y la fuente emite `HEAL` con origen `FOUNTAIN`.

La [vista de campaña](apps/server/src/application/campaigns.ts) indica a la mesa si hay botín pendiente mediante `pendingLoot`. Solo los mandos compatibles reciben el `lootId` pendiente. El campo `used` de la fuente se calcula para cada mando. La mesa mantiene la fuente visible para todo el grupo. La [vista previa](apps/web/src/preview/moon-site-detail.tsx) usa el [catálogo público](packages/content/src/moon-sites.ts) para mostrar ubicaciones y rutas sin ejecutar interacciones.

### Percepción de la demo

El servidor inicia las campañas de mapa abierto con `game.perceptionVersion: 1`. Cada enemigo conserva en `awareness` su orientación cardinal y, si procede, una memoria con la última casilla conocida y una o dos fases enemigas restantes. El motor deriva el sigilo del grupo y la visión de cada enemigo vivo. La vista expone `stealth` y `vision` (orientación, estado y casillas visibles). Los clientes no deciden la detección ni reciben la memoria interna.

La demo persiste `encounterMode`, `movementMode` y `movementSpent` para distinguir el modo del grupo, la asignación de movimiento y los pasos gastados. En la versión 1 hay exploración mientras ningún enemigo vivo esté alertado o buscando. Los guardados sin versión mantienen la proximidad a siete casillas Manhattan y no reciben la bonificación de sigilo. En ambos casos se explora por turnos con seis pasos sin dado y una acción.

El servidor evalúa el sigilo antes de revelar al atacante. Incluso el fallo revela su posición. Si el ataque inicial acierta, resuelve el daño con el D20 y ×1,50 en el mismo comando, sin crear un `pendingAttack` ni tirar D6. La comprobación de impacto sigue dependiendo de la habilidad.

## 9. Contratos de comandos

Cada comando contiene un identificador único, una revisión esperada y un payload validado. El servidor obtiene el actor desde su sesión autorizada; no confía en un `playerId` elegido libremente por el cliente.

Ejemplo conceptual de un movimiento:

```json
{
  "commandId": "9b9b9b1c-1601-47ab-89c1-16a050e8034f",
  "expectedRevision": 42,
  "type": "MOVE_STEP",
  "payload": { "direction": "RIGHT" }
}
```

| Comando propuesto | Validación principal |
| --- | --- |
| `ROLL_MOVEMENT` | Turno, fase y ausencia de una tirada previa. |
| `ATTACK` (demo actual) | Valida objetivo, habilidad, alcance, trayectoria, recurso y acción. Abre la ruleta ofensiva en la expedición. En mapa abierto resuelve impacto y D20, con D6 pendiente si corresponde. |
| `CAST_PALADIN` | La protección se resuelve directamente. La ulti en expedición abre una sola ruleta para todos los blancos adyacentes. |
| `STOP_WHEEL` | Solo el jugador de la ruleta activa, con revisión vigente. Puede indicar `frameMs`, el tiempo del último fotograma visible desde el inicio, entre 0 y 5499 ms. El servidor limita la corrección a un quinto de vuelta respecto de la recepción y decide el resultado dentro del plazo original. |
| `ROLL_ATTACK_D6` | Solo el actor de un `pendingAttack` de dos pasos. Completa el daño una vez. |
| `PAUSE` / `RESUME` | Sin parámetros adicionales. Solo el coordinador durante el combate de una expedición y fuera de animaciones. Conservan el saldo del [reloj activo](#pausa-de-combate). |
| `MOVE_STEP` | Dirección cardinal, casilla libre, obstáculos y movimiento restante. |
| `FINISH_MOVEMENT` | Cierre irreversible de movimiento para ese turno. |
| `BASIC_ATTACK` | Acción disponible, objetivo, alcance y trayectoria. |
| `USE_SKILL` | Acción disponible, requisitos, objetivo y recursos de clase. |
| `USE_ITEM` | Propiedad, existencia, cantidad, requisitos y acción disponible. |
| `OPEN_CHEST` | Estado del cofre, distancia y costo definido por reglas. |
| `TRANSFER_ITEM` | Propietario actual, receptor y capacidad cuando se defina. |
| `CROSS_EXIT` | Contrato previsto para la salida individual. La demo usa `INTERACT` sobre `exit`. |
| `ACTIVATE_ALTAR` | Requisitos y costo de resurrección cuando se definan. |
| `END_TURN` | Opción de omisión según el reglamento final. |

En la demo, abrir cofres mediante `INTERACT` requiere adyacencia y consume la acción. Los costos definitivos de transferencias y altares siguen pendientes; esta tabla describe intenciones objetivo, no todos los nombres del protocolo implementado.

### Resumen de combate implementado en la versión 0.4

En partidas de planificación simultánea, `plan.tally` acumula los cambios de las estadísticas del combate y cuenta los apoyos y combos ejecutados. El [motor](packages/core/src/round-summary.ts) lo actualiza antes de recortar los eventos para la vista reciente. El contador se confirma en el mismo guardado que la acción y permanece privado durante la ronda.

Al cambiar de ronda o cerrar el combate se conserva el último resultado en `roundSummary`. La proyección lo entrega solo a la mesa una vez terminada la animación pendiente. Al cambiar de sala se descarta. Ambos campos son opcionales para admitir partidas anteriores. Los [avisos del reloj](docs/avisos-combate.md) y la revisión de órdenes en el celular usan la vista de cada sesión y no generan comandos nuevos.

### Cooperación implementada en la versión 0.3

- En el descanso, `TRANSFER_ITEM` lleva `targetId` e `itemId` y `TRANSFER_COINS` lleva `targetId` y `amount`. El servidor toma al emisor de la sesión. Exige la revisión vigente para una entrega nueva, verifica ambos inventarios o saldos y confirma la entrega con el recibo y el evento. El objeto mantiene su ID y registra al dueño original mientras está en otras manos. Consultá las [reglas de entrega](docs/eventos-botin.md#compartir-entre-viajeros).
- Dentro de `PLAN_ATTACK`, una orden `assist` identifica al aliado con `targetId` y el modo con `guard`, `intercept` o `boost`. La iniciativa determina cuándo se ejecuta. El plan conserva las intercepciones y los impulsos pendientes. Los [objetivos opcionales](docs/misiones.md) guardan su progreso en `dungeon.quest` y pagan al pasar al descanso.
- El mensaje de sala `signal` contiene `kind` (`target`, `rally` o `danger`), `x`, `y` y `since` de la etapa. La [sala](apps/server/src/rooms/map-signals.ts) limita la frecuencia, comprueba sesión, fase y casilla, y agrega autor y vencimiento a la vista. Las señales son efímeras y no generan revisión, evento ni recibo.

Errores tipados: `NOT_YOUR_TURN`, `WRONG_PHASE`, `STALE_REVISION`, `OUT_OF_RANGE`, `BLOCKED_PATH`, `NO_MOVEMENT`, `ACTION_USED`, `INSUFFICIENT_RESOURCE`, `ITEM_NOT_OWNED`, `CHEST_ALREADY_RESOLVED`, `PLAYER_DEAD` y `WAITING_EXIT`. El cliente los traduce a mensajes claros.

## 10. Resolución y sincronización

Flujo recomendado por operación:

1. Autenticar el rol y validar el contrato del comando.
2. Consultar si ese identificador ya fue confirmado; en ese caso devolver su resultado original.
3. Comprobar revisión, turno, fase y condiciones de juego.
4. Resolver sobre un estado provisional, incluyendo tiradas y efectos.
5. Confirmar en una transacción la nueva instantánea, el recibo del comando y los eventos.
6. Actualizar el estado autoritativo de la sala y publicar resultado/estado.

La publicación que confirma una operación ocurre después del guardado. Si falla la escritura, la operación no se presenta como confirmada y el juego informa que no puede continuar hasta recuperar persistencia.

El vencimiento del turno, la resolución automática de la ruleta y el D6 pendiente siguen la misma coordinación, control de revisión y confirmación durable que los comandos de juego. Un reintento autorizado recupera su recibo original aunque el vencimiento haya avanzado la revisión; la conciliación de un guardado incierto no autoriza otra tirada. Al recuperar una campaña se respeta el vencimiento `turnDeadlineAt` o el saldo pausado `turnRemainingMs`, incluso si el turno comenzó con el límite anterior. Cada nuevo turno de jugador recibe 45 000 ms.

Colyseus sincroniza las propiedades del estado modificadas desde el servidor. [T05] Añadir eventos explícitos para representar cada tirada, impacto, fallo o botín: varias operaciones pueden terminar en un mismo valor de estado y no deben perder su explicación visual.

Cada evento incluye `eventId`, secuencia, revisión y resultado suficiente para la presentación. El tablero evita reproducir dos veces el mismo evento. Una reconexión recupera el estado actual y solo los eventos pertinentes; no repite todo el combate anterior.

## 11. Tablero, mapas y recursos pixel art

Estado de recursos al 16 de octubre de 2026: consultar el [inventario de assets](docs/assets.md). Se recibieron animaciones de paladín, guerrero y mago, además de `assets/mapas/Scene_Overview.png`. El paladín es el conjunto completo de referencia; los inventarios distinguen faltantes, acciones por asignar e integración pendiente. No se recibieron capas separadas del escenario; la demo define su propio mapa lógico en packages/content. También se recibieron tres imágenes del maestro.

Tiled exporta mapas con capas visuales y propiedades de objetos/casillas. [T09] Un proceso de validación transforma ese contenido en un mapa lógico utilizable por el servidor y un manifiesto visual para Phaser.

| Propiedad lógica | Uso |
| --- | --- |
| `blocksMovement` | Rechazar la entrada a una casilla. |
| `blocksVision` | Interrumpir percepción y línea de visión según las reglas. |
| `partialCover` | Representación opcional, pendiente de definir en el reglamento. |
| `spawnType` / `spawnId` | Aparición de personajes, enemigos y objetos. |
| `exitId` / `destinationId` | Identificar conexiones de sala o salida de stage. |

Pared, hierba alta y pozo corresponden a las combinaciones de bloqueo acordadas. Una imagen decorativa no determina por sí sola la colisión.

La posición autoritativa utiliza coordenadas enteras de casilla. El tablero convierte casillas a píxeles y anima el desplazamiento. La distancia, la percepción orientada y los algoritmos de línea de visión se concentran en el motor; se probarán especialmente esquinas y obstáculos.

La [cámara de la mesa](apps/web/src/board/table-camera.ts) conserva en el cliente el centro en píxeles del mundo, el zoom y la vista actual. El [cálculo del encuadre](apps/web/src/board/camera-framing.ts) usa el tamaño del lienzo y la altura del panel superior. Al iniciar el encuentro se toma como referencia el grupo en sus apariciones. El zoom base reserva al menos seis casillas adicionales por eje respecto de la escala 1. En seguimiento automático, la separación del grupo amplía el campo y los compañeros muy distantes pierden peso en el encuadre. Los retratos de borde indican la dirección de los personajes vivos fuera de campo que siguen en el tablero.

La [preferencia local](apps/web/src/ui/shared.tsx) `cameraMode` admite `strategic`, `dynamic` y `cinematic`. Si falta o es inválida, se usa `dynamic`. La vista de la sesión puede ser `auto`, `manual` u `overview`. El arrastre y el zoom manual cancelan los movimientos automáticos. La rueda conserva el punto del mundo bajo el puntero dentro de los límites del mapa. Ni los ataques ni los cambios de turno restablecen el seguimiento. Se recupera al centrar, cambiar de modo o salir del mapa completo con el mismo botón.

Los [planos de ataque](apps/web/src/board/camera-shots.ts) se calculan sobre la duración del clip, sus blancos y su trayectoria. El modo estratégico evita mover la cámara si la acción ya está en cuadro. El dinámico usa un encuadre conjunto. El cinematográfico sincroniza planos con la preparación, el recorrido y el impacto, y puede enfocar a Selene al cambiar de fase. Con movimiento reducido se omiten esos planos y las vibraciones y se actualiza el encuadre sin interpolación. La cámara no envía comandos, no prolonga las animaciones de juego ni condiciona su acuse. Ver los [controles de la mesa](docs/demo.md#cámara-de-la-mesa).

Definir antes de integrar arte: tamaño nativo del tile, tamaño de cada sprite, punto de apoyo, direcciones disponibles, nombres de animación, FPS y capas. El tamaño exacto sigue pendiente y debe acordarse con el equipo de arte.

Aplicar filtrado apropiado para pixel art y escala consistente. Mantener el tablero legible en 16:9, comprobar barras de vida y textos desde el sillón, y cargar los recursos de cada stage cuando corresponda. La primera validación de dispositivos usa una notebook con navegador; no depende del navegador integrado de un Smart TV.

## 12. Contenido y Dungeon Master automático

Definiciones versionadas para clases, enemigos, habilidades, objetos, tablas de botín, mapas, stages y eventos narrativos. Validar al construir y al cargar:

- Identificadores únicos y referencias existentes.
- Valores dentro de rangos admitidos.
- Tablas de probabilidades válidas.
- Puertas y puntos de aparición coherentes.
- Recursos gráficos referenciados disponibles.

La bolsa contiene cuatro espacios. El equipo inicial admite casco, pechera, arma y botas. Los guardados conservan los guantes y pantalones que ya estuvieran equipados. El equipo modifica estadísticas sin modificar apariencia. Las seis clases disponibles son paladín, guerrero, mago, arquera, druida y bardo.

Un objeto de inventario contiene un `itemInstanceId` único y un `definitionId` que apunta al catálogo. Cambiar de dueño no cambia la identidad. Un cofre guarda su resolución; el automático por sala limpia no vuelve a resolver cofres abiertos antes.

El personaje maligno del DM recibe eventos del juego y presenta diálogos asociados a inicio, detección, combate, muerte, botín y transición. Los enemigos toman decisiones programadas.

La [política provisional de percepción](docs/demo.md#percepción-alarmas-y-sigilo) limita la alarma a un salto desde los testigos directos. El receptor debe ver al emisor. Se comunica una casilla fija y se investiga hasta dos fases enemigas sin nueva información. Para atacar hace falta visión directa. Los conos incluyen los bordes a 45° de cada lado y alcanzan cinco casillas Manhattan, seis para el goblin arquero, el Rey de los Goblins y Selene. Los muros lógicos bloquean la visión, incluso entre dos esquinas contiguas en diagonal.

Las primeras tablas pueden tener datos provisionales para comprobar infraestructura, claramente identificados como contenido de prueba. Las estadísticas y habilidades definitivas siguen en standby.

## 13. Persistencia en PostgreSQL

Propuesta inicial: instantánea completa en JSONB más tablas relacionales pequeñas para identidades, resultados y acceso. PostgreSQL dispone de JSONB y transacciones; esta combinación permite conservar estado estructurado junto con metadatos consultables. [T10, T11]

| Tabla propuesta | Contenido y restricciones |
| --- | --- |
| `campaigns` | Identidad, estado, revisión, versiones, snapshot JSONB, hash del código privado y fechas. |
| `campaign_players` | Identidad estable, posición del lobby y credencial de recuperación del personaje; posición única dentro de la partida. |
| `command_receipts` | Actor, identificador del comando, hash del payload y resultado; unicidad por partida/actor/comando. |
| `campaign_events` | Eventos ordenados por secuencia y revisión; unicidad de secuencia por partida. |
| `schema_migrations` | Migraciones SQL aplicadas. |

Los objetos y su propietario se mantienen en una única estructura del snapshot. Los inventarios referencian objetos; no contienen copias independientes de la misma instancia. Validar ese invariante antes de confirmar transferencias y al recuperar.

Dentro de una transacción de node-postgres todas las consultas usan el mismo cliente obtenido del pool, con liberación en un bloque de cierre. [T12] Las consultas reciben parámetros; no se interpolan datos del usuario dentro del SQL.

Un único proceso inicial y una única cola por partida simplifican el ownership. Además, la actualización verifica la revisión persistida. Recuperar el mismo código dos veces reutiliza una sala activa o rechaza la duplicación: no crea dos partidas que escriban sobre el mismo guardado.

## 14. Guardado, recuperación y versiones

Guardar cada cambio de juego confirmado: tirada de movimiento, paso, ataque, fallo con recurso consumido, apertura de cofre, transferencia, muerte, salida y transición. Un botón «guardar y salir» confirma el último estado ya persistido y pausa según permisos definidos.

El snapshot conserva todos los datos del reglamento, especialmente:

- Tirada de movimiento resuelta y casillas restantes.
- Multiplicador del d6 o crítico de sigilo ya aplicado.
- Personajes muertos y jugadores esperando salida.
- Cofres resueltos, monstruos generados y propiedad del botín.
- Salud, recursos, nivel, equipo y estado de enemigos.
- Actor y fase exactos, progreso y alarmas.

Al cargar se validan `saveSchemaVersion`, `rulesVersion` y `contentVersion`. No aplicar silenciosamente nuevas estadísticas a una partida anterior. Mantener el contenido compatible disponible o ejecutar una migración probada.

Una escritura persistida seguida de una caída antes del aviso no duplica la acción: el reintento encuentra su recibo original. Un doble toque tampoco genera una segunda tirada. El mismo identificador con otro payload se rechaza.

El backup de la base de datos es independiente del autosave y necesita una prueba real de restauración antes de usar partidas importantes.

## 15. Código privado e identidad de los jugadores

Se recomienda distinguir tres funciones:

| Credencial | Función |
| --- | --- |
| Código corto de lobby | Incorporarse a la reunión; puede mostrarse en el tablero. |
| Código privado de recuperación | Reabrir la partida guardada sin cuentas. |
| Credencial de personaje | Recuperar el mismo slot y personaje desde su celular. |

El código de recuperación se genera con aleatoriedad apropiada y se guarda mediante hash para validarlo. Longitud, expiración y rotación deben definirse al implementar. Nunca usar exclusivamente un identificador consecutivo de partida como código privado.

Al recuperar la campaña, el coordinador entra con el código y se reasocian los celulares a los personajes existentes. La forma de recuperar un personaje en otro teléfono y los permisos del coordinador deben cerrarse; no se crean nuevos personajes ni se reordena el lobby automáticamente.

Las sesiones tienen roles: `DISPLAY`, `PLAYER` y `COORDINATOR`. El tablero no ejecuta ataques y el jugador no puede controlar otro personaje. Las credenciales y resultados futuros permanecen fuera del estado público. El código privado no se muestra en el QR público de entrada.

## 16. Reconexión y suspensión móvil

Colyseus ofrece mecanismos de reconexión y recuperación de estado. [T06] Añadir la política de juego, que el framework no decide:

- Bloquear controles mientras el celular esté desconectado.
- Recuperar siempre el mismo `playerId` y posición del lobby.
- Rechazar operaciones pendientes que ya no correspondan al turno/revisión actual.
- Mantener el personaje y su inventario al terminar una conexión.
- Recuperar tras recargar, bloquear el teléfono o cambiar de aplicación.
- Mostrar en el tablero quién perdió conexión.

La desconexión del control activo mantiene el reloj en marcha. Si el turno vence antes de que el jugador vuelva, su control recupera el estado ya actualizado.

Si se desconecta la pantalla compartida, los datos sobreviven y se permite reconectarla. Se recomienda pausar la partida presencial para evitar decisiones sin tablero. Si se desconectan todos, se guarda y se suspende la sala; el código permite reconstruirla después. El token del transporte sirve para reconexión corta; la recuperación durable depende del sistema de guardado.

## 17. Operaciones HTTP

Rutas orientativas para el servicio de sesión; no constituyen una API ya implementada:

| Método y ruta | Función |
| --- | --- |
| `POST /api/campaigns` | Crear partida y emitir credenciales iniciales. |
| `POST /api/lobbies/join` | Validar código de lobby y reservar posición. |
| `POST /api/campaigns/recover` | Validar código privado y recuperar campaña. |
| `POST /api/campaigns/:id/reclaim-player` | Recuperar personaje mediante el mecanismo autorizado. |
| `GET /health/live` | Comprobar proceso vivo. |
| `GET /health/ready` | Comprobar que puede aceptar trabajo y acceder a persistencia. |

Los comandos de juego circulan por la sala WSS. El servidor verifica los permisos del coordinador al pausar y reanudar. Un eventual comando de cierre requeriría el mismo control de permisos. No exponer una ruta que permita subir un snapshot arbitrario desde el celular.

## 18. Alojamiento y despliegue

Topología recomendada:

- Frontend Vite compilado a recursos estáticos, alojado en Vercel como opción de referencia.
- Backend Node.js/Colyseus en un contenedor o servicio con proceso persistente y soporte WebSocket.
- PostgreSQL con almacenamiento durable y backups.
- Backend y base de datos próximos entre sí y una región con latencia razonable para los jugadores.

El proveedor concreto del backend, plan, región y presupuesto siguen pendientes. Colyseus documenta despliegue propio y opciones gestionadas. [T08] Elegirlos tras comprobar el prototipo y sus requisitos; no se fija aquí un precio ni se contrata infraestructura.

A fecha de consulta, Vercel tiene soporte WebSocket en beta, con duración de funciones y necesidad de estado externo para reconexiones entre instancias. [T19] La recomendación de un proceso persistente para Colyseus se basa en el ownership de salas y estado en memoria que propone este proyecto; no en afirmar que Vercel carece de WebSockets.

Producción requiere HTTPS/WSS, orígenes permitidos, secretos solo en backend, migraciones antes de aceptar campañas y una estrategia de reinicio: dejar de admitir nuevas salas, confirmar operaciones pendientes y permitir recuperación desde PostgreSQL. La gestión exacta de partidas durante un despliegue debe probarse.

## 19. Entorno y configuración

Variables de referencia:

| Variable | Uso |
| --- | --- |
| `NODE_ENV` | Entorno del servidor. |
| `PORT` | Puerto HTTP/WebSocket. |
| `DATABASE_URL` | Conexión privada a PostgreSQL. |
| `APP_ORIGIN` | Origen permitido del frontend. |
| `SESSION_SECRET` | Firma/validación de sesiones cuando se defina el formato. |
| `VITE_API_BASE_URL` | Dirección pública de HTTP del backend. |
| `VITE_GAME_SERVER_URL` | Dirección pública para conectar la sala. |

Los valores `VITE_*` son públicos; no contienen secretos. Documentar `.env.example` en el repositorio futuro con nombres y ejemplos ficticios. Docker Compose inicia backend y base de datos local; el frontend puede usar Vite durante desarrollo. Las migraciones y el contenido de prueba se ejecutan de manera explícita.

Comandos de raíz previstos: `pnpm dev`, `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm db:migrate` y `pnpm content:validate`. El primer scaffold deberá implementarlos; todavía no están disponibles.

## 20. Rendimiento y operación

El juego resuelve operaciones discretas; no necesita enviar posiciones de todos los personajes a 60 Hz. Phaser puede animar localmente mientras el servidor actualiza casillas y resultados. La frecuencia de parches se ajusta tras medir; las acciones importantes cuentan con confirmación individual.

Objetivos de aceptación iniciales, que deben medirse en los dispositivos de prueba:

- Controles legibles y utilizables en celulares Android e iOS.
- Tablero fluido en la notebook elegida; ajustar resolución y efectos antes de comprometer un mínimo de FPS.
- Respuesta habitual al toque suficientemente rápida para mover casillas; registrar percentiles de latencia en vez de asumir tiempos por proveedor.
- Reconexión y recuperación sin pérdida de operaciones confirmadas.
- Sesiones con seis jugadores y tablero durante toda una aventura de prueba.

Logs estructurados: identificador de campaña, revisión, tipo de comando, duración, rechazos y fallos de persistencia. No registrar códigos privados ni credenciales. Medir conexiones, salas activas, operaciones por segundo y tamaño/tiempo de snapshots. Reglas e integridad del inventario se validan en servidor.

## 21. Plan de verificación

| Área | Casos que deben comprobarse |
| --- | --- |
| Turnos | Orden del lobby, una acción, movimiento cerrado después de actuar, habilidad fallida consumida. |
| Movimiento | Cuatro direcciones, d6 sorteado una vez, ocupación por aliados y cada tipo de obstáculo. |
| Impacto y daño | Autorización de la ruleta, límites de los sectores verde y azul, disponibilidad y consumo del contraataque, vencimiento y recuperación, heridas, distancia, evasión, multiplicadores del d6, defensa plana y ausencia de efecto especial por sacar 20. |
| Percepción | Bordes, espalda, muros, alarma de un salto, dos fases de búsqueda sin ataques a ciegas y recuperación de memoria tras recargar. |
| Sigilo | Acierto inicial ×1,50 sin D6, fallo que revela, área sin D100 del paladín, reintentos sin repetir tiradas y partidas antiguas por proximidad. |
| Botín | Cofre resuelto una vez, resultado malo antes de limpiar y botín seguro al limpiar; transferencia sin duplicación. |
| Transición | Espera individual, todos los vivos cruzaron, muertos conservados y recuperación de vida aplicada una sola vez. |
| Derrota | Ningún vivo implica fin de partida; no dispara una transición por condición vacía. |
| Persistencia | Recuperar desde backend reiniciado; conservar fase, dados, muertes, cofres y espera de salida. |
| Reintentos | Doble toque y reconexión tras confirmar SQL sin recibir aviso: una sola acción y un solo resultado. |
| Interfaces | Una pantalla de tablero con dos, cuatro, cinco y seis controles móviles. Comprobar el bloqueo y la recuperación de conexión. |

Vitest cubre el motor y los servicios; la integración de persistencia usa PostgreSQL de prueba. Playwright comprueba flujos web separados. [T15, T16] Su emulación se complementa con teléfonos físicos, especialmente suspensión y reconexión en iOS.

GitHub Actions ejecuta tipos, validación de contenido, pruebas y builds en cada cambio relevante. Las pruebas E2E de persistencia requieren backend y base de datos reales en el entorno de prueba. No se afirma que estos casos hayan sido ejecutados: son el criterio de aceptación para la implementación.

## 22. Orden de implementación

1. **Integración técnica:** crear workspace, fijar versiones y conectar tablero/control a una sala. Probar que PostgreSQL conserva una campaña al reiniciar el backend.
2. **Turno completo:** movimiento, acción, enemigos y actualización coherente de las pantallas, con contenido de prueba.
3. **Reglas de combate:** impacto, daño, defensa, percepción, alarmas y sigilo según decisiones cerradas.
4. **Exploración y botín:** objetos únicos, cofres y transferencias; costos todavía pendientes deben resolverse antes de cerrar esta etapa.
5. **Progreso:** salida individual, siguiente stage, recuperación, muerte y altares.
6. **Recuperación usable:** código privado, asociación de celulares, pausa y pruebas de caída/reinicio. La persistencia existe desde la etapa 1; aquí se completa su experiencia de usuario.
7. **Aventura compartible:** arte definitivo, narrativa, balance, compatibilidad móvil y despliegue.

Cada etapa entrega un flujo verificable. Los valores de clases e ítems se completan en sus tablas de contenido, sin rehacer el transporte ni el guardado.

## 23. Decisiones pendientes y mantenimiento documental

| Pendiente | Qué afecta |
| --- | --- |
| Clases, habilidades, estadísticas, inventario y tablas de botín | Catálogo y balance; permanecen en standby. |
| Redondeo y mínimo de daño | Resolución exacta del ataque. |
| Métrica definitiva de distancia, cobertura y visión orientada | Motor del mapa y percepción. |
| Balance de exploración, alarma y duración de búsqueda | Máquina de fases y enemigos. |
| Costos de cofres, transferencias y altares | Validación de acciones. |
| Reparto del botín y estado de espera tras cruzar | Propiedad y disponibilidad de personajes. |
| Política de desconexión y permisos de coordinador | Pausa y recuperación. |
| Recuperación de personaje en otro teléfono | Identidad sin cuentas. |
| Proveedor de backend, región, dominio y backups | Operación y presupuesto. |
| Parches exactos de dependencias | Lockfile tras la integración inicial. |

Mantener este documento y el reglamento como archivos de referencia compartidos. Una nueva decisión de juego actualiza las reglas; un cambio de contrato, estado o persistencia actualiza además la especificación técnica. Las decisiones de infraestructura se registran con fecha y motivo. Esta versión técnica no altera las reglas pendientes.

## 24. Documentación oficial consultada

Consulta: 14 de octubre de 2026. Las fuentes acreditan capacidades de las herramientas; la arquitectura, los contratos, las tablas y el plan son propuestas específicas para este proyecto.

| Ref. | Fuente |
| --- | --- |
| T01 | [Node.js — líneas y estado de releases](https://nodejs.org/en/about/previous-releases) |
| T02 | [Plantilla oficial Phaser, React y TypeScript](https://github.com/phaserjs/template-react-ts) y [dependencias de la plantilla](https://github.com/phaserjs/template-react-ts/blob/main/package.json) |
| T03 | [React — documentación](https://react.dev/learn) |
| T04 | [Vite — guía](https://vite.dev/guide/) |
| T05 | [Colyseus — sincronización de estado](https://docs.colyseus.io/state) |
| T06 | [Colyseus — reconexión](https://docs.colyseus.io/room/reconnection) |
| T07 | [Colyseus — vistas por cliente](https://docs.colyseus.io/state/view) |
| T08 | [Colyseus — despliegue](https://docs.colyseus.io/deployment) |
| T09 | [Tiled — propiedades personalizadas](https://doc.mapeditor.org/en/stable/manual/custom-properties/) |
| T10 | [PostgreSQL — JSON y JSONB](https://www.postgresql.org/docs/current/datatype-json.html) |
| T11 | [PostgreSQL — transacciones](https://www.postgresql.org/docs/current/tutorial-transactions.html) |
| T12 | [node-postgres — transacciones](https://node-postgres.com/features/transactions) y [pool de conexiones](https://node-postgres.com/features/pooling) |
| T13 | [pnpm — workspaces](https://pnpm.io/workspaces) |
| T14 | [Zod — validación](https://zod.dev/) |
| T15 | [Vitest — guía](https://vitest.dev/guide/) |
| T16 | [Playwright — documentación](https://playwright.dev/docs/intro) |
| T17 | [Docker Compose — documentación](https://docs.docker.com/compose/) |
| T18 | [GitHub Actions — documentación](https://docs.github.com/en/actions/get-started/understand-github-actions) |
| T19 | [Vercel — WebSockets y límites de ejecución](https://vercel.com/docs/functions/websockets) |
