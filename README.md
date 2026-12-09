# Mostrador · Demo de revisión

Abrí `index.html` en el navegador de una computadora. Para probar desde el celular en la misma red Wi-Fi, ejecutá `python3 -m http.server 8000 --bind 0.0.0.0` desde esta carpeta en tu computadora y abrí `http://IP-DE-TU-COMPUTADORA:8000/` en el celular.

## Recorrido de prueba

1. Entrá como **Vendedor** y abrí la Caja Local con $5.000 de cambio. La demo empieza con $150.000 en Caja Central.
2. Vendé 0,5 kg de queso cremoso, una caja de gaseosa y un Combo pasta. Podés encontrar los productos por nombre o usar los códigos ficticios del catálogo. Probá un descuento por producto y otro sobre el total.
3. Hacé ventas aparte con transferencia y QR. Anulá una venta desde el historial e indicá el motivo.
4. Registrá un pago a Distribuidora del Sur desde la Caja Local. Cargá después la compra de mercadería con el total del remito y verificá la cuenta desde el perfil **Administradora**.
5. Cerrá la Caja Local con el efectivo contado. Como administradora, revisá por separado las cajas, las ventas digitales, el historial de descuentos, el stock, los combos y las cuentas de proveedores.
6. En **Asistente**, probá «Cargá FERNET BRANCA X 1L» y seguí las preguntas hasta revisar y confirmar el borrador.

Las aperturas, los cierres, las ventas y las anulaciones muestran una revisión antes de guardar. Desde un ticket podés descargar el comprobante interno en PDF o imprimirlo. En **Proveedores**, abrí una cuenta para filtrar sus movimientos y exportarla.

Para probar un cierre vinculado, registrá primero un empleado simulado en **Sueldos** y elegilo al abrir Caja Local. Si hay un faltante, revisá la incidencia desde Sueldos. Los sueldos y adelantos son registros administrativos de la demo.

El catálogo inicial contiene productos ficticios de las categorías Bebidas, Pastas, Lácteos, Golosinas, Panadería y Fiambres. El historial se genera durante la prueba. Para empezar con los datos iniciales, abrí la demo en un perfil nuevo del navegador o en una ventana privada que permita el almacenamiento local.

## Alcance de la demo

Los perfiles son simulados. Cada navegador conserva su propia copia de los datos y las pestañas abiertas en paralelo pueden sobrescribir cambios. El asistente local interpreta pedidos compatibles y el modo IA requiere configurar el servidor opcional y su clave. Cada venta admite un medio de pago. Las anulaciones son completas.

Para una futura versión comercial, la dirección prevista es mantener un único código base con nombre, logo y colores configurables, módulos y permisos por comercio, datos aislados y posibilidad de suscripciones.

## Regresión

Ejecutá `node tests/regresion.cjs` con Playwright, Chromium y `pdftotext` disponibles. Se usa `pdftotext` para comprobar que los PDF descargados tienen contenido legible.
