const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const { createServer } = require("node:http");
const { join } = require("node:path");
const { chromium } = require("playwright");

const html = readFileSync(join(__dirname, "..", "index.html"));
const server = createServer((request, response) => {
  if (request.url !== "/") {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(html);
});

async function verify(browser, origin, viewport, label, scenario) {
  const page = await browser.newPage(viewport);
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const dialog = page.locator("#modal");
  const button = (name, scope = page) => scope.getByRole("button", { name, exact: true });
  const review = page.locator("#operationReview");
  const execute = () => button("Ejecutar operación",review).click();
  const click = async (name, scope) => {
    await button(name, scope).click();
    if(["Confirmar apertura","Confirmar cierre","Confirmar venta","Confirmar anulación"].includes(name)&&await review.isVisible())await execute();
  };
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("mostrador-demo-v1")));
  const field = (name, scope = dialog) => scope.locator(`[name="${name}"]`);
  async function open(amount) {
    await click("Abrir caja");
    await field("change").fill(amount);
    await click("Confirmar apertura", dialog);
  }
  async function add({ id, count = "1", pack = "unit", measured }) {
    const form = page.locator("#addItem");
    await field("item", form).selectOption(id);
    if(await field("pack", form).isVisible())await field("pack", form).selectOption(pack);
    else assert.equal(pack,"unit");
    await field("qty", form).fill(count);
    if (measured) await field("measuredQty", form).fill(measured);
    await click("Agregar al ticket");
  }
  async function checkout(method, warning) {
    await field("method", page.locator("#checkout")).selectOption(method);
    await click("Confirmar venta");
    await dialog.getByRole("heading", { name: "Ticket de venta" }).waitFor();
    if (warning) await dialog.getByText(warning).waitFor();
    await click("Cerrar", dialog);
  }
  try {
    await page.goto(origin);
    await scenario({ page, dialog, button, click, read, field, open, add, checkout, review, execute });
    assert.deepEqual(errors, []);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log(`✓ ${label}`);
  } finally {
    await page.close();
  }
}

const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const desktop = { viewport: { width: 1440, height: 900 } };
const product = (state, id) => state.products.find(entry => entry.id === id);
const balance = (state, box) => state.ledger.filter(row => row.box === box).reduce((sum, row) => sum + row.amount, 0);

