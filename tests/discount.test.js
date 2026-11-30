const fs = require("fs");
const vm = require("vm");
const path = require("path");

const storePath = path.join(__dirname, "..", "assets", "js", "store-logic.js");
const source = fs.readFileSync(storePath, "utf8");
const cartHtml = fs.readFileSync(path.join(__dirname, "..", "carrito.html"), "utf8");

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
        setAttribute() {},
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
assert(context.obtenerPrecioPromocional(12, fechaActiva), 12, "Precio justo en $12");
assert(context.obtenerPrecioPromocional(12.01, fechaActiva), 8.41, "Precio por encima de $12");

let totales = context.calcularTotalesCarrito([
    { id: "alma-mia", cantidad: 2 }
], true, fechaActiva);
assert(totales.subtotal, 39.98, "Subtotal de dos unidades de $19.99");
assert(totales.descuento, 12, "Descuento unitario redondeado y aplicado dos veces");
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
assert(totales.descuento, 8.40, "Descuento por unidad elegible");
assert(totales.total, 29.57, "Total mixto con varias unidades");

totales = context.calcularTotalesCarrito([
    { id: "medley-ii", cantidad: 1 },
    { id: "salvador", cantidad: 1 }
], true, fechaActiva);
assert(totales.descuento, 10.80, "Descuento solo al producto elegible");
assert(totales.total, 35.18, "Total no usa 30% del subtotal");

totales = context.calcularTotalesCarrito([
    { id: "salvador", cantidad: 3 }
], true, fechaActiva);
assert(totales.descuento, 0, "Sin productos elegibles");
assert(totales.total, 29.97, "Total sin productos elegibles");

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
context.actualizarResumenSolicitudManual();
assert(elementos.get("manual-summary-total").textContent, "$39.98 USD", "Total manual original fuera de vigencia");
context.Date = NativeDate;

const mensajeWhatsApp = context.construirResumenCarritoWhatsApp("", fechaActiva);
assert(mensajeWhatsApp.includes("Método de pago: Por coordinar"), true, "Mensaje con método Por coordinar");
assert(mensajeWhatsApp.includes("× 2 — ~$39.98 USD~ ($27.98 USD)"), true, "Línea WhatsApp con importe promocional agregado");
assert(mensajeWhatsApp.includes("Descuento Black Friday (30% en productos con precio superior a $12): -$12.00 USD"), true,
    "Mensaje conserva el importe de descuento del resumen");
assert(mensajeWhatsApp.includes("Total a pagar: $27.98 USD"), true, "Mensaje usa el total del resumen");
assert(decodeURIComponent(context.construirEnlaceSolicitudPagoConTarjeta(
    context.LIBRERIA_MULTITRACKS.find(track => track.id === "alma-mia"), 2, fechaActiva
).split("text=")[1]).includes("Total a pagar: $27.98 USD"), true, "Solicitud de pago incluye importe correcto");

console.log("Comprobaciones focalizadas de descuento y checkout: OK");
