# Audio de Umbral

## Música de inicio

La pantalla de selección de partida usa un tema original de ocho compases a 80 pulsos por minuto (24 segundos). La [partitura `home`](../../apps/web/src/ui/table-sound-music.ts) combina arpegios de cuerda pulsada, bajo y una melodía de viento. Web Audio sintetiza y reutiliza el bucle en memoria sin descargar el banco de efectos.

El [control de música](../../apps/web/src/ui/HomeMusic.tsx) permite activar la reproducción con teclado o toque. El ajuste local `homeMusic` comparte el volumen de Configuración. Si todavía no hay una elección para el inicio, se respeta el silencio previo de la mesa. Al salir de la selección se detiene el bucle. Al volver con el audio desbloqueado, se reanuda si está habilitado.

## Sonidos de la mesa

En **Configuración → Sonidos de la mesa** se activan o silencian la música y los efectos del tablero compartido. La opción viene activa y el volumen inicial es 30 %. Si el navegador bloquea el audio automático, interactuá con la mesa para habilitarlo. **Sonidos de los controles** habilita por separado los clics y el yunque en los celulares.

## Efectos de acciones

El Nigromante tiene cuatro segmentos para el paso y los tres hechizos, además de dos para el golpe espectral y la curación de Diezmo de almas. El coro se sintetiza con voces ligeramente desafinadas. Los golpes simultáneos de una legión comparten un sonido.

Los cinco WAV de `generated/` se sintetizan con [generate-sfx.mjs](../../scripts/generate-sfx.mjs), sin muestras ni archivos de terceros. Desde la raíz ejecutá `node scripts/generate-sfx.mjs` para regenerar solo el audio. También forma parte de `pnpm assets:prepare`.

| Archivo | Acción | Duración |
| --- | --- | ---: |
| `generated/damage.wav` | Daño positivo a jugador o enemigo | 0,28 s |
| `generated/equip.wav` | Equipar una pieza | 0,48 s |
| `generated/unequip.wav` | Desequipar una pieza | 0,34 s |
| `generated/heal.wav` | Consumir una poción de curación | 0,72 s |
| [actions.wav](generated/actions.wav) | Banco con 89 efectos breves | 72,32 s en total |

Los WAV usan PCM lineal de 16 bits, mono a 22.050 Hz. Cada entrada de [actions.json](generated/actions.json) indica el inicio y la duración del efecto en segundos dentro del banco. El [reproductor](../../apps/web/src/ui/table-sound.ts) reutiliza la descarga y limita la mezcla a cuatro efectos simultáneos.

Los [sonidos de las acciones](../../apps/web/src/ui/table-sound-events.ts) distinguen los pasos de las seis clases, sus dieciocho ataques y los ataques de los dieciséis tipos de enemigo. Hay tres llamadas de entrada para los jefes y señales para dados, aciertos críticos, caídas, bloqueos, intercepciones, esquivas, contraataques, estados, objetos del escenario, mejoras, turnos, alarma, cambio de sala, tesoros y resultado de la partida.

Elyra combina el roce de hojas con madera y tonos de cristal. Los acordes del bardo se sintetizan cuerda por cuerda con distintas afinaciones y ritmos para el básico, el especial y la ulti.

Durante el [encuentro con el cofre mimético](../../docs/demo.md#encuentros-entre-fases), la pantalla principal reproduce el traqueteo del candado y el rugido (`mimicWake`), el cierre de las fauces (`mimicSnap`) y la mordida (`mimicBite`) o la celebración con cuerdas y campanas (`mimicWin`). Con **Reducir movimiento** se escucha solo el desenlace. El control del celular muestra el resultado en texto.

Al grabar una runa, el [herrero](../../apps/web/src/features/smith-feedback.tsx) reproduce el golpe de yunque `anvil` a los 120, 560 y 1000 ms de la secuencia. Cada dispositivo respeta su ajuste de sonido. La mesa también usa la llamada `crown-call` para anunciar la [brujería del rey](../../docs/combate-dungeon.md#la-guardia-del-rey).

La mesa usa cambios de posición confirmados para los pasos y sincroniza las armas y los hechizos con el gesto. Un ataque de área comparte el sonido de impacto entre sus blancos. En una fase con varios enemigos moviéndose juntos se escucha una marcha o un deslizamiento. Los eventos anteriores a la conexión no vuelven a sonar al reconstruir la vista.

## Música

La [partitura](../../apps/web/src/ui/table-sound-music.ts) genera dieciocho bucles originales de ocho compases en memoria mediante Web Audio. Las nueve fases de combate tienen un tema cada una. Los jefes comparten un preludio y cambian de partitura al llegar a media vida. La sala del tesoro comparte una melodía entre niveles. La exploración del patio y la del Santuario tienen sus propios motivos.

| Jefe | Instrumentación | Pulsos por minuto antes y después del cambio |
| --- | --- | --- |
| Rey de los Goblins | Marcha con llamadas de cuerno y redobles de caja | 132 → 150 |
| Selene | Coros y arpegios de cristal en tresillos con eco | 136 → 148 |
| Varkhul | Golpes de yunque y graves en grupos de 3 + 3 + 2 | 128 → 154 |
| El Anfitrión | Clave y coro en la mesa del epílogo | 116 → 152 |

La mezcla incluye viento, oleaje o rescoldos según el escenario. En las catorce partituras de combate, dos capas adicionales arrancan sincronizadas con la melodía. El latido y los redobles entran o se retiran [según la salud de la compañía](../../docs/combate-dungeon.md#música-durante-la-pelea). Las heridas y curaciones modifican la mezcla sin reiniciar los bucles.

Al cambiar de tema, la música saliente se desvanece mientras entra la nueva. Al silenciar, salir de la mesa o terminar la partida se detienen todas las capas.

La música se sintetiza en mono a 16.000 Hz. No requiere descargar pistas adicionales. La reproducción de audio no altera los turnos ni añade tiempo a las animaciones.
