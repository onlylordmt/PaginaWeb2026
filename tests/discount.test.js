const fs = require("fs");
const vm = require("vm");
const path = require("path");

const storePath = path.join(__dirname, "..", "assets", "js", "store-logic.js");
const source = fs.readFileSync(storePath, "utf8");
const cartHtml = fs.readFileSync(path.join(__dirname, "..", "carrito.html"), "utf8");
const catalogHtml = fs.readFileSync(path.join(__dirname, "..", "multitracks.html"), "utf8");
const detailHtml = fs.readFileSync(path.join(__dirname, "..", "track-details.html"), "utf8");
const coursesHtml = fs.readFileSync(path.join(__dirname, "..", "cursos.html"), "utf8");
const paymentRouter = fs.readFileSync(path.join(__dirname, "..", "assets", "js", "payment-router.js"), "utf8");

const storage = new Map();
const elementos = new Map();
let opcionPagoSeleccionada = "other";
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
        querySelector: selector => selector === 'input[name="payment-option"]:checked' ? { value: opcionPagoSeleccionada } : null,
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
assert(deFiesta.gumroadUrl, undefined, "DE FIESTA no conserva enlace de pago directo");
assert(context.LIBRERIA_MULTITRACKS.every(track => !track.gumroadUrl), true,
    "Ningún producto conserva una opción de pago Gumroad");
assert(context.LIBRERIA_MULTITRACKS.every(track => Number.isFinite(track.precio) && track.precio > 0), true,
    "Todos los multitracks disponibles conservan un precio válido");
const paginasYFlujosCompra = fs.readdirSync(path.join(__dirname, ".."))
    .filter(nombre => nombre.endsWith(".html"))
    .map(nombre => fs.readFileSync(path.join(__dirname, "..", nombre), "utf8"));
const scriptsNavegador = fs.readdirSync(path.join(__dirname, "..", "assets", "js"))
    .filter(nombre => nombre.endsWith(".js"))
    .map(nombre => fs.readFileSync(path.join(__dirname, "..", "assets", "js", nombre), "utf8"));
const fuentesCheckout = [...paginasYFlujosCompra, ...scriptsNavegador, paymentRouter].join("\n");
assert(/https?:\/\/(?:www\.)?gumroad\.com|https?:\/\/gum\.co/i.test(fuentesCheckout), false,
    "No queda ningún enlace de checkout Gumroad en páginas ni flujos de compra");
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
assert(cartHtml.includes('value="card-paypal" checked'), true, "Tarjeta/PayPal es la opción inicial");
assert(cartHtml.includes('id="card-payment-whatsapp-link" class="button small cart-card-payment-button"'), true,
    "La opción de tarjeta/PayPal conserva el botón de compra");
assert(detailHtml.includes('id="btn-add-to-cart-action"'), true,
    "La ficha de multitrack conserva el CTA que inicia la compra");
assert(source.includes('btnCarrito.addEventListener("click", () => añadirAlCarritoLocal(track.id'), true,
    "El CTA de cada ficha agrega el producto validado al carrito");
assert(cartHtml.includes(">COMPRAR AHORA</a>"), true, "El botón conserva su etiqueta previa");
assert(cartHtml.includes('target="_blank" rel="noopener noreferrer"'), true,
    "El botón abre WhatsApp en una pestaña protegida");
assert(cartHtml.includes("#8f1830") && cartHtml.includes("#e6bd62") && cartHtml.includes("#14532d"), true,
    "El botón conserva el diseño visual rojo, dorado y verde anterior");
assert(cartHtml.includes('value="gumroad"'), false, "No hay selección de pago directo Gumroad");
assert(cartHtml.includes("cart-gumroad-payments"), false, "No se genera un listado de checkouts Gumroad");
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

let importes = context.calcularTotalesProductoEnCentavos(9.99, true, fechaActiva);
assert(importes.subtotalCentavos, 999, "Subtotal de una unidad en centavos");
assert(importes.descuentoCentavos, 300, "Descuento de una unidad en centavos");
assert(importes.totalCentavos, 699, "Total promocional de una unidad en centavos");
importes = context.calcularTotalesProductoEnCentavos(12, true, fechaActiva);
assert(importes.descuentoCentavos, 360, "Descuento de una unidad de $12 en centavos");
assert(importes.totalCentavos, 840, "Total de una unidad de $12 en centavos");
importes = context.calcularTotalesProductoEnCentavos(12, true, fechaInactiva);
assert(importes.descuentoCentavos, 0, "Sin descuento fuera de vigencia");

let totales = context.calcularTotalesCarrito([
    { id: "alma-mia", cantidad: 2 },
    { id: "alma-mia", qty: 3 }
], true, fechaActiva);
assert(totales.subtotal, 19.99, "El cálculo cuenta una sola compra por producto");
assert(totales.descuento, 6, "El descuento se aplica una vez por producto");
assert(totales.total, 13.99, "Total promocional de una sola unidad");

