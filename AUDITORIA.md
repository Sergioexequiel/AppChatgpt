# Mostrador · Auditoría inicial

## Alcance y punto de recuperación

La aplicación tiene dos archivos ejecutables. Se revisaron ambos, la estructura del repositorio y el documento de evolución. La auditoría incluye pruebas de navegador con datos aislados y tres inconsistencias reproducidas por separado.

- `index.html` contiene la interfaz, los datos de ejemplo, los formularios, las reglas comerciales y la persistencia. Se puede abrir como demo autónoma.
- `assistant_server.py` es un servidor local opcional de Python que sirve la misma página y traduce pedidos a planes estructurados con OpenAI cuando hay una clave configurada. Las operaciones comerciales se ejecutan en el navegador.
- El checkout estaba en una rama `work` sin commits. Se guardó y verificó una copia exacta de ambos archivos en `/workspace/scratch/mostrador-preauditoria-Cwsqmp.tar.gz` antes de incorporar documentación o pruebas. SHA-256 del archivo: `b7fea0ff0fe1a2eb77d5cc97858f33387acdd718fc81de603d29504dfd67c883`. La copia contiene el código. Los datos que cada usuario guardó en su navegador requieren un respaldo propio.
- Los dos archivos de la aplicación conservan sus contenidos iniciales.

## Inventario y clasificación

| Área | Conservar | Perfeccionar | Incorporar |
|---|---|---|---|
| Perfiles e Inicio | Inicio diferenciado, operaciones del empleado y navegación administrativa | Accesos rápidos, indicadores seleccionables y filtros por período. El Inicio actual muestra ventas de hoy, cajas y stock bajo | Usuarios reales, permisos de servidor, responsables, configuración y auditoría |
| Ventas y tickets | Búsqueda por nombre, escáner con Enter y foco en cantidad, Unidad/Bulto/Caja, piezas y medida independientes, combos, ticket y stock negativo con aviso | Ticket editable en construcción, total visible, teclado, filtros, número de ticket, impresión o descarga interna e idempotencia | Pagos combinados, vuelto, descuentos sujetos a permisos y devoluciones parciales |
| Precios | Minorista y mayorista, umbral por producto, suma de líneas y presentaciones, vuelta a minorista al quitar unidades | Vista clara de los umbrales aplicados y validaciones monetarias | Intermedio opcional, cambios masivos con vista previa, historial y exportación comercial a Excel, PDF e imagen |
| Productos y Stock | Depósito único, código de barras, categorías actuales, unidades de medida, contenido de bulto o caja, combos, conteos e historial | Buscador, ordenación, ficha, cantidades y acceso rápido al historial | Categorías editables, marcas, vínculo con proveedores, mínimo individual, costo, historial, lotes opcionales, importación y exportación |
| Compras | Un total por comprobante como opción suficiente, presentaciones, incremento de stock y cargo al proveedor | Carga de renglones, detección de posibles duplicados y mejor detalle de la compra | Costos de línea opcionales, comparación de costos y sugerencias confirmables. Fotos con borrador editable y confirmación |
| Caja Local y Central | Cambio inicial, ingreso/egreso, pagos a proveedores, saldo histórico, conteo, motivo de diferencia y traspaso del efectivo contado | Filtros, categorías de gasto, referencias y legibilidad del cierre | Responsable real, resúmenes y exportación con saldos conciliables |
| Transferencia y QR | Vistas separadas, cobros registrados y estado de la devolución, separación del efectivo | Conciliar cobros, anulaciones y devoluciones en el cierre | Confirmación posterior trazable de una devolución pendiente |
| Proveedores | Compras y pagos independientes, anticipos, saldos a favor, pagos parciales y ajustes administrativos | Búsqueda y movimientos vinculados, con filtros y detalle | Vencimientos opcionales, alertas, asociaciones y exportación de cuenta |
| Asistente | Consultas de stock, cambios relativos de precio, alta guiada, candidatos similares, confirmación y verificación | Frases naturales, nombres ambiguos y observabilidad del servicio opcional | Consultas reales por período, acciones masivas validadas, archivos, voz y fotos por etapas |
| Reportes | Usar ventas, stock, movimientos y saldos como fuentes, con alcance de administración | Distinguir ventas, ganancias, gastos operativos, dinero y datos incompletos | Costo histórico por línea, reportes pedidos, stock valorizado y rentabilidad parcial cuando falten costos |
| Infraestructura | Poder seguir probando la demo conocida en cada entrega | Separar reglas comerciales de interfaz y persistencia con la suite como referencia | Persistencia y respaldo centralizados, autenticación, permisos, transacciones, sincronización y evaluación de PWA |

