const fs = require("fs");
const vm = require("vm");
const path = require("path");

const storePath = path.join(__dirname, "..", "assets", "js", "store-logic.js");
const source = fs.readFileSync(storePath, "utf8");
const cartHtml = fs.readFileSync(path.join(__dirname, "..", "carrito.html"), "utf8");
const catalogHtml = fs.readFileSync(path.join(__dirname, "..", "multitracks.html"), "utf8");
const detailHtml = fs.readFileSync(path.join(__dirname, "..", "track-details.html"), "utf8");

const storage = new Map();
const elementos = new Map();
function crearElemento() {
    return {
        children: [],
        style: {},
        dataset: {},
        textContent: "",
        append(...hijos) { this.children.push(...hijos); },
        appendChild(hijo) { this.children.push(hijo); return hijo; },
        replaceChildren(...hijos) { this.children = hijos; },
        setAttribute(name, value) { this[name] = value; },
        getAttribute(name) { return this[name] || null; },
        addEventListener() {}
    };
}
const context = {
    console,
    Number,
    Math,
    Date,
    setTimeout,
    clearTimeout,
    localStorage: {
        getItem: key => storage.has(key) ? storage.get(key) : null,
        setItem: (key, value) => storage.set(key, String(value)),
        removeItem: key => storage.delete(key)
    },
    document: {
        addEventListener: () => {},
        querySelectorAll: () => [],
        querySelector: selector => selector === 'input[name="payment-option"]:checked' ? { value: "other" } : null,
        getElementById: id => elementos.get(id) || null,
        createElement: () => crearElemento(),
        createTextNode: text => ({ textContent: text }),
        createDocumentFragment: () => crearElemento()
    },
    window: { setTimeout: () => {} },
    navigator: { language: "es" }
};
context.globalThis = context;
vm.createContext(context);
vm.runInContext(source, context, { filename: "store-logic.js" });

function assert(actual, expected, name) {
    if (actual !== expected) throw new Error(`${name}: esperado ${expected}, recibido ${actual}`);
}

const deFiesta = context.LIBRERIA_MULTITRACKS.find(track => track.id === "de-fiesta");
assert(Boolean(deFiesta), true, "DE FIESTA está disponible en el catálogo");
assert(deFiesta.titulo, "DE FIESTA", "Título de DE FIESTA");
assert(deFiesta.artista, "ALEX ZURDO", "Artista de DE FIESTA");
assert(deFiesta.precio, 19.99, "Precio de DE FIESTA");
assert(deFiesta.acorde, "C", "Acorde de DE FIESTA");
assert(deFiesta.tempo, "140 bpm", "Tempo de DE FIESTA");
assert(deFiesta.cantidadTracks, 15, "Cantidad corregida de tracks de DE FIESTA");
assert(deFiesta.pesoTrack, "90 Mb", "Peso por track de DE FIESTA");
assert(deFiesta.distribucion, "Empaquetado .ZIP", "Formato de DE FIESTA");
assert(deFiesta.ytId, "80YtO7VCg60", "Video de YouTube de DE FIESTA");
assert(deFiesta.gumroadUrl, "https://beltsasar.gumroad.com/l/defiestaLord?wanted=true", "Compra Gumroad de DE FIESTA");
assert(JSON.stringify(deFiesta.stems), JSON.stringify([
    "AC", "Bass", "Acordeon", "Arp", "Brass", "Click Track", "Drums Live", "EG",
    "Fx", "Guia", "Lead", "Loop", "Pad", "Piano", "Synth"
]), "Lista exacta de los 15 tracks de DE FIESTA");

const fechaActiva = new Date(2026, 11, 1);
const fechaInactiva = new Date(2026, 11, 8);

assert(context.esPromocionBlackFridayActiva(fechaActiva), true, "Promoción inicia el 1 dic");
assert(context.esPromocionBlackFridayActiva(fechaInactiva), false, "Promoción termina después del 7 dic");
assert(cartHtml.includes("<strong>PAGAR CON OTRO MÉTODO</strong></span></label>"), true,
    "Opción de pago alternativo muestra solo el título");
assert(cartHtml.includes("<small>30% DE DESCUENTO</small>"), false, "Opción de pago no muestra badge de descuento");
assert(cartHtml.includes('<span>Descuento de oferta</span>'), false, "Resumen manual no muestra renglón de descuento");
assert(cartHtml.includes('<span>Subtotal</span>'), true, "Resumen manual conserva el subtotal");
assert(cartHtml.includes('<span>Total a pagar</span>'), true, "Resumen manual conserva el total");
assert(catalogHtml.includes('class="black-friday-banner"'), true, "El banner Black Friday permanece en el catálogo");
assert(catalogHtml.includes("Aprovecha el 30% de descuento en todos los multitracks con precio"), true,
    "El mensaje del catálogo no condiciona la oferta por importe");