totales = context.calcularTotalesCarrito([
    { id: "alma-mia", cantidad: 2 }
], true, fechaInactiva);
assert(totales.descuento, 0, "Descuento cero fuera de vigencia");
assert(totales.total, 19.99, "El precio fuera de vigencia sigue limitado a una unidad");

totales = context.calcularTotalesCarrito([
    { id: "hay-libertad-remix", cantidad: 2 },
    { id: "hay-libertad-remix", cantidad: 3 },
    { id: "salvador", cantidad: 4 }
], true, fechaActiva);
assert(totales.subtotal, 23.98, "El carrito cuenta una unidad de cada producto distinto");
assert(totales.descuento, 7.20, "Descuento único por producto distinto");
assert(totales.total, 16.78, "Total mixto con una unidad de cada producto");

totales = context.calcularTotalesCarrito([
    { id: "medley-ii", cantidad: 1 },
    { id: "salvador", cantidad: 1 }
], true, fechaActiva);
assert(totales.subtotal, 35.98, "Subtotal de productos distintos");
assert(totales.descuento, 10.80, "Descuento una vez en cada producto");
assert(totales.total, 25.18, "Total de productos distintos con descuento único");

totales = context.calcularTotalesCarrito([
    { id: "hay-libertad-remix", cantidad: 1 }
], true, fechaInactiva);
assert(totales.descuento, 0, "Promoción fuera de vigencia");
assert(totales.total, 13.99, "Precio fuera de vigencia");

function textoCompleto(nodo) {
    return (nodo.textContent || "") + (nodo.children || []).map(textoCompleto).join("");
}
["other-payment-panel", "payment-method-panel", "manual-payment-summary",
    "manual-summary-products", "manual-summary-method", "manual-summary-subtotal",
    "manual-summary-total", "bolivia-zero-fee", "card-payment-panel",
    "card-payment-whatsapp-link"].forEach(id => {
    elementos.set(id, crearElemento());
});
elementos.set("cart-payment-method", crearElemento());
elementos.get("cart-payment-method").value = "";
storage.set("onlylord_cart", JSON.stringify([
    { id: "alma-mia", cantidad: 2 },
    { id: "alma-mia", quantity: 4 }
]));

const NativeDate = Date;
class FechaFija extends NativeDate {
    constructor(...args) {
        if (args.length) super(...args);
        else super(2026, 11, 1, 12);
    }
}
context.Date = FechaFija;
context.actualizarResumenSolicitudManual();
assert(elementos.get("manual-summary-method").textContent, "Por coordinar", "Método manual sin seleccionar");
assert(elementos.get("manual-summary-subtotal").textContent, "$19.99 USD", "Subtotal del resumen manual");
assert(elementos.get("manual-summary-total").textContent, "$13.99 USD", "Total del resumen manual");
assert(context.obtenerCarrito().length, 1, "El carrito previo elimina los productos duplicados");
assert(JSON.parse(storage.get("onlylord_cart"))[0].cantidad, undefined, "El carrito previo elimina la cantidad del producto");
assert(JSON.parse(storage.get("onlylord_cart"))[0].quantity, undefined, "El carrito previo elimina cantidades alternativas");
assert(textoCompleto(elementos.get("manual-summary-products").children[0]).includes("ALMA MÍA — $19.99 USD($13.99 USD)"), true,
    "El resumen manual muestra el producto sin selector ni multiplicador de cantidad");

class FechaFueraVigencia extends NativeDate {
    constructor(...args) {
        if (args.length) super(...args);
        else super(2026, 11, 8, 12);
    }
}
context.Date = FechaFueraVigencia;
context.actualizarResumenSolicitudManual();
assert(elementos.get("manual-summary-total").textContent, "$19.99 USD", "Total manual original fuera de vigencia");
context.Date = NativeDate;

const mensajeWhatsApp = context.construirResumenCarritoWhatsApp("", fechaActiva);
assert(mensajeWhatsApp.includes("Método de pago: Por coordinar"), true, "Mensaje con método Por coordinar");
assert(mensajeWhatsApp.includes("*ALMA MÍA* — ~$19.99 USD~ ($13.99 USD)"), true, "Línea WhatsApp de producto único");
assert(mensajeWhatsApp.includes("×"), false, "Mensaje WhatsApp sin multiplicador de cantidad");
assert(mensajeWhatsApp.includes("Descuento Black Friday (30%): -$6.00 USD"), true,
    "Mensaje conserva el importe de descuento del resumen");
assert(mensajeWhatsApp.includes("Total a pagar: $13.99 USD"), true, "Mensaje usa el total del resumen");

const mensajeEnlacePago = context.construirResumenCarritoWhatsApp("", fechaActiva, true);
assert(mensajeEnlacePago.startsWith("Estimado equipo de ONLY LORD:"), true,
    "La solicitud de enlace inicia con un saludo formal");
assert(mensajeEnlacePago.includes("Quedo atento al envío del enlace de pago para completar esta compra con tarjeta o PayPal."), true,
    "La solicitud pide formalmente el enlace para tarjeta o PayPal");