async function sales({ page, dialog, click, field, open, add, read, checkout }) {
  await page.locator("#profile").selectOption("seller");
  assert.deepEqual(await page.locator("#nav button").evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-label"))), ["Inicio", "Ventas", "Cajas", "Compras"]);
  await open("100");
  await click("Ventas");
  const form = page.locator("#addItem");
  await field("saleSearch", form).fill("quesó");
  assert.equal(await field("item", form).inputValue(), "p4");
  await field("barcode", form).fill("779000004");
  await field("barcode", form).press("Enter");
  assert.equal(await field("qty", form).evaluate(input => input === document.activeElement), true);
  await field("qty", form).fill("0,5");
  await field("measuredQty", form).fill("0,35");
  await click("Agregar al ticket");
  await checkout("Efectivo");
  let state = await read();
  assert.equal(state.sales[0].amount, 490000);
  assert.equal(state.sales[0].lines[0].pieces, 0.5);
  assert.equal(product(state, "p4").stock, 7.65);
  await add({ id: "c1", count: "6" });
  await checkout("QR", /Stock negativo.*Salsa/);
  state = await read();
  assert.equal(product(state, "p2").stock, 12);
  assert.equal(product(state, "p3").stock, -1);
  await page.getByRole("row").filter({ hasText: "QR" }).getByRole("button", { name: "Anular" }).click();
  await field("reason").fill("   ");
  await click("Confirmar anulación", dialog);
  await dialog.getByText("Ingresá el motivo de la anulación.").waitFor();
  await field("reason").fill("Devolución de prueba");
  await field("refund").selectOption("Confirmada");
  await click("Confirmar anulación", dialog);
  state = await read();
  assert.equal(product(state, "p2").stock, 24);
  assert.equal(product(state, "p3").stock, 5);
  assert.equal(state.sales[1].void.by, "Vendedor");
  assert.equal(state.sales[1].void.refund, "Confirmada");
  await page.getByRole("row").filter({ hasText: "Efectivo" }).getByRole("button", { name: "Anular" }).click();
  await field("reason").fill("Devolución en efectivo de prueba");
  await click("Confirmar anulación", dialog);
  state = await read();
  assert.equal(product(state, "p4").stock, 8);
  assert.equal(balance(state, "local"), 10000);
  assert.equal(state.sales[0].amount, 490000);
  await click("Cajas");
  assert.equal(await page.getByRole("button", { name: "Caja Central", exact: true }).count(), 0);
  await page.getByRole("heading", { name: "Movimientos de caja" }).waitFor();
}

async function pricing({ page, dialog, button, click, field, open, add, read, checkout }) {
  await click("Stock");
  await page.locator("#stockCategory").selectOption("bebidas");
  const row = page.locator("#stockRows").getByRole("row").filter({ hasText: "Gaseosa" });
  await click("Editar", row);
  await field("wholesaleFrom").fill("7");
  await click("Guardar producto", dialog);
  await click("Inicio");
  await open("0");
  await click("Ventas");
  await add({ id: "p1", pack: "pack" });
  assert.match(await page.getByRole("row").filter({ hasText: "Caja de" }).innerText(), /Minorista/);
  await add({ id: "p1" });
  const cartRows = page.getByRole("row").filter({ hasText: "Gaseosa" });
  for (const text of await cartRows.allTextContents()) assert.match(text, /Mayorista/);
  await button("Quitar").last().click();
  assert.match(await cartRows.first().innerText(), /Minorista/);
  await add({ id: "p1" });
  await checkout("Transferencia");
  const state = await read();
  assert.equal(state.sales[0].amount, 1680000);
  assert.equal(product(state, "p1").stock, 29);
  await page.reload();
  assert.equal((await read()).sales.length, 1);
}

async function cashAndSuppliers({ page, dialog, click, field, open, add, read, checkout }) {
  await page.locator("#profile").selectOption("seller");
  await open("100");
  await click("Pago a proveedor");
  await field("amount").fill("30");
  await click("Guardar movimiento", dialog);
  let state = await read();
  assert.equal(state.accounts[0].amount, -3000);
  assert.equal(state.ledger.find(row => row.ref === state.accounts[0].ref).amount, -3000);
  await click("Cargar compra");
  await field("pack").selectOption("bulk");
  await field("qty").fill("2");
  await field("invoiceTotal").fill("45,50");
  await click("Confirmar compra", dialog);
  state = await read();
  assert.equal(product(state, "p1").stock, 48);
  assert.equal(state.accounts[1].amount, 4550);
  assert.equal(balance(state, "local"), 7000);
  assert.equal(balance(state, "central"), 14990000);
  await click("Ventas");
  await add({ id: "p4", measured: "0,1" });
  await checkout("Transferencia");
  await add({ id: "p4", measured: "0,1" });
  await checkout("QR");
  await click("Cajas");
  await click("Cerrar caja");
  await field("counted").fill("68");
  await click("Confirmar cierre", dialog);
  await dialog.getByText("Ingresá un motivo para el faltante o sobrante.").waitFor();
  await field("reason").fill("Diferencia de prueba");
  await click("Confirmar cierre", dialog);
  state = await read();
  assert.equal(state.closes[0].diff, -200);
  assert.equal(state.closes[0].amounts.Transferencia, 140000);
  assert.equal(state.closes[0].amounts.QR, 140000);
  assert.equal(balance(state, "central"), 14996800);
  assert.equal(balance(state, "local"), 0);
  await page.getByText("Efectivo entregado a Caja Central", { exact: true }).waitFor();
  await page.locator("#profile").selectOption("admin");
  await click("Cajas");
  await click("Transferencia");
  await page.getByRole("heading", { name: "Movimientos de Transferencia" }).waitFor();
  await click("QR");
  await page.getByRole("heading", { name: "Movimientos de QR" }).waitFor();
}

async function assistant({ page, dialog, click, field, read }) {
  await click("Asistente");
  const request = field("request", page.locator("#assistantForm"));
  await request.fill("Stock de queso cremoso");
  await click("Consultar");
  const result = page.locator("#assistantResult");
  await result.getByText(/8 kg/).waitFor();
  await request.fill("Subí 10 pesos al queso cremoso en la lista mayorista");
  await click("Consultar");
  await result.getByText(/12.500.*12.510/).waitFor();
  assert.equal(await read(), null);
  await click("Confirmar cambio");
  assert.equal(product(await read(), "p4").wholesale, 1251000);
  await request.fill("Subí 10 % el precio minorista de queso cremoso");
  await click("Consultar");
  await result.getByText(/14.000.*15.400/).waitFor();
  await click("Cancelar");
  assert.equal(product(await read(), "p4").retail, 1400000);
  await request.fill("Cargá FERNET BRANCA X 1L");
  await click("Consultar");
  await click("Completar precios");
  assert.equal(await field("name").inputValue(), "FERNET BRANCA X 1L");
  await field("category").selectOption("bebidas");
  await field("retail").fill("15000");
  await field("wholesale").fill("12000");
  await click("Guardar producto", dialog);
  await result.getByText(/quedó guardado/).waitFor();
  const saved = (await read()).products.find(row => row.name === "FERNET BRANCA X 1L");
  assert.equal(saved.category, "bebidas");
  assert.equal(saved.wholesale, 1200000);
  await request.fill("Cargá el producto FERNET BRANCA X 1L");
  await click("Consultar");
  await result.getByText(/Ya existe/).waitFor();
}

async function editableDiscounts({ page, dialog, button, click, field, open, add, read }) {
  await click("Stock");
  await click("Editar", page.locator("#stockRows").getByRole("row").filter({hasText:"Gaseosa"}));
  await field("wholesaleFrom").fill("3");
  await click("Guardar producto", dialog);
  await page.locator("#profile").selectOption("seller");
  await open("100");
  await click("Ventas");
  const form=page.locator("#addItem");
  await field("saleSearch",form).fill("gaseosa");
  await field("saleSearch",form).press("Enter");
  await field("qty",form).fill("2");
  await click("Agregar al ticket");
  assert.equal(await field("saleSearch",form).evaluate(input=>input===document.activeElement),true);
  await field("barcode",form).fill("779000004");
  await field("barcode",form).press("Enter");
  assert.equal(await field("qty",form).evaluate(input=>input===document.activeElement),true);
  await field("qty",form).fill("0,5");
  await field("measuredQty",form).fill("0,35");
  await click("Agregar al ticket");
  assert.equal(await field("barcode",form).evaluate(input=>input===document.activeElement),true);
  const cola=page.locator("#cartRows").getByRole("row").filter({hasText:"Gaseosa"});
  const queso=page.locator("#cartRows").getByRole("row").filter({hasText:"Queso"});
  const quantity=cola.getByRole("textbox",{name:/Cantidad de Gaseosa/});
  await quantity.fill("3");
  await quantity.press("Enter");
  assert.match(await cola.innerText(),/Mayorista/);
  await quantity.fill("2");
  await quantity.press("Enter");
  assert.match(await cola.innerText(),/Minorista/);
  await quantity.fill("3");
  await quantity.press("Enter");
  await queso.getByRole("textbox",{name:/Piezas de Queso/}).fill("0,75");
  await queso.getByRole("textbox",{name:/Piezas de Queso/}).press("Enter");
  await click("Descuento",cola);
  await field("mode").selectOption("fixed");
  await field("value").fill("9000");
  await click("Aplicar descuento",dialog);
  await dialog.getByText("El descuento no puede superar el importe a descontar.").waitFor();
  await field("mode").selectOption("percent");
  await field("value").fill("10");
  await click("Aplicar descuento",dialog);
  await click("Descuento",queso);
  await field("mode").selectOption("fixed");
  await field("value").fill("400");
  await click("Aplicar descuento",dialog);
  await click("Descuento del ticket");
  await field("mode").selectOption("percent");
  await field("value").fill("20");
  await click("Aplicar descuento",dialog);
  await click("Editar descuento del ticket");
  await field("mode").selectOption("fixed");
  await field("value").fill("6000");
  await click("Aplicar descuento",dialog);
  await quantity.fill("1");
  await quantity.press("Enter");
  // $2.520 + $4.500 still covers $6.000. Lowering the weight makes it invalid.
  const weight=queso.getByRole("textbox",{name:/kg en total de Queso/});
  await weight.fill("0,1");
  await weight.press("Enter");
  assert.equal(await button("Confirmar venta").isDisabled(),true);
  await quantity.fill("3");
  await quantity.press("Enter");
  await weight.fill("0,35");
  await weight.press("Enter");
  await click("Editar descuento del ticket");
  await field("value").fill("480");
  await click("Aplicar descuento",dialog);
  await page.locator("#checkout").evaluate(checkout=>{
    checkout.requestSubmit();
    checkout.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
    document.querySelector("#checkout").requestSubmit();
  });
  await page.locator("#operationReview").getByRole("button",{name:"Ejecutar operación"}).click();
  await dialog.getByRole("heading",{name:"Ticket de venta"}).waitFor();
  const first=await read();
  assert.equal(first.sales.length,1);
  const sale=first.sales[0];
  assert.equal(sale.subtotal,1210000);
  assert.equal(sale.discount,160000);
  assert.equal(sale.amount,1050000);
  assert.equal(sale.lines.reduce((sum,line)=>sum+line.chargedAmount,0),sale.amount);
  assert.equal(sale.lines[1].qty,0.35);
  assert.equal(sale.lines[1].pieces,0.75);
  assert.deepEqual(sale.discounts.map(row=>row.amount),[72000,40000,48000]);
  assert.ok(sale.discounts.every(row=>row.date&&row.actor.id==="demo-seller"));
  assert.equal(product(first,"p1").wholesale,240000);
  await click("Cerrar",dialog);
  assert.equal(await page.getByText("Registro de descuentos",{exact:true}).count(),0);
  await click("Anular");
  await field("reason").fill("Devolución de venta con descuento");
  await click("Confirmar anulación",dialog);
  const refunded=await read();
  assert.equal(refunded.ledger.find(row=>row.label.startsWith("Reversión")).amount,-sale.amount);
  assert.equal(product(refunded,"p4").stock,8);
  await page.locator("#profile").selectOption("admin");
  await click("Ventas");
  await page.getByText("Registro de descuentos",{exact:true}).click();
  await page.getByText("Vendedor (demo)",{exact:true}).first().waitFor();
  await page.locator("#ticketQuery").fill(sale.id.slice(0,8));
  assert.equal(await page.locator("#ticketRows tbody tr").count(),1);
  await page.locator("#ticketStatus").selectOption("valid");
  await page.locator("#ticketRows").getByText("No hay tickets para esta búsqueda.").waitFor();
}

async function digitalRefund({ page, dialog, click, field, open, add, checkout, read }) {
  await page.locator("#profile").selectOption("seller");
  await open("100");
  await click("Ventas");
  await add({id:"p1"});
  await checkout("QR");
  await click("Anular");
  await field("reason").fill("Devolución pendiente de prueba");
  await click("Confirmar anulación",dialog);
  await click("Cajas");
  await click("Cerrar caja");
  await field("counted").fill("102");
  await field("reason").fill("Sobrante en efectivo");
  await click("Confirmar cierre",dialog);
  let state=await read();
  const close=state.closes[0];
  assert.equal(close.diff,200);
  assert.equal(close.digital.QR.sales,0);
  assert.equal(close.digital.QR.charges,280000);
  assert.equal(close.digital.QR.pending,280000);
  assert.equal(close.digital.QR.net,280000);
  assert.equal(balance(state,"central"),15000200);
  await page.locator("#profile").selectOption("admin");
  await click("Cajas");
  await click("Ver cierre");
  await dialog.getByText("Efectivo contado y traspasado",{exact:true}).waitFor();
  await dialog.getByRole("heading",{name:"QR al cierre",exact:true}).waitFor();
  await click("Cerrar",dialog);
  await click("QR");
  await click("Confirmar devolución");
  await click("Registrar devolución confirmada",dialog);
  state=await read();
  assert.equal(state.sales[0].void.refund,"Confirmada");
  assert.ok(state.sales[0].void.refundConfirmedAt);
  assert.equal(state.sales[0].void.refundConfirmedBy.id,"demo-admin");
  assert.equal(state.closes[0].digital.QR.pending,280000);
  assert.equal(balance(state,"central"),15000200);
  await page.getByRole("row").filter({hasText:"Devolución confirmada"}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Confirmar devolución",exact:true}).count(),0);
}

async function operationsAndDocuments({ page, dialog, button, click, field, read, add, review, execute }) {
  const shot = async name => {
    if (process.env.MOSTRADOR_CAPTURAS) {
      if(name!=="compra-peso"&&name!=="revision-venta")await page.evaluate(()=>window.scrollTo(0,0));
      await page.screenshot({path:join(process.env.MOSTRADOR_CAPTURAS,`${name}-${page.viewportSize().width}.png`)});
    }
  };
  async function checkDocument(name, filename, expected) {
    const download = page.waitForEvent("download");
    await click(name);
    const result = await download;
    assert.match(result.suggestedFilename(), filename);
    if(process.env.MOSTRADOR_CAPTURAS){
      await result.saveAs(join(process.env.MOSTRADOR_CAPTURAS,`${result.suggestedFilename().replace(".pdf","")}-${page.viewportSize().width}.pdf`));
    }
    const path = await result.path();
    assert.ok(readFileSync(path).subarray(0,8).equals(Buffer.from("%PDF-1.4")));
    const parsed = require("node:child_process").execFileSync("pdftotext",[path,"-"],{encoding:"utf8"});
    assert.match(parsed,expected);
  }
  await click("Sueldos");
  await click("Registrar empleado");
  await field("name").fill("Sol de prueba");
  await field("salary").fill("250000");
  await click("Guardar empleado",dialog);
  let state = await read();
  const employee = state.employees[0];
  await click("Registrar concepto");
  await field("amount").fill("5000");
  await click("Guardar concepto",dialog);
  await click("Registrar concepto");
  await field("kind").selectOption("payment");
  await field("amount").fill("245000");
  await click("Guardar concepto",dialog);

  await page.locator("#profile").selectOption("seller");
  assert.equal(await button("Sueldos").count(),0);
  await click("Abrir caja");
  await field("change").fill("100");
  await field("employee").selectOption(employee.id);
  await button("Confirmar apertura",dialog).click();
  assert.equal((await read()).session,null);
  await click("Volver",review);
  assert.equal(await field("change").inputValue(),"100");
  assert.equal(await field("employee").inputValue(),employee.id);
  await button("Confirmar apertura",dialog).click();
  await execute();

  await click("Ventas");
  await add({id:"p1"});
  await button("Confirmar venta").click();
  await shot("revision-venta");
  assert.equal((await read()).sales.length,0);
  await click("Volver",review);
  await page.locator("#cartRows").getByText("Gaseosa cola Florero 3 L",{exact:true}).waitFor();
  await button("Confirmar venta").click();
  await execute();
  await checkDocument("Descargar PDF",/^ticket-.*\.pdf$/, /COMPROBANTE INTERNO NO FISCAL[\s\S]*Gaseosa cola/);
  await click("Cerrar",dialog);
  await click("Anular");
  await field("reason").fill("Prueba de devolución");
  await button("Confirmar anulación",dialog).click();
  assert.equal((await read()).sales[0].void,undefined);
  await click("Volver",review);
  assert.equal(await field("reason").inputValue(),"Prueba de devolución");
  await button("Confirmar anulación",dialog).click();
  await execute();
  await page.getByRole("row").filter({hasText:"Anulada"}).getByRole("button",{name:"Ticket"}).click();
  await checkDocument("Descargar PDF",/^ticket-.*\.pdf$/, /ANULADA/);
  await click("Cerrar",dialog);

  await click("Compras");
  await click("Cargar compra");
  await field("product").selectOption("p4");
  await field("qty").fill("4");
  await field("actual").fill("16,850");
  await field("invoiceTotal").fill("110000");
  await field("ref").fill("REM-423");
  await shot("compra-peso");
  await click("Confirmar compra",dialog);
  state=await read();
  assert.equal(product(state,"p4").stock,24.85);
  assert.equal(state.purchases[0].items[0].qty,4);
  assert.equal(state.purchases[0].items[0].units,16.85);
  await click("Cajas");
  await click("Cerrar caja");
  await field("counted").fill("80");
  await field("reason").fill("Conteo de prueba");
  await button("Confirmar cierre",dialog).click();
  assert.equal((await read()).closes.length,0);
  await click("Volver",review);
  assert.equal(await field("counted").inputValue(),"80");
  await button("Confirmar cierre",dialog).click();
  await execute();

  await page.locator("#profile").selectOption("admin");
  await click("Sueldos");
  await click("Revisar faltante");
  await field("note").fill("Revisión sin descuento salarial");
  await click("Guardar observación",dialog);
  await shot("sueldos");
  state=await read();
  assert.equal(state.closes[0].employeeId,employee.id);
  assert.equal(state.closes[0].diff,-2000);
  assert.equal(state.closes[0].incidentNotes.length,1);
  assert.equal(state.salaryRecords.length,2);

  await click("Proveedores");
  await click("Ver cuenta",page.getByRole("row").filter({hasText:"Distribuidora del Sur"}));
  await click("Registrar pago");
  await field("amount").fill("1000");
  await field("note").fill("PAGO-423");
  await click("Guardar movimiento",dialog);
  assert.match(await page.locator("#accountRows").innerText(),/109\.000,00/);
  await field("kind",page.locator("#accountFilters")).selectOption("Pago");
  await field("query",page.locator("#accountFilters")).fill("PAGO-423");
  assert.match(await page.locator("#accountRows").innerText(),/109\.000,00/);
  assert.doesNotMatch(await page.locator("#accountRows").innerText(),/REM-423/);
  await checkDocument("Descargar estado de cuenta PDF",/^estado-de-cuenta\.pdf$/, /PAGO-423/);
  await shot("estado-cuenta");
  await field("from",page.locator("#accountFilters")).fill("2099-01-01");
  assert.match(await page.locator("#accountRows").innerText(),/Saldo inicial del período:.*109\.000,00/);
  assert.doesNotMatch(await page.locator("#accountRows").innerText(),/PAGO-423/);

  await click("Stock");
  await click("Marcas");
  await click("Nueva marca",dialog);
  await field("name").fill("Lácteos de prueba");
  await click("Guardar marca",dialog);
  const brand=(await read()).brands[0];
  await click("Editar",page.locator("#stockRows").getByRole("row").filter({hasText:"Queso cremoso"}));
  await field("brandId").selectOption(brand.id);
  await click("Guardar producto",dialog);
  await page.locator("#stockCategory").selectOption("lacteos");
  await page.locator("#stockBrand").selectOption(brand.id);
  await page.locator("#stockSearch").fill("lacteos de prueba");
  assert.match(await page.locator("#stockRows").innerText(),/Queso cremoso/);
  await shot("stock-marcas");
  await click("Marcas");
  await click("Nueva marca",dialog);
  await field("name").fill("LACTEOS DE PRUEBA");
  await click("Guardar marca",dialog);
  await dialog.getByText("Ya existe una marca con ese nombre.").waitFor();
  await click("Cerrar",dialog);
  await click("Marcas");
  await click("Editar marca",dialog);
  await field("active").selectOption("no");
  await click("Guardar marca",dialog);
  state=await read();
  assert.equal(state.brands[0].active,false);
  assert.equal(product(state,"p4").brandId,brand.id);
}

(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}/`;
  let browser;
  try {
    const executablePath = process.env.MOSTRADOR_CHROMIUM ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
    browser = await chromium.launch({ executablePath });
    for (const [device, viewport] of [["Celular", mobile], ["Computadora", desktop]]) {
      for (const [name, scenario] of [
        ["ventas, roles, códigos, peso, combos y anulaciones", sales],
        ["umbral mayorista entre presentaciones y persistencia", pricing],
        ["caja, anticipos, compras y cobros digitales", cashAndSuppliers],
        ["asistente local, confirmaciones y categorías", assistant],
        ["edición, escaneo, descuentos y cobro único", editableDiscounts],
        ["devolución digital posterior y cierre con sobrante", digitalRefund],
        ["revisión, PDFs, marcas, compras por medida, proveedores y sueldos", operationsAndDocuments],
      ]) await verify(browser, origin, viewport, `${device} · ${name}`, scenario);
    }
  } finally {
    try {
      await browser?.close();
    } finally {
      server.close();
    }
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
