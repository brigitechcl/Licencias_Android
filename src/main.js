// Interfaz de Licencias para celular: desbloquear el timbre, generar claves y leerlas
import { App } from "@capacitor/app";
import { Clipboard } from "@capacitor/clipboard";
import { Share } from "@capacitor/share";
import * as formato from "./licencia/formato.js";
import { esTimbre, descifrar } from "./licencia/timbre.js";
import PRODUCTS from "./licencia/productos.js";
import PUBLIC_KEY from "./licencia/clave-publica.js";
import { addDays, periodEnd, daysBetween, formatDate } from "./dates.js";

const $ = id => document.getElementById(id);
// Tiempo sin generar claves tras el cual el timbre se vuelve a bloquear (igual que en el PC)
const LOCK_MS = 30 * 60 * 1000;

let timbre = null;      // archivo del timbre, cifrado, incluido en el APK
let seed = null;        // clave privada abierta; solo en memoria
let lastUse = 0;
let view = "generar";

// ---------- Utilidades ----------

function setStatus(id, text, type = "") {
  $(id).textContent = text;
  $(id).className = "status-text " + type;
}

let toastTimer = null;
function toast(text) {
  $("toast").textContent = text;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").hidden = true; }, 1800);
}

function fillSummary(id, rows) {
  const list = $(id);
  list.replaceChildren();
  rows.forEach(([term, value]) => {
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = term;
    dd.textContent = value;
    list.append(dt, dd);
  });
}

async function copy(text, message) {
  await Clipboard.write({ string: text });
  toast(message);
}

