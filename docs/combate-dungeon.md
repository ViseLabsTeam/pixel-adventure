# Combate de la expedición por fases

Estas reglas se aplican a la [expedición por fases](demo.md#expedición-por-fases). Los valores son de prueba y se ajustarán con partidas. Los mapas abiertos conservan sus reglas anteriores.

## Leer las marcas

Cada ronda empieza con casillas de peligro visibles. Al cerrarse el último turno del grupo, los héroes vivos que sigan en esas casillas reciben daño directo antes de los movimientos y ataques normales de los enemigos. Las marcas anticipan el golpe de zona. Todavía podés recibir un ataque normal si quedás al alcance de un enemigo.

- Salí de la zona, derrotá al enemigo o aturdilo para evitar el golpe. Congelarlo impide su movimiento, pero conserva el ataque.
- Las paredes bloquean las marcas. Si coinciden varias en una casilla, el daño se aplica una sola vez.
- Un enemigo común marca las cuatro casillas a un paso. Si tiene alcance superior a uno, marca las que están exactamente a esa distancia, contando pasos horizontales y verticales. El golpe cuesta 2 PV.
- Los jefes causan 4 PV. Al quedarles la mitad de la vida o menos, las mismas marcas causan 5 PV y el jefe puede aplicar un efecto adicional. El patrón cambia al pasar de ronda.

| Jefe               | Rondas impares                   | Rondas pares                            | A mitad de vida o menos                                                                                       |
| ------------------ | -------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Rey de los Goblins | Cruz de hasta tres pasos         | Equis de hasta dos casillas en diagonal | Quebranto inmoviliza al héroe alcanzado en una ronda par durante su próximo turno.                            |
| Selene             | Anillo a tres pasos              | Anillo a dos pasos                      | Marea sombría envenena. Se mantienen los efectos de eclipse de su ataque normal.                              |
| Varkhul            | Dos columnas contiguas a la suya | Dos filas contiguas a la suya           | Ceniza voraz consume hasta 50 de recurso. Cada franja se extiende tres casillas a cada lado del eje del jefe. |

## La guardia del rey

En la tercera sala del patio te esperan el Rey de los Goblins, dos guardias cuerpo a cuerpo y un arquero. La barra del jefe muestra cuánto daño absorbe su guardia. Cada guardia vivo reduce en 2 el daño de tus ataques y contraataques al rey. El arquero queda fuera de esa protección. Para abrir la sala del tesoro hay que vencer a los cuatro.

Tras resolver las marcas, el rey lanza **Brujería real** si sigue vivo, tiene escolta y no está aturdido. Los ataques de los guardias y del arquero suman 2 de daño durante esa fase enemiga mientras el rey siga vivo. Sus marcas siguen causando 2 PV. Aturdí al rey antes de que termine la ronda para cortar el hechizo.

Las partidas guardadas que ya estaban en la sala con el rey solo conservan ese combate.

## Combinar habilidades

- **Flanqueo.** Atacá desde una casilla adyacente en horizontal o vertical con un aliado vivo justo al otro lado del enemigo para sumar 3 de daño.
- **Sinergia.** Si otro héroe congeló o provocó al enemigo, tus ataques suman 2 mientras dure el efecto. Ambos estados juntos otorgan la misma bonificación.
- **Oportunidad.** El guerrero y el paladín interceptan al primer enemigo que se mueve desde fuera del alcance cuerpo a cuerpo hasta quedar a un paso. Cada uno inflige 3 de daño directo una vez por fase enemiga, sin gastar acción, tirada ni recurso. Puede contraatacar también si esquiva.
- **Bloqueo.** La mesa registra cuando las defensas absorben por completo un golpe normal acertado.

## Afinidades

| Elemento | Ataques                             | Debilidad (+3)                                       | Resistencia (−3)                                   |
| -------- | ----------------------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| Fuego    | Básico del mago y ulti del guerrero | Espectro lunar y sauce maldito                       | Diablillo de lava, herrero de las brasas y Varkhul |
| Hielo    | Especial del mago                   | Diablillo de lava, herrero de las brasas y Varkhul   | Espectro lunar y sauce maldito                     |
| Rayo     | Ulti del mago                       | Centinela, guardián de cristal y carcelero de hierro | Espectro lunar                                     |

El flanqueo, la sinergia y la afinidad se suman por objetivo a los bonos fijos del golpe. Se aplican una vez por blanco, incluso con las tres flechas de la arquera, antes de calcular la Marca. Se mantienen las [reacciones del mago y las reglas de daño](../rpg-cooperativo-reglas-v01.md).

El [motor táctico](../packages/core/src/dungeon-tactics.ts) usa el mismo cálculo para mostrar y resolver las zonas. Las [pruebas del motor](../packages/core/src/dungeon-tactics.test.ts) cubren la transformación de cada jefe, las marcas, la oportunidad, la derrota del grupo y las bonificaciones.
