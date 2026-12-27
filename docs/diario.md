# Diario del viajero

Abrí **Diario del viajero** en el inicio o al terminar una partida en tu celular. Elegí una de las siete clases para ver tus marcas personales, las medallas que conseguiste y las metas que te faltan. Por ejemplo, **Bálsamo de plata** reconoce haber curado 20 PV en una misma partida.

Cada clase guarda su mejor valor en cada categoría del [balance de la expedición](demo.md#balance-de-la-expedición), su mejor intento del [Abismo](abismo-registros.md) y si superaste la campaña o venciste al Anfitrión. Las marcas y medallas son recuerdos. El equipo, los atributos y los premios de la próxima partida siguen las reglas de ese encuentro.

## Qué queda registrado

- El control anota el desenlace cuando recibe del servidor la victoria o la derrota y muestra la pantalla final. Salir o pausar en mitad de una partida no crea una entrada. La pantalla compartida no escribe en el diario.
- El historial reúne los doce últimos desenlaces vistos en este navegador, con fecha local, clase, dificultad, resultado y cantidad de medallas. Las mejores marcas se conservan al salir una entrada del historial.
- El final de las Forjas y el [duelo opcional](combate-dungeon.md#la-última-apuesta) figuran por separado. Las estadísticas del duelo incluyen lo conseguido durante la expedición. En el Abismo se cuentan las oleadas superadas. Caer en la primera anota cero.
- Para reconocer una recarga, el [registro local](../apps/web/src/features/journey-record.ts) usa los últimos 16 dígitos hexadecimales del identificador público del propio viajero y la revisión del desenlace. Una revancha de la misma campaña tiene otra revisión. Si volvés a abrir un final que ya salió del historial o después de borrarlo, puede anotarse de nuevo.

## Privacidad

El diario se guarda en `localStorage` con la clave `umbral.journey.v1`. Queda en este navegador y esta dirección de juego. Si varias personas usan el mismo perfil, comparten el diario. No incluye nombres, códigos, credenciales ni estadísticas de compañeros y no se envía al servidor.

Para vaciarlo, elegí **Borrar diario** y luego **Confirmar borrado**. El borrado afecta a todas las clases del diario local. Tus partidas guardadas y la clasificación del servidor siguen intactas. Si el navegador bloquea el almacenamiento, se muestra un aviso y podés seguir jugando. Ante datos ilegibles se conserva el registro hasta que decidas borrarlo.

Las [pruebas del diario](../apps/web/src/features/journey-record.test.tsx) cubren recargas, revanchas, marcas por clase, privacidad, borrado y errores de almacenamiento.