assert(mensajeEnlacePago.indexOf("enlace de pago para completar") < mensajeEnlacePago.indexOf("RESUMEN DE MI PEDIDO"), true,
    "La solicitud precede al resumen de compra");
assert(mensajeEnlacePago.includes("• Productos:"), true, "El resumen de enlace enumera los productos");
assert(mensajeEnlacePago.includes("• Totales:"), true, "El resumen de enlace incluye el detalle de totales");
assert(mensajeEnlacePago.includes("*ALMA MÍA* — ~$19.99 USD~ ($13.99 USD)"), true,
    "El enlace incluye producto único y precio dinámico con promoción");
assert(mensajeEnlacePago.includes("Total a pagar: $13.99 USD"), true,
    "El enlace incluye el total calculado con la lógica existente");
const mensajeEnlaceSinOferta = context.construirResumenCarritoWhatsApp("", fechaInactiva, true);
assert(mensajeEnlaceSinOferta.includes("Descuento de oferta (no aplicable en esta fecha)"), false,
    "El resumen sin promoción no incluye una línea de descuento confusa");
assert(mensajeEnlaceSinOferta.includes("Total a pagar: $19.99 USD"), true,
    "El resumen sin promoción conserva el total normal");
const urlEnlacePago = context.construirUrlSolicitudEnlacePago(fechaActiva);
assert(urlEnlacePago.startsWith("https://wa.me/59162276138?text="), true,
    "La URL del botón abre el WhatsApp Business existente");
assert(decodeURIComponent(urlEnlacePago.split("?text=")[1]), mensajeEnlacePago,
    "La URL codifica la solicitud formal y el resumen completo");
opcionPagoSeleccionada = "card-paypal";
context.Date = FechaFija;
context.actualizarResumenSolicitudManual();
assert(elementos.get("card-payment-panel").style.display, "block",
    "El botón de enlace se muestra al seleccionar tarjeta o PayPal");
assert(elementos.get("card-payment-whatsapp-link").href, context.construirUrlSolicitudEnlacePago(),
    "El href del botón se actualiza con el resumen actual del carrito");
assert(elementos.get("other-payment-panel").style.display, "none",
    "Los controles de otros métodos se ocultan al seleccionar tarjeta o PayPal");
opcionPagoSeleccionada = "other";
context.actualizarResumenSolicitudManual();
assert(elementos.get("card-payment-panel").style.display, "none",
    "El panel de tarjeta/PayPal se oculta al elegir otro método");

context.lanzarNotificacionPremium = () => {};
for (const track of context.LIBRERIA_MULTITRACKS) {
    storage.set("onlylord_cart", "[]");
    context.añadirAlCarritoLocal(track.id, track.titulo, "Multitrack Premium", track.precio);
    context.añadirAlCarritoLocal(track.id, track.titulo, "Multitrack Premium", track.precio);
    const carritoAgregado = JSON.parse(storage.get("onlylord_cart"));
    assert(carritoAgregado.length, 1, `${track.titulo}: la ficha agrega el producto al carrito`);
    assert(carritoAgregado[0].id, track.id, `${track.titulo}: el carrito conserva el ID correcto`);
    assert(carritoAgregado[0].cantidad, undefined, `${track.titulo}: el producto se guarda sin cantidad configurable`);
    const solicitud = context.construirResumenCarritoWhatsApp("", fechaInactiva, true);
    assert(solicitud.includes(`*${track.titulo}* — $${track.precio.toFixed(2)} USD`), true,
        `${track.titulo}: la solicitud formal incluye precio sin multiplicador`);
    assert(solicitud.includes("×"), false, `${track.titulo}: la solicitud no incluye cantidad`);
    assert(solicitud.includes(`Total a pagar: $${track.precio.toFixed(2)} USD`), true,
        `${track.titulo}: la solicitud formal incluye el total`);
}

const linkClases = coursesHtml.match(/<a href="(https:\/\/wa\.me\/59162276138\?text=[^"]+)"[^>]*>\s*<i class="fab fa-whatsapp"><\/i>\s*Reservar Clases<\/a>/);
assert(Boolean(linkClases), true, "La reserva de clases conserva un CTA directo a WhatsApp");
assert(linkClases[0].includes('rel="noopener noreferrer"'), true,
    "El CTA de clases abre WhatsApp con aislamiento de pestaña");
const mensajeClases = decodeURIComponent(linkClases[1].split("?text=")[1]);
assert(mensajeClases.includes("Producto/servicio: Clases personalizadas"), true,
    "La solicitud de clases identifica el servicio");
assert(mensajeClases.includes("Precio disponible: No publicado; solicito cotización."), true,
    "La solicitud de clases no inventa un precio");
assert(mensajeClases.includes("Cantidad: 1") && mensajeClases.includes("Total: Por confirmar"), true,
    "La solicitud de clases informa cantidad y total pendiente");
assert(mensajeClases.includes("enlace de pago por tarjeta o PayPal"), true,
    "La solicitud de clases pide el enlace tras acordar la cotización");

console.log("Comprobaciones focalizadas de descuento y checkout: OK");