assert([cartHtml, catalogHtml, detailHtml].some(html => html.includes("superior a $12")), false,
    "Los textos visibles no conservan el umbral de $12");
assert(context.obtenerPrecioPromocional(9.99, fechaActiva), 6.99, "Producto barato recibe 30% durante la oferta");
assert(context.obtenerPrecioPromocional(12, fechaActiva), 8.4, "Producto de exactamente $12 recibe 30%");
assert(context.obtenerPrecioPromocional(19.99, fechaActiva), 13.99, "Producto de $19.99 recibe 30%");
assert(context.obtenerPrecioPromocional(9.99, fechaInactiva), 9.99, "Producto barato conserva su precio fuera de vigencia");
assert(context.obtenerPrecioPromocional(12, fechaInactiva), 12, "Producto de $12 conserva su precio fuera de vigencia");
assert(context.obtenerPrecioPromocional(19.99, fechaInactiva), 19.99, "Producto de $19.99 conserva su precio fuera de vigencia");
assert(source.includes("precioOriginal <= 12"), false, "La lógica de oferta no impone un mínimo de $12");
assert(source.includes("precioOriginalCentavos <= 1200"), false, "El cálculo unitario no impone un mínimo de $12");

let importes = context.calcularTotalesProductoEnCentavos(9.99, 2, true, fechaActiva);
assert(importes.subtotalCentavos, 1998, "Subtotal barato de dos unidades en centavos");
assert(importes.descuentoCentavos, 600, "Descuento barato por unidad y cantidad en centavos");
assert(importes.totalCentavos, 1398, "Total barato promocional en centavos");
importes = context.calcularTotalesProductoEnCentavos(12, 2, true, fechaActiva);
assert(importes.descuentoCentavos, 720, "Descuento para dos unidades de $12 en centavos");
assert(importes.totalCentavos, 1680, "Total de dos unidades de $12 en centavos");
importes = context.calcularTotalesProductoEnCentavos(12, 2, true, fechaInactiva);
assert(importes.descuentoCentavos, 0, "Sin descuento de $12 fuera de vigencia");

let totales = context.calcularTotalesCarrito([
    { id: "alma-mia", cantidad: 2 }
], true, fechaActiva);
assert(totales.subtotal, 39.98, "Subtotal de dos unidades de $19.99");
assert(totales.descuento, 12, "Descuento unitario redondeado para cada una de dos unidades");
assert(totales.total, 27.98, "Total de dos unidades sin doble descuento");

totales = context.calcularTotalesCarrito([
    { id: "alma-mia", cantidad: 2 }
], true, fechaInactiva);
assert(totales.descuento, 0, "Descuento cero fuera de vigencia para dos unidades");
assert(totales.total, 39.98, "Total original fuera de vigencia");

totales = context.calcularTotalesCarrito([
    { id: "hay-libertad-remix", cantidad: 2 },
    { id: "salvador", cantidad: 1 }
], true, fechaActiva);
assert(totales.subtotal, 37.97, "Subtotal mixto con varias unidades");
assert(totales.descuento, 7.20, "Descuento por unidad en los productos del carrito");
assert(totales.total, 30.77, "Total mixto con varias unidades");

totales = context.calcularTotalesCarrito([
    { id: "medley-ii", cantidad: 1 },
    { id: "salvador", cantidad: 1 }
], true, fechaActiva);
assert(totales.descuento, 13.80, "Descuento por unidad en cada producto del carrito");
assert(totales.total, 32.18, "Total aplica el descuento una sola vez por producto");

totales = context.calcularTotalesCarrito([
    { id: "salvador", cantidad: 3 }
], true, fechaActiva);
assert(totales.descuento, 9, "El producto barato obtiene descuento por cada unidad");
assert(totales.total, 20.97, "Total barato promocional sin descuento doble");

totales = context.calcularTotalesCarrito([
    { id: "hay-libertad-remix", cantidad: 1 }
], true, fechaInactiva);
assert(totales.descuento, 0, "Promoción fuera de vigencia");
assert(totales.total, 13.99, "Precio fuera de vigencia");

