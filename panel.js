import { claveApi, configurado, correoEquipo, urlPostulaciones } from './firebase-config.js';

const $ = (id) => document.getElementById(id);
const entrada = $('entrada');
const clave = $('clave');
const lista = $('lista');
const SESION = 'penguin-panel';
let sesion = sessionStorage.getItem(SESION);
let postulaciones = [];

class SesionVencida extends Error {}

function mostrarEntrada(texto = '') {
  sesion = null;
  sessionStorage.removeItem(SESION);
  postulaciones = [];
  lista.replaceChildren();
  $('resumen').textContent = '';
  if ($('borrar').open) $('borrar').close('no');
  if ($('ficha').open) $('ficha').close();
  $('ficha-respuestas').replaceChildren();
  $('panel').hidden = $('salir').hidden = true;
  entrada.hidden = false;
  $('fallo-entrada').textContent = texto;
  clave.focus();
}

async function pedir(url, opciones = {}) {
  const respuesta = await fetch(url, {
    ...opciones,
    headers: { Authorization: `Bearer ${sesion}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
  });
  if (respuesta.status === 401 || respuesta.status === 403) throw new SesionVencida();
  if (!respuesta.ok) throw new Error(`Firestore respondió ${respuesta.status}`);
  return respuesta.json();
}

// Ejecuta una acción y muestra el error donde se pueda leer.
async function intentar(accion, texto) {
  $('fallo-panel').textContent = '';
  try {
    await accion();
    return true;
  } catch (error) {
    if (error instanceof SesionVencida) mostrarEntrada('La sesión venció. Vuelve a escribir la contraseña.');
    else {
      console.error(error);
      $('fallo-panel').textContent = texto;
    }
    return false;
  }
}

async function cargar() {
  const todas = [];
  let pagina = '';
  do {
    const datos = await pedir(`${urlPostulaciones}?pageSize=300&pageToken=${encodeURIComponent(pagina)}`);
    for (const doc of datos.documents ?? []) {
      const p = { id: doc.name.split('/').pop(), fecha: new Date(doc.createTime) };
      for (const [campo, valor] of Object.entries(doc.fields)) p[campo] = valor.stringValue ?? '';
      todas.push(p);
    }
    pagina = datos.nextPageToken ?? '';
  } while (pagina);
  postulaciones = todas.sort((a, b) => b.fecha - a.fecha);
}

// Todo lo que escribió la persona entra como texto, nunca como HTML.
function crear(etiqueta, clase, texto) {
  const nodo = document.createElement(etiqueta);
  if (clase) nodo.className = clase;
  if (texto) nodo.textContent = texto;
  return nodo;
}

const formatoFecha = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeStyle: 'short' });
const NOMBRES = { pendiente: 'Pendiente', aceptada: 'Aceptada', rechazada: 'Rechazada' };

function crearEnlace(texto) {
  const esWeb = /^https?:\/\//i.test(texto) && URL.canParse(texto);
  const enlace = crear(esWeb ? 'a' : 'span', '', texto);
  if (esWeb) Object.assign(enlace, { href: texto, target: '_blank', rel: 'noopener noreferrer nofollow' });
  return enlace;
}

// Las mismas preguntas y el mismo orden que en postular.html.
const PREGUNTAS = {
  discord: 'Usuario de Discord',
  minecraft: 'Nombre en Minecraft',
  edad: 'Edad',
  puesto: '¿Qué te gustaría hacer?',
  motivo: 'Cuéntanos de ti',
  enlace: 'Enlace a tus trabajos o canal (opcional)',
};

function verFormulario(p) {
  $('ficha-titulo').textContent = `Postulación de ${p.discord}`;
  $('ficha-fecha').textContent = `${NOMBRES[p.estado]}. Enviada el ${formatoFecha.format(p.fecha)}.`;
  $('ficha-respuestas').replaceChildren(...Object.entries(PREGUNTAS).map(([campo, pregunta]) => {
    const grupo = crear('div');
    const respuesta = crear('dd', p[campo] ? '' : 'vacia');
    respuesta.append(p[campo] ? crearEnlace(p[campo]) : 'Sin respuesta');
    grupo.append(crear('dt', '', pregunta), respuesta);
    return grupo;
  }));
  $('ficha').showModal();
  $('ficha').scrollTop = 0;
}

function tarjeta(p) {
  const li = crear('li', 'postulacion');
  const cabeza = crear('div', 'cabeza');
  cabeza.append(crear('h2', '', p.discord), crear('span', `estado ${p.estado}`, NOMBRES[p.estado]));
  li.append(cabeza, crear('p', 'puesto', p.puesto));
  li.append(crear('p', 'datos', `Minecraft: ${p.minecraft}. Edad: ${p.edad}. Enviada el ${formatoFecha.format(p.fecha)}.`));
  li.append(crear('p', 'motivo', p.motivo));
  if (p.enlace) {
    const linea = crear('p', 'enlace');
    linea.append(crearEnlace(p.enlace));
    li.append(linea);
  }
  const acciones = crear('div', 'botones');
  const agregar = (texto, accion) => {
    const b = crear('button', 'boton suave', texto);
    b.type = 'button';
    b.setAttribute('aria-label', `${texto}: ${p.discord}`);
    b.addEventListener('click', accion);
    acciones.append(b);
  };
  agregar('Ver formulario', () => verFormulario(p));
  if (p.estado !== 'aceptada') agregar('Aceptar', () => cambiarEstado(p, 'aceptada', acciones));
  if (p.estado !== 'rechazada') agregar('Rechazar', () => cambiarEstado(p, 'rechazada', acciones));
  if (p.estado !== 'pendiente') agregar('Volver a pendiente', () => cambiarEstado(p, 'pendiente', acciones));
  agregar('Borrar', () => borrar(p, acciones));
  li.append(acciones);
  return li;
}

function dibujar(aviso = '') {
  const filtro = document.querySelector('[name=filtro]:checked').value;
  const visibles = postulaciones.filter((p) => !filtro || p.estado === filtro);
  for (const radio of document.querySelectorAll('[name=filtro]')) {
    const total = postulaciones.filter((p) => !radio.value || p.estado === radio.value).length;
    const nombre = { pendiente: 'Pendientes', aceptada: 'Aceptadas', rechazada: 'Rechazadas' }[radio.value] ?? 'Todas';
    radio.nextElementSibling.textContent = `${nombre} (${total})`;
  }
  lista.replaceChildren(...visibles.map(tarjeta));
  const vacio = postulaciones.length ? 'No hay postulaciones en esta lista.' : 'Todavía no llegó ninguna postulación.';
  $('resumen').textContent = aviso || (visibles.length ? '' : vacio);
}

async function conBloqueo(botones, accion, texto) {
  for (const b of botones) b.disabled = true;
  const salioBien = await intentar(accion, texto);
  for (const b of botones) b.disabled = false;
  return salioBien;
}

async function cambiarEstado(p, estado, acciones) {
  const url = `${urlPostulaciones}/${p.id}?updateMask.fieldPaths=estado&currentDocument.exists=true`;
  const body = JSON.stringify({ fields: { estado: { stringValue: estado } } });
  const bien = await conBloqueo(acciones.children, () => pedir(url, { method: 'PATCH', body }), 'No se pudo guardar el cambio. Actualiza la lista y vuelve a intentarlo.');
  if (!bien) return;
  p.estado = estado;
  dibujar(`${p.discord}: ${NOMBRES[estado].toLowerCase()}.`);
  $('resumen').focus();
}

function borrar(p, acciones) {
  const dialogo = $('borrar');
  $('borrar-titulo').textContent = `¿Borrar la postulación de ${p.discord}?`;
  dialogo.returnValue = 'no';
  dialogo.addEventListener('close', async () => {
    if (dialogo.returnValue !== 'si') return;
    const bien = await conBloqueo(acciones.children, () => pedir(`${urlPostulaciones}/${p.id}`, { method: 'DELETE' }), 'No se pudo borrar. Vuelve a intentarlo.');
    if (!bien) return;
    postulaciones = postulaciones.filter((otra) => otra !== p);
    dibujar(`Borraste la postulación de ${p.discord}.`);
    $('resumen').focus();
  }, { once: true });
  dialogo.showModal();
}

async function abrirPanel() {
  entrada.hidden = true;
  $('panel').hidden = $('salir').hidden = false;
  $('resumen').textContent = 'Cargando…';
  const bien = await conBloqueo([$('actualizar')], cargar, 'No se pudieron cargar las postulaciones. Toca Actualizar para reintentar.');
  if (bien) dibujar();
  else $('resumen').textContent = '';
}

entrada.addEventListener('submit', async (e) => {
  e.preventDefault();
  const boton = entrada.querySelector('button');
  $('fallo-entrada').textContent = '';
  boton.disabled = true;
  boton.textContent = 'Entrando…';
  try {
    const respuesta = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${claveApi}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: correoEquipo, password: clave.value, returnSecureToken: true }),
      signal: AbortSignal.timeout(15000),
    });
    const datos = await respuesta.json();
    if (!respuesta.ok) {
      const codigo = datos.error?.message ?? '';
      if (/^(INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD)/.test(codigo)) $('fallo-entrada').textContent = 'Esa contraseña no es correcta.';
      else if (codigo.startsWith('TOO_MANY_ATTEMPTS')) $('fallo-entrada').textContent = 'Demasiados intentos. Espera unos minutos y vuelve a probar.';
      else throw new Error(`Firebase respondió ${codigo || respuesta.status}`);
      clave.select();
      return;
    }
    sesion = datos.idToken;
    sessionStorage.setItem(SESION, sesion);
    entrada.reset();
    clave.type = 'password';
    await abrirPanel();
  } catch (error) {
    console.error(error);
    $('fallo-entrada').textContent = 'No se pudo entrar. Revisa tu conexión y vuelve a intentarlo.';
  } finally {
    boton.disabled = false;
    boton.textContent = 'Entrar';
  }
});

$('ver').addEventListener('change', (e) => { clave.type = e.target.checked ? 'text' : 'password'; });
$('salir').addEventListener('click', () => mostrarEntrada());
$('actualizar').addEventListener('click', abrirPanel);
document.querySelector('.filtros').addEventListener('change', () => dibujar());

entrada.elements.correo.defaultValue = correoEquipo;
if (!configurado) $('cerrado').hidden = false;
else if (sesion) abrirPanel();
else entrada.hidden = false;
