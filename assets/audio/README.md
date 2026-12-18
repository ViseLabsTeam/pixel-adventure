# Sonidos de la mesa

En **Configuración → Sonidos de la mesa** se activan o silencian la música y los efectos del tablero compartido. La opción viene activa y el volumen inicial es 30 %. Si el navegador bloquea el audio automático, interactuá con la mesa para habilitarlo. El ajuste de clics de los controles es independiente.

## Efectos de acciones

Los cinco WAV de `generated/` se sintetizan con [generate-sfx.mjs](../../scripts/generate-sfx.mjs), sin muestras ni archivos de terceros. Desde la raíz ejecutá `node scripts/generate-sfx.mjs` para regenerar solo el audio. También forma parte de `pnpm assets:prepare`.

| Archivo | Acción | Duración |
| --- | --- | ---: |
| `generated/damage.wav` | Daño positivo a jugador o enemigo | 0,28 s |
| `generated/equip.wav` | Equipar una pieza | 0,48 s |
| `generated/unequip.wav` | Desequipar una pieza | 0,34 s |
| `generated/heal.wav` | Consumir una poción de curación | 0,72 s |
| [actions.wav](generated/actions.wav) | Banco con 76 efectos breves | 60,71 s en total |

Los WAV usan PCM lineal de 16 bits, mono a 22.050 Hz. Cada entrada de [actions.json](generated/actions.json) indica el inicio y la duración del efecto en segundos dentro del banco. El [reproductor](../../apps/web/src/ui/table-sound.ts) reutiliza la descarga y limita la mezcla a cuatro efectos simultáneos.

Los [sonidos de las acciones](../../apps/web/src/ui/table-sound-events.ts) distinguen los pasos de las cuatro clases, sus doce habilidades y los ataques de los dieciséis tipos de enemigo. Hay tres llamadas de entrada para los jefes y señales para dados, aciertos críticos, caídas, bloqueos, intercepciones, esquivas, contraataques, estados, objetos del escenario, mejoras, turnos, alarma, cambio de sala, tesoros y resultado de la partida.

La mesa usa cambios de posición confirmados para los pasos y sincroniza las armas y los hechizos con el gesto. Un ataque de área comparte el sonido de impacto entre sus blancos. En una fase con varios enemigos moviéndose juntos se escucha una marcha o un deslizamiento. Los eventos anteriores a la conexión no vuelven a sonar al reconstruir la vista.

## Música

La [partitura](../../apps/web/src/ui/table-sound-music.ts) genera dieciséis bucles originales de ocho compases en memoria mediante Web Audio. Las nueve fases de combate tienen un tema cada una. Los jefes comparten un preludio. Al llegar a media vida, el Rey de los Goblins, Selene y Varkhul pasan a una segunda partitura propia. La sala del tesoro comparte una melodía entre niveles. La exploración del patio y la del Santuario tienen sus propios motivos.

La mezcla incluye viento, oleaje o rescoldos según el escenario. Al cambiar de tema, la música saliente se desvanece mientras entra la nueva. Al silenciar, salir de la mesa o terminar la partida se detiene el bucle.

La música se sintetiza en mono a 16.000 Hz. No requiere descargar pistas adicionales. La reproducción de audio no altera los turnos ni añade tiempo a las animaciones.
