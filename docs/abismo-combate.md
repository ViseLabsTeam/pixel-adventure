# Combate del Abismo Eterno

La compañía empieza en el patio. Cada cinco oleadas cambia de bioma, del patio al Santuario y de ahí a las Forjas. Después vuelve al patio. En cada bloque de cinco se alternan las dos primeras arenas y la quinta pelea se libra en la sala del jefe. El ciclo sigue aunque caiga Varkhul.

En una oleada común hay que derrotar a todos los enemigos. En las de jefe, [derrotar al jefe o al soberano](combate-dungeon.md#cómo-ganar-la-sala) mata al instante a toda su escolta y cancela las acciones enemigas pendientes. La oleada cuenta como superada y cada viajero recibe las tres monedas habituales.

## Cómo aumenta la presión

- La formación incluye tres enemigos por viajero. Cada cuatro oleadas superadas se agrega un refuerzo ligero hasta llegar a 30 enemigos. La dificultad todavía puede sumar hasta dos más. Hay lugar para los seis viajeros y las trampas incluso en la arena más angosta.
- Los refuerzos se turnan entre pícaros, tiradores, tanques y soportes. Buscan desplegarse en los flancos, la retaguardia o el frente según su función. Si una posición ya está ocupada o tiene un muro, eligen la siguiente disponible.
- Cada enemigo toma como referencia los PV del mismo rol en el patio. Cada oleada superada añade 1 PV a las tropas y 5 PV al jefe, antes de ajustar por maldiciones, tamaño del grupo y dificultad. Los refuerzos ligeros reciben la mitad de los PV base en lugar de la bonificación por compañía numerosa.
- Cada cinco oleadas superadas los golpes directos enemigos ganan 1 de daño. Cada acumulación de **Furia** añade 2 de daño y cada una de **Coraza** añade un 20 % de los PV base. Al cambiar de bioma se conservan estas subidas y entran en juego los atributos defensivos y las habilidades del nuevo elenco.

## Soberanos

Cada 25 oleadas, el soberano reemplaza al jefe del bioma. Comparte sus ataques y puede aparecer con cualquiera de las [variantes de jefe](combate-dungeon.md#variantes-de-jefe). Suma un 25 % de los PV base, que se añade al porcentaje de las maldiciones. Cada soberano tiene una regla propia que potencia sus golpes directos hasta en 6 puntos.

| Primer encuentro | Soberano | Efecto | Consejo |
| --- | --- | --- | --- |
| 25 | Náyra, devoraalmas | +1 por cada integrante de su escolta que esté muerto. | Presioná a Náyra mientras su guardia sigue viva. |
| 50 | Gorr, rey de la horda | +1 por cada integrante de su escolta que siga vivo. | Eliminá primero a sus guardias goblin, que además lo protegen. |
| 75 | Azrak, la brasa eterna | +1 por ronda completa de esta pelea. | Reservá los ataques fuertes para el inicio de la pelea. |

El ciclo se repite desde la oleada 100. El equilibrio es provisional. El [motor de oleadas](../packages/core/src/abyss-combat.ts) y la [preparación de la sala](../packages/core/src/dungeon.ts) usan las mismas reglas al generar la formación y al validar un guardado. Las [pruebas](../packages/core/src/abyss-combat.test.ts) cubren las tres rotaciones, los límites de ocupación y las bonificaciones.
