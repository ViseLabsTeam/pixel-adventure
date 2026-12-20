# El Abismo Eterno · Récords

Cada derrota termina un intento. La marca cuenta las oleadas **superadas**. Si la compañía cae en la oleada 11, anota 10. Si cae en la primera, anota 0. Salir de la mesa o pausar el combate no registra una derrota por sí solo. Si la partida sigue activa y el reloj resuelve un turno fatal, esa derrota sí cuenta.

- **Récord de la mesa** muestra la mejor marca de los intentos terminados en esa campaña. Una revancha conserva la mesa y el récord. Crear otra mesa inicia su propio historial.
- **Clasificación histórica** reúne los diez mejores intentos de ese servidor, con su dificultad y las clases del equipo. Una misma mesa puede ocupar varias posiciones. Las oleadas se ordenan de mayor a menor y, a igualdad, se muestra primero el registro más antiguo. Si también coincide el instante de registro se usa el orden estable por campaña y revisión.
- Cada participante puede reconocer los resultados de su propia mesa. La clasificación no publica nombres de jugadores, códigos de invitación o recuperación, identificadores de campaña ni credenciales.

## Guardado y acceso

El [servidor](../apps/server/src/application/campaigns.ts) atiende `POST /api/abyss-ranking` con el token de una sesión vigente del Abismo en la cabecera de autorización. La mesa se determina a partir de esa sesión. La respuesta contiene `best` y `entries`. Cada entrada contiene `wave`, `challenge`, `classes` y `mine`. Los clientes no envían puntuaciones.

La [migración 0010](../apps/server/migrations/0010-abyss-results.sql) agrega una tabla e índices sin editar las partidas. El [guardado](../apps/server/src/persistence/database.ts) registra el resultado al pasar de partida activa a derrota en la misma transacción que la revisión, los eventos y el recibo, incluso al vencer el reloj. La clave por campaña y revisión distingue las revanchas y evita duplicados.

Las [pruebas de integración](../apps/server/tests/abyss-ranking.test.ts) usan una base de prueba. Cubren permisos, concurrencia, reintentos, reversión de una derrota sin confirmar, tiempo agotado y conservación del récord al volver a jugar.