**Descartar.** No se propone retirar ninguna función existente. Pedidos, envíos, repartos y logística quedan fuera del alcance indicado. Clientes permanece como módulo opcional sujeto a confirmación.

## Reglas comerciales que se deben preservar

1. Una venta registra el ticket, descuenta existencias y genera el movimiento del medio correspondiente. Para queso a $14.000/kg, 0,5 pieza y 0,35 kg cobran $4.900 y descuentan 0,35 kg. Una caja o bulto se convierte a la medida de inventario del producto. Un combo descuenta sus componentes.
2. El umbral mayorista considera todas las líneas del mismo producto en la venta, incluidas las presentaciones. Si la cantidad baja, el precio vuelve a minorista. Los tickets guardados retienen sus precios y cantidades originales.
3. La anulación exige motivo y conserva el ticket original. Repone stock y componentes, y registra el ajuste financiero una sola vez. El empleado conserva su autonomía. Para devolver efectivo desde su perfil necesita una Caja Local abierta.
4. Una compra suma existencias y registra una deuda en la cuenta del proveedor, con un único total válido para todo el comprobante. El pago es otra operación. Un pago desde Caja Local o Central debe producir un solo egreso y su registro de cuenta corriente con referencia común. El anticipo puede dejar saldo a favor.
5. La apertura resta el cambio de Central y lo ingresa en Local. El cierre exige motivo si hay diferencia y transfiere el efectivo contado. El empleado puede consultar los movimientos locales incluso después de cerrar. Transferencia y QR aparecen por separado y no forman parte del efectivo transferido.
6. El empleado opera y consulta tickets desde su pantalla y carece del acceso administrativo a Central, Transferencia y QR, stock, precios, cuentas de proveedores y asistente. La administradora también puede hacer las operaciones del empleado.
7. El asistente presenta propuestas claras antes de modificar registros. Los candidatos dudosos se resuelven con el usuario. Los totales consultados deben venir del sistema y las operaciones deben verificarse después de guardar.

## Hallazgos

| Prioridad | Hallazgo | Evidencia y siguiente paso |
|---|---|---|
| Alta | Dos pestañas pueden perder cambios | **Reproducido.** Dos pestañas abiertas con el mismo estado inicial guardaron productos distintos. El segundo guardado borró el primero porque cada pestaña serializa su copia completa de `state`. Antes de uso compartido, trasladar escritura al servidor con transacciones, control de versiones donde corresponda e idempotencia. Evaluar detección básica de cambios concurrentes mientras siga la demo. |
| Alta | Perfiles simulados y escritura en el navegador | **Verificado en código.** El perfil lo elige el usuario y vuelve a Administradora al recargar. El servidor opcional solo interpreta mensajes. El contenido de las operaciones queda en localStorage, sin responsable individual y sin sincronización. La validación visual y las pruebas de visibilidad no equivalen a autorización. |
| Alta | Cierre y pestaña de QR pueden informar cifras distintas con devoluciones pendientes | **Reproducido.** Una venta de $2.800 anulada con devolución pendiente figura con $2.800 de cobro registrado en QR y $0 de ventas QR en el cierre. Ambas cifras responden a conceptos distintos, pero el cierre no explica la diferencia. El estado pendiente se puede guardar al anular; falta una operación para confirmarlo más tarde. Proponer columnas separadas de ventas vigentes, cobros y devoluciones, con fecha de confirmación. |
| Media | Los movimientos centrales del cierre pueden confundir | **Verificado en código y conciliado con prueba.** Se registra primero un traspaso por el esperado y luego un ajuste por la diferencia. La suma llega al contado. Si el esperado fuera negativo puede verse un traspaso negativo intermedio. Conviene mostrar el contado y explicar la diferencia en el detalle, previa aprobación de cualquier cambio de representación. |
| Media | El alta abreviada del asistente todavía falla | **Reproducido.** «Cargá FERNET BRANCA X 1L» se rechaza en el intérprete local. «Quiero que me cargues este nuevo producto FERNET BRANCA X 1L» abre correctamente el alta con precios requeridos. El plan del modelo se probó previamente con una respuesta simulada; esta auditoría no hizo llamadas en vivo. |
| Media | Listas, fechas y navegación tienen límites de usabilidad | **Verificado en pantalla y código.** El resumen se limita a hoy con la zona horaria del navegador. El total de la venta está al final y los renglones solo se pueden quitar. En móvil las tablas anchas requieren desplazamiento horizontal. Los históricos carecen de filtros. |
| Media | Hay faltantes de trazabilidad antes de incorporar rentabilidad | **Verificado en código.** La venta guarda precios, cantidades y componentes, pero no almacena costo histórico. Un total de compra sin desglose no permite atribuir automáticamente un costo confiable a cada producto. Priorizar captura opcional, costo desconocido explícito y cobertura de costos en los reportes. |
| Media | La venta y la compra no tienen una clave de idempotencia de operación | **Verificado en código.** Vaciar el carrito y cerrar el formulario reduce el riesgo de repetición en la misma pantalla. La aplicación no modela reintentos, ventas simultáneas ni comprobantes duplicados a nivel de persistencia. |

