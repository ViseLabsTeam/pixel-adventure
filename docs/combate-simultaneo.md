# Cómo jugar una ronda en grupo

En las expediciones nuevas de la web, tanto locales como online, **todos eligen a la vez**. Cada ronda tiene dos decisiones con un reloj común de **20 segundos por etapa**. Cuando confirman todos los héroes vivos, pasan de inmediato a la siguiente. Cada confirmación es definitiva. El orden de llegada de los ataques no cambia quién golpea primero.

## I · Posición

En tu celular, tocá una casilla verde y revisá a cuántos enemigos tendrías a distancia de ataque. Podés recorrer hasta cuatro pasos horizontales o verticales sin atravesar paredes ni combatientes vivos. Tu equipo puede planear desde el mismo tablero inicial. Al confirmar **Mover a…**, reservás el destino. Si otro lo reservó antes, elegí uno distinto.

Antes de confirmar, podés cambiar equipo, descartar y tomar **una poción por ronda** sin perder el ataque. **Quedarme aquí** conserva tu posición. Con Raíces es la única opción de movimiento. Si se acaba el tiempo, te quedás donde estás.

Cuando se cierra la formación, el grupo se desplaza y se activan las trampas ocultas. Una trampa se dispara **solo al terminar el movimiento en su casilla**. Pasar por encima no la activa. Después de dispararse queda visible e inofensiva durante el resto de la sala. Una baja por trampa también cuenta para la muerte permanente.

### Cómo leer el tablero

La flecha de cada enemigo señala **hacia dónde mira**. Ese frente se fija al empezar la ronda y se mantiene mientras elegís posición y ataque. El blanco previsto puede cambiar con cada movimiento o baja. En el celular, abrí **Tácticas** o **Peligro** para consultar la casilla de destino prevista y a quién intentaría golpear cada enemigo.

| Señal en la mesa | Qué indica |
| --- | --- |
| Flecha roja y placa J1 a J6 | Golpe previsto contra el viajero de ese puesto. Dos franjas doradas en la placa anuncian un golpe fuerte. |
| Flecha dorada | Avance sin golpe previsto. |
| Flecha gris o lila | En espera o aturdido, respectivamente. |
| Flecha verde | El élite Nigromante puede reanimar a un aliado caído en lugar de atacar. |
| Escudo celeste | Casilla con cobertura. |

**Espalda +4.** Si la flecha apunta a la izquierda, colocate a la derecha del enemigo y atacalo. Podés hacerlo también a distancia. En diagonal manda el eje con más casillas de separación y, si empatan, el horizontal. El bono de espalda reemplaza al flanqueo de +3 cuando ambos corresponderían.

**Cobertura −3.** Las cuatro casillas vecinas en cruz de un muro protegen a héroes y enemigos. Un golpe directo desde más de una casilla recibe un ajuste de −3 al daño si el blanco tiene cobertura. Varios muros juntos dan la misma protección. A una casilla de distancia, el golpe conserva su daño.

## II · Ataque

Elegí **Básico**, **Especial** o **Ulti** y, si hace falta, tocá un rival con borde dorado. Revisá las [zonas de peligro](combate-dungeon.md#leer-las-marcas) antes de tocar **Confirmar ataque**. Si podés eliminar o aturdir al enemigo que amenaza una zona, podés salvar a varios compañeros.

También podés **Pasar**, usar **Proteger** con el paladín o [auxiliar a un caído](combate-dungeon.md#auxiliar-a-un-compañero) en tu casilla o a un paso cardinal. Si se acaba el tiempo sin confirmar, hacés un básico contra el enemigo válido más cercano. Si no hay ninguno, pasás.

Para abrir un camino, tocá un muro marcado en alcance y con línea de visión. Confirmá **Derribar muro**. La demolición usa tu acción sin gastar recurso ni abrir la ruleta. Cuando te toque actuar, el muro dejará escombros transitables y se perderá la cobertura que daba. Si dos viajeros eligieron el mismo muro, solo lo derriba el primero y el segundo pasa. Coordiná con el grupo antes de confirmar.

## Resolución

Mirá la mesa y mantené el celular a mano para las [ruletas de ataque y esquiva](combate-dungeon.md#ruleta-de-combate). El servidor ejecuta las órdenes una por una en el orden de incorporación a la partida. Si tu objetivo ya cayó, buscás otro válido en alcance con la misma habilidad. Si no hay otro o el auxilio ya no hace falta, pasás. Un aliado reanimado sin orden puede volver a elegir en la próxima ronda.

Después actúan los enemigos que sigan en pie. Si cae el jefe, [la sala termina de inmediato](combate-dungeon.md#cómo-ganar-la-sala). La escolta muere sin ejecutar sus acciones pendientes. En la campaña, cada viajero abre su cofre, vota cuando corresponde y [prepara la próxima fase](eventos-botin.md) sin reloj. En el Abismo, cada viajero [cobra su oro y prepara la próxima oleada](abismo-eterno.md#entre-oleadas).

## Valores de prueba

La cantidad de trampas por sala es el número de viajeros más el número de fase y una trampa adicional en Normal o dos en las demás dificultades. El daño base de cada trampa es `10 + 2 × nivel del mapa + fase + piso(PV máximos / 10)`. El daño recibido se redondea hacia arriba tras aplicar el ajuste de la clase.

| Clase | Factor sobre el multiplicador de daño propio | Golpes directos recibidos y trampas |
| --- | --- | --- |
| Mago | ×0,95 en [campaña 0.2](combate-dungeon.md#dificultad-según-el-grupo) y laboratorio, ×0,85 en el Abismo y salas anteriores | ×1,25 |
| Nigromante | ×0,85 | ×1,25 |
| Arquera | ×0,90 | ×1,25 |
| Bardo | ×0,90 | ×1,15 |
| Paladín, guerrero y druida | ×1 | ×1 |

En el patio, fase 1, una trampa tiene 17 de daño base contra un héroe con 40 PV máximos. Un mago en esas condiciones recibe 22. Estos factores de vulnerabilidad no aumentan el veneno ni las marcas de zona.

La revancha conserva el modo de combate. Los mapas abiertos y las expediciones anteriores a este cambio mantienen sus turnos individuales y su equilibrio original.

En una partida de rondas simultáneas guardada antes de incorporar el frente enemigo, la ronda en curso termina con las reglas que tenía. Las flechas, la cobertura y la demolición se habilitan al comenzar la siguiente ronda. Podés [probar el terreno en el laboratorio](laboratorio.md#probá-el-terreno).
