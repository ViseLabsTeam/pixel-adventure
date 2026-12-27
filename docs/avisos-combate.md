# Avisos de combate

En las [rondas simultáneas](combate-simultaneo.md) de campaña y del Abismo, cada pantalla destaca un solo aviso de planificación a la vez. Los avisos no gastan acciones ni detienen el reloj.

## En el celular

El aviso aparece debajo de la misión mientras te falta confirmar. Durante los **últimos cinco segundos**, te recuerda la orden que quedará si vence el plazo.

| Etapa | Si no confirmás |
| --- | --- |
| Posición | Te quedás en tu casilla actual, aunque hayas tocado otro destino. |
| Ataque con un blanco válido para el básico | Se elige un básico contra el rival válido más cercano. El servidor vuelve a verificar el blanco cuando te toca actuar. |
| Ataque sin blanco válido para el básico | Pasás la acción. |

Antes de esos cinco segundos, tiene prioridad el peligro de un ataque de área en tu casilla. Tocá **Peligro** para consultar el tablero. Las áreas se revelan al cerrar la formación.

Después se prioriza un compañero caído en tu casilla o a un paso en cruz. Durante Ataque, el control consulta la lista de auxilios permitidos por el servidor. Por último, si se prevé un golpe fuerte contra vos, se indica la casilla actual del enemigo. La previsión puede cambiar si alguien se mueve o cae.

## En la mesa

Junto al reloj aparece primero quién perdió la conexión y todavía debe confirmar. Si todos los que faltan están conectados, durante los últimos cinco segundos se muestran los puestos pendientes. Mientras queda más tiempo, la mesa puede indicar a quiénes amenaza un ataque de área.

Los puestos se identifican como J1 a J6, según el orden de la mesa. Cuando hay una sola persona se agrega su nombre. El aviso del grupo no muestra las órdenes privadas.

Durante la pausa, la resolución, las ruletas, las animaciones y los fallos de guardado se ocultan estos avisos. Al recuperar la conexión, el celular toma el plazo vigente de la mesa. El [componente](../apps/web/src/features/battle-alerts.tsx) usa los datos de la vista del servidor. Las [pruebas](../apps/web/src/features/battle-alerts.test.tsx) cubren las prioridades, los límites de tiempo y las conexiones pendientes.