function textoCompleto(nodo) {
    return (nodo.textContent || "") + (nodo.children || []).map(textoCompleto).join("");
}
["gumroad-payment-panel", "other-payment-panel", "payment-method-panel", "manual-payment-summary",
    "manual-summary-products", "manual-summary-method", "manual-summary-subtotal",
    "manual-summary-total", "bolivia-zero-fee"].forEach(id => {
    elementos.set(id, crearElemento());
});
elementos.set("cart-payment-method", crearElemento());
elementos.get("cart-payment-method").value = "";
storage.set("onlylord_cart", JSON.stringify([{ id: "alma-mia", cantidad: 2 }]));
elementos.set("cart-gumroad-payments", crearElemento());

const NativeDate = Date;
class FechaFija extends NativeDate {
    constructor(...args) {
        if (args.length) super(...args);
        else super(2026, 11, 1, 12);
    }
}
context.Date = FechaFija;
context.renderizarOpcionesPagoGumroad([{ id: "salvador", cantidad: 2 }]);
let enlacePago = elementos.get("cart-gumroad-payments").children[0].children[1];
const productoDoce = context.LIBRERIA_MULTITRACKS.find(track => track.id === "salvador");
assert(enlacePago.href, productoDoce.gumroadUrl, "Producto barato en oferta redirige a su checkout Gumroad configurado");
assert(enlacePago.textContent, "COMPRAR AHORA", "El botón Gumroad muestra el texto solicitado exactamente");
assert(enlacePago.getAttribute("aria-label"), "Solicitar pago con descuento de SALVADOR en Gumroad",
    "La etiqueta accesible indica checkout Gumroad");
const productosConPagoGumroad = ["alma-mia", "hay-libertad-remix"];
context.renderizarOpcionesPagoGumroad(productosConPagoGumroad.map(id => ({ id, cantidad: 1 })));
productosConPagoGumroad.forEach((id, indice) => {
    const producto = context.LIBRERIA_MULTITRACKS.find(track => track.id === id);
    const enlace = elementos.get("cart-gumroad-payments").children[indice].children[1];
    assert(enlace.href, producto.gumroadUrl, `El enlace de descuento de ${id} conserva su destino Gumroad`);
    assert(enlace.textContent, "COMPRAR AHORA", `El botón Gumroad de ${id} usa el texto solicitado exactamente`);
    assert(enlace.href.includes("wa.me/"), false, `El enlace de descuento de ${id} no abre WhatsApp`);
});
const precioSalvador = productoDoce.precio;
productoDoce.precio = 12;
context.renderizarOpcionesPagoGumroad([{ id: "salvador", cantidad: 1 }]);
enlacePago = elementos.get("cart-gumroad-payments").children[0].children[1];
assert(enlacePago.href, productoDoce.gumroadUrl, "Producto de $12 en oferta conserva su URL Gumroad configurada");
productoDoce.precio = precioSalvador;
context.actualizarResumenSolicitudManual();
assert(elementos.get("manual-summary-method").textContent, "Por coordinar", "Método manual sin seleccionar");
assert(elementos.get("manual-summary-subtotal").textContent, "$39.98 USD", "Subtotal del resumen manual");
assert(elementos.get("manual-summary-total").textContent, "$27.98 USD", "Total del resumen manual");
assert(textoCompleto(elementos.get("manual-summary-products").children[0]).includes("$39.98 USD($27.98 USD)"), true,
    "Línea de producto muestra subtotal y precio promocional para dos unidades");

class FechaFueraVigencia extends NativeDate {
    constructor(...args) {
        if (args.length) super(...args);
        else super(2026, 11, 8, 12);
    }
}
context.Date = FechaFueraVigencia;
context.renderizarOpcionesPagoGumroad([{ id: "salvador", cantidad: 1 }]);
enlacePago = elementos.get("cart-gumroad-payments").children[0].children[1];
assert(enlacePago.href, productoDoce.gumroadUrl, "Fuera de oferta conserva el checkout habitual de Gumroad");
context.actualizarResumenSolicitudManual();
assert(elementos.get("manual-summary-total").textContent, "$39.98 USD", "Total manual original fuera de vigencia");
context.Date = NativeDate;

const mensajeWhatsApp = context.construirResumenCarritoWhatsApp("", fechaActiva);
assert(mensajeWhatsApp.includes("Método de pago: Por coordinar"), true, "Mensaje con método Por coordinar");
assert(mensajeWhatsApp.includes("× 2 — ~$39.98 USD~ ($27.98 USD)"), true, "Línea WhatsApp con importe promocional agregado");
assert(mensajeWhatsApp.includes("Descuento Black Friday (30%): -$12.00 USD"), true,
    "Mensaje conserva el importe de descuento del resumen");
assert(mensajeWhatsApp.includes("Total a pagar: $27.98 USD"), true, "Mensaje usa el total del resumen");

console.log("Comprobaciones focalizadas de descuento y checkout: OK");