// Botón de ojito para ver u ocultar la contraseña
const EYE_PATHS = '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
function addRevealButton(field) {
  const input = field.querySelector("input");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "reveal";
  const update = shown => {
    input.type = shown ? "text" : "password";
    button.setAttribute("aria-label", shown ? "Ocultar contraseña" : "Mostrar contraseña");
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${EYE_PATHS}${shown ? '<path d="M3 3l18 18"/>' : ""}</svg>`;
  };
  button.addEventListener("click", () => {
    update(input.type === "password");
    input.focus();
  });
  update(false);
  field.append(button);
}
document.querySelectorAll(".password-field").forEach(addRevealButton);

function showView(name) {
  view = name;
  document.querySelectorAll(".view").forEach(section => { section.hidden = section.id !== `view-${name}`; });
  const tab = name === "resultado" ? "generar" : name;
  document.querySelectorAll(".tab").forEach(button => button.classList.toggle("active", button.dataset.view === tab));
  window.scrollTo(0, 0);
}

// ---------- Bloqueo del timbre ----------

function lock() {
  seed?.fill(0);
  seed = null;
  $("password").value = "";
  $("app").hidden = true;
  $("lockScreen").hidden = false;
}

function checkAutoLock() {
  if (seed && Date.now() - lastUse > LOCK_MS) {
    lock();
    setStatus("unlockStatus", "El timbre se bloqueó tras 30 minutos sin uso.");
  }
}

async function loadTimbre() {
  try {
    const response = await fetch("/timbre.brigitech-clave", { cache: "no-store" });
    const file = response.ok ? await response.json() : null;
    if (esTimbre(file) && file.publica === PUBLIC_KEY) return file;
  } catch {
    // Sin timbre: se avisa abajo
  }
  return null;
}

$("unlockForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!timbre) return;
  const password = $("password").value;
  if (!password) return setStatus("unlockStatus", "Escribe la contraseña del timbre.", "error");
  $("unlockButton").disabled = true;
  $("unlockButton").textContent = "Desbloqueando…";
  setStatus("unlockStatus", "");
  try {
    seed = await descifrar(timbre, password);
    lastUse = Date.now();
    $("password").value = "";
    $("lockScreen").hidden = true;
    $("app").hidden = false;
    showView(view === "resultado" ? "generar" : view);
  } catch (error) {
    setStatus("unlockStatus", error.message === "contraseña" ? "La contraseña no es correcta." : "El timbre incluido en la app no es válido.", "error");
  } finally {
    $("unlockButton").disabled = false;
    $("unlockButton").textContent = "Desbloquear";
  }
});

$("lockButton").addEventListener("click", () => {
  lock();
  setStatus("unlockStatus", "Timbre bloqueado.");
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") checkAutoLock();
});
setInterval(checkAutoLock, 30 * 1000);

// ---------- Generar ----------

PRODUCTS.forEach(product => {
  const label = document.createElement("label");
  label.className = "chip";
  const input = document.createElement("input");
  input.type = "radio";
  input.name = "product";
  input.value = product.id;
  label.append(input, product.nombre);
  $("products").append(label);
});

function updateDuration() {
  const start = $("start").value;
  const end = $("end").value;
  if (!start || !end) return $("duration").textContent = "";
  const days = daysBetween(start, end) + 1;
  $("duration").textContent = days > 0
    ? `${days} ${days === 1 ? "día" : "días"}: del ${formatDate(start)} al ${formatDate(end)}, ambos incluidos.`
    : "La fecha de término debe ser igual o posterior a la de inicio.";
}

document.querySelectorAll(".shortcuts .chip").forEach(button => {
  button.addEventListener("click", () => {
    const start = $("start").value || formato.fechaLocal();
    $("start").value = start;
    $("end").value = button.dataset.months
      ? periodEnd(start, Number(button.dataset.months))
      : addDays(start, Number(button.dataset.days) - 1);
    updateDuration();
  });
});
$("start").addEventListener("input", updateDuration);
$("end").addEventListener("input", updateDuration);

function checkMachine() {
  const text = $("machine").value.trim();
  const code = formato.normalizarEquipo(text);
  // Avisa solo cuando ya escribió los 16 caracteres, para no marcar error mientras tipea
  const complete = text.replace(/[\s-]/g, "").length >= 16;
  $("machineCheck").textContent = !text ? "" : code ? "✓ válido" : complete ? "✗ revisa el código" : "";
  $("machineCheck").className = "check " + (code ? "ok" : "error");
  return code;
}
$("machine").addEventListener("input", checkMachine);
$("machine").addEventListener("blur", () => {
  const code = checkMachine();
  if (code) $("machine").value = formato.formatearEquipo(code);
});

function clientMessage(data, productName, key) {
  const trial = data.tipo === "prueba";
  return [
    `Hola, ${data.cliente}:`,
    "",
    `Esta es tu clave de ${trial ? "prueba" : "licencia"} de Brigitech ${productName}, válida desde el ${formatDate(data.inicio)} hasta el ${formatDate(data.vence)}:`,
    "",
    "```" + key + "```",
    "",
    "Para activarla, abre la aplicación, pega la clave en la ventana de licencia y presiona Activar.",
    "",
    "Saludos,",
    "Brigitech"
  ].join("\n");
}

const ERRORS = {
  equipo: "El código de equipo no es válido.",
  cliente: `Escribe el nombre del cliente (máximo ${formato.MAX_CLIENTE} caracteres).`,
  tipo: "Elige si es prueba o pagada.",
  inicio: "La fecha de inicio no es válida.",
  vence: "La fecha de término no es válida.",
  fechas: "La fecha de término debe ser igual o posterior a la de inicio."
};

let message = "";

$("generateForm").addEventListener("submit", event => {
  event.preventDefault();
  checkAutoLock();
  if (!seed) return;
  setStatus("generateStatus", "");
  const product = PRODUCTS.find(item => item.id === document.querySelector('input[name="product"]:checked')?.value);
  if (!product) return setStatus("generateStatus", "Elige la aplicación.", "error");

  const data = {
    producto: product.id,
    equipo: $("machine").value,
    cliente: $("client").value.replace(/\|/g, "/").trim(),
    tipo: document.querySelector('input[name="type"]:checked').value,
    inicio: $("start").value,
    vence: $("end").value,
    emitida: formato.fechaLocal()
  };
  const errors = formato.validarDatos(data);
  if (errors.length) return setStatus("generateStatus", ERRORS[errors[0]] || "Revisa los datos de la licencia.", "error");

  const key = formato.crearClave(data, seed);
  lastUse = Date.now();
  message = clientMessage(data, product.nombre, key);
  fillSummary("resultSummary", [
    ["Aplicación", product.nombre],
    ["Cliente", data.cliente],
    ["Equipo", formato.formatearEquipo(formato.normalizarEquipo(data.equipo))],
    ["Tipo", data.tipo === "prueba" ? "Prueba" : "Pagada"],
    ["Vigencia", `${formatDate(data.inicio)} al ${formatDate(data.vence)}`],
    ["Días", String(daysBetween(data.inicio, data.vence) + 1)]
  ]);
  $("keyOutput").textContent = key;
  showView("resultado");
});

$("shareButton").addEventListener("click", async () => {
  try {
    await Share.share({ text: message, dialogTitle: "Enviar la clave al cliente" });
  } catch (error) {
    // Si se cierra el menú de compartir no es un error; si compartir no está disponible, se copia
    if (!/cancel/i.test(error?.message || "")) await copy(message, "No se pudo compartir. Mensaje copiado.");
  }
});
$("copyMessageButton").addEventListener("click", () => copy(message, "Mensaje copiado"));
$("copyKeyButton").addEventListener("click", () => copy($("keyOutput").textContent, "Clave copiada"));

// Otra clave: se mantienen la app, el tipo y las fechas; cliente y equipo se vacían
$("newButton").addEventListener("click", () => {
  $("client").value = "";
  $("machine").value = "";
  checkMachine();
  showView("generar");
});

// ---------- Leer clave ----------

function describeDates(data) {
  const today = formato.fechaLocal();
  const untilStart = formato.diasEntre(today, data.inicio);
  const left = formato.diasEntre(today, data.vence);
  if (untilStart > 0) return ["warning", `Comienza en ${untilStart} ${untilStart === 1 ? "día" : "días"}`];
  if (left < 0) return ["warning", `Vencida hace ${-left} ${left === -1 ? "día" : "días"}`];
  if (left === 0) return ["ok", "Vigente: vence hoy"];
  return ["ok", `Vigente: ${left === 1 ? "queda 1 día" : `quedan ${left} días`}`];
}

function readKey() {
  const text = $("readInput").value.trim();
  $("readBody").hidden = !text;
  if (!text) return;
  const result = formato.leerClave(text, PUBLIC_KEY);
  const verdict = $("readVerdict");
  verdict.replaceChildren();
  if (!result.datos) {
    verdict.className = "verdict error";
    verdict.textContent = result.error === "contenido"
      ? "La clave está cortada o fue modificada."
      : "No se encontró una clave de Brigitech en el texto.";
    $("readSummary").hidden = true;
    return;
  }
  const data = result.datos;
  const [type, title] = result.ok ? describeDates(data) : ["error", "Firma NO válida"];
  verdict.className = "verdict " + type;
  verdict.textContent = title;
  const detail = document.createElement("small");
  detail.textContent = result.ok
    ? "Firmada con el timbre de Brigitech."
    : "La clave fue modificada o no la firmó el timbre de Brigitech. La app del cliente la rechazará.";
  verdict.append(detail);
  $("readSummary").hidden = false;
  fillSummary("readSummary", [
    ["Aplicación", PRODUCTS.find(item => item.id === data.producto)?.nombre || data.producto],
    ["Cliente", data.cliente],
    ["Equipo", formato.formatearEquipo(data.equipo)],
    ["Tipo", data.tipo === "prueba" ? "Prueba" : "Pagada"],
    ["Inicio", formatDate(data.inicio)],
    ["Término", formatDate(data.vence)],
    ["Emitida", formatDate(data.emitida)]
  ]);
}

$("readInput").addEventListener("input", readKey);
$("pasteButton").addEventListener("click", async () => {
  try {
    const { value } = await Clipboard.read();
    $("readInput").value = value || "";
    readKey();
  } catch {
    toast("No se pudo leer el portapapeles");
  }
});
$("clearButton").addEventListener("click", () => {
  $("readInput").value = "";
  readKey();
});

// ---------- Navegación ----------

document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => showView(tab.dataset.view)));

// Botón Atrás de Android: vuelve al formulario o minimiza la app (sin cerrarla ni bloquearla)
App.addListener("backButton", () => {
  if (!$("app").hidden && view !== "generar") showView("generar");
  else App.minimizeApp();
}).catch(() => {});

// ---------- Inicio ----------

$("start").value = formato.fechaLocal();
$("end").value = periodEnd($("start").value, 1);
updateDuration();

loadTimbre().then(file => {
  timbre = file;
  if (timbre) return;
  $("unlockButton").disabled = true;
  setStatus("unlockStatus", "Esta copia de la app no trae el timbre de Brigitech. Hay que compilarla de nuevo con npm run android:apk en el PC que tiene el timbre.", "error");
});