## Propuesta visual y técnica

**Computadora.** Menú lateral plegable con los módulos operativos arriba. En administración, agrupar control de producto y precios, finanzas y gestión. Mantener verde oscuro, superficies claras, contraste legible y estados discretos. Usar nombres y posiciones estables para acciones repetidas.

**Celular.** Priorizar Inicio, Venta y Caja en la navegación del empleado y agrupar acciones secundarias. Usar tarjetas o filas resumidas para historiales, con filtros compactos y acciones táctiles claras. Los formularios largos se dividen solo cuando eso reduce errores o pasos. Los importes se muestran en pesos argentinos.

| Pantalla | Diseño propuesto |
|---|---|
| Inicio de administración | Período arriba y tarjetas seleccionables de ventas, caja y cobros. Ganancia bruta solo con cobertura explícita del costo. Alertas y accesos rápidos con prioridad sobre gráficos |
| Inicio de empleado | Estado y saldo de Caja Local, más botones directos para vender, operar caja, cargar compra, pagar o consultar tickets |
| Venta | Buscador y lector siempre accesibles. Lista editable al centro, con cantidad, bultos y unidad de medida cuando apliquen. Total y cobro fijos a la derecha en computadora o al pie en celular |
| Stock | Búsqueda y filtros juntos, listado compacto de cantidad y precios, y ficha con datos principales primero. Movimientos, costos y configuración avanzada quedan agrupados en secciones |
| Cajas | Selector Administración para Local, Central, Transferencia y QR. Saldo o cobros registrados arriba, historial debajo y acceso al comprobante. Mantener visible la diferencia entre saldo contable del sistema y fondos bancarios |
| Compras y proveedores | Productos y cantidades primero, total único al pie. Mostrar detalles opcionales de costo cuando se soliciten. Cuenta del proveedor como historial de cargos y pagos vinculados |
| Asistente | Una entrada para el pedido, resultados breves, opciones claras para la duda concreta y una tarjeta de revisión antes de confirmar un cambio |

**Separación progresiva.** Extraer primero cantidades, dinero, precios y operaciones a funciones que puedan probarse sin pantalla. Mantener la demo y su formato mientras la interfaz se divide por módulo. Incorporar una capa de persistencia que permita pasar del navegador al servidor de forma controlada. Diseñar desde el comienzo un modelo separado de ventas/renglones/pagos/devoluciones, catálogo/presentaciones, compras, movimientos de inventario, cajas, cuentas de proveedores y auditoría. Usar números en centavos y una precisión explícita para unidades de medida. Una operación confirmada debe grabar todos sus efectos en una transacción con identificador reutilizable ante reintentos. El asistente debe operar por las mismas interfaces validadas y con los mismos permisos. No hace falta elegir un framework para avanzar con la renovación.

## Plan de entrega

| Etapa | Resultado y criterio de aceptación |
|---|---|
| 1. Auditoría | **Completada.** Inventario, punto de recuperación, pruebas y problemas reproducidos. La lógica de la demo se conserva |
| 2. Interfaz y flujo | Navegación plegable, inicio por perfil, estilos, tablas/tarjetas y estados claros. Verificar los ocho casos de regresión y revisar vistas de 390 y 1440 px |
| 3. Ventas y precios | Primero, cantidades en renglón, total fijo, atajos y tickets buscables e imprimibles. Luego, pagos combinados, vuelto, descuentos y devoluciones parciales con reglas aprobadas. Incorporar Intermedio opcional y cambios masivos después de probar umbrales y precios históricos |
| 4. Stock y productos | Ficha, ordenación, mínimos por producto, categorías editables, marca/proveedor y movimientos. Después, importar/exportar con vista previa y evaluar lotes y vencimientos. Comparar inventario antes y después |
| 5. Cajas, compras y proveedores | Mejorar conciliación y devoluciones pendientes, filtros, historial vinculado y exportación. Agregar comprobante duplicado y costos opcionales sin alterar el circuito de total único. Repetir cierres con sobrantes y faltantes, anticipos y cobros mixtos |
| 6. Costos y reportes | Costo histórico, márgenes por lista y reportes de ventas, gastos, inventario y deudas. Diferenciar ingresos registrados de ganancias y mostrar cobertura de costos |
| 7. Asistente | Corregir el alta abreviada, sumar consultas sobre datos reales y luego acciones masivas con vista previa. Fotografías con borrador y datos faltantes marcados. Incorporar voz y archivos según uso |
| 8. Uso compartido | Cuentas, permisos de servidor, transacciones, auditoría, respaldo/restauración y acceso desde distintos dispositivos. Diseñar estas bases desde las primeras etapas. Validar simultaneidad, idempotencia y recuperación antes de habilitar operaciones reales; evaluar PWA después |

## Decisiones para revisar con el negocio

| Decisión | Propuesta inicial |
|---|---|
| Próxima entrega visible | Empezar por la navegación y la pantalla de Venta. Primero presentar la jerarquía de computadora y celular y el ticket editable |
| Descuentos y devoluciones parciales | Definir quién puede descontar, límites y motivos. Decidir cómo se devuelve un pago combinado, desde qué caja y en qué momento se confirma cada medio |
| Cierre y devolución digital | Mostrar cobros, devoluciones confirmadas y pendientes por separado. Acordar cómo distinguir el ajuste del faltante y cuánto historial necesita ver el empleado |
| Intermedio y costo histórico | Activar Intermedio solo en los productos que lo necesiten. Elegir el método de costo para margen y valuación. Mantener como desconocido el costo de compras con total único si no se ingresó desglose |
| Funciones opcionales | Confirmar si se necesitan Clientes, cuenta corriente de clientes, lotes, vencimientos y alertas antes de incorporarlos al trabajo cotidiano |
| Operación real | Decidir alojamiento, responsables y alcance por usuario, recuperación, y qué información puede enviarse al proveedor de IA al interpretar fotos o documentos |

## Repetir los controles

Desde la raíz del repositorio, ejecutar `node tests/regresion.cjs` con Node.js, Playwright y Chromium disponibles. En este entorno se usó Playwright ya instalado y `/usr/bin/chromium`. En otra máquina se puede indicar Chromium mediante `MOSTRADOR_CHROMIUM` o usar el Chromium instalado por Playwright.

La suite abre un servidor de prueba en un puerto local asignado automáticamente y ejecuta cuatro circuitos en dos tamaños de pantalla. **Resultado de la auditoría: 8 de 8 casos aprobados.** Prueba ventas fraccionadas, foco al escanear, combos, anulación, precios por umbral, compras y anticipos, cierre, cobros digitales, asistente local, alta y categorías. También comprueba errores de JavaScript y desborde horizontal del documento. La evaluación en tamaños de pantalla sirve como regresión de interfaz. La prueba con lector físico, dispositivos reales y cuenta de OpenAI en vivo queda pendiente.
