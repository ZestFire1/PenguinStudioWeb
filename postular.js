import { claveApi, configurado, urlPostulaciones } from './firebase-config.js';

const formulario = document.getElementById('formulario');
const mensaje = document.getElementById('mensaje');
const fallo = document.getElementById('fallo');
const boton = formulario.querySelector('button');
// El mismo id en cada reintento evita que una postulación llegue dos veces.
const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => n.toString(16).padStart(2, '0')).join('');

function mostrarMensaje(titulo, texto) {
  formulario.hidden = true;
  document.getElementById('intro').hidden = true;
  mensaje.querySelector('h2').textContent = titulo;
  mensaje.querySelector('p').textContent = texto;
  mensaje.hidden = false;
}

const controles = [...formulario.querySelectorAll('[data-error]')];

function esValido(control) {
  if (control.disabled) return true;
  if (control.type === 'radio') return control.validity.valid;
  const largo = control.value.trim().length;
  return largo >= Math.max(1, control.minLength ?? 1);
}

function marcar(control) {
  const campo = control.closest('.campo');
  const valido = esValido(control);
  const idError = `${control.name}-error`;
  let error = document.getElementById(idError);
  if (!error) {
    error = document.createElement('p');
    error.className = 'error';
    error.id = idError;
    campo.append(error);
  }
  error.textContent = valido ? '' : `Error: ${control.dataset.error}`;
  const ayuda = campo.querySelector('.ayuda')?.id;
  for (const parte of formulario.querySelectorAll(`[name="${control.name}"]`)) {
    parte.toggleAttribute('data-mal', !valido);
    if (valido) parte.removeAttribute('aria-invalid'); else parte.setAttribute('aria-invalid', 'true');
    const ids = [ayuda, valido ? '' : idError].filter(Boolean).join(' ');
    if (ids) parte.setAttribute('aria-describedby', ids); else parte.removeAttribute('aria-describedby');
  }
  return valido;
}

const controlDe = (parte) => controles.find((c) => c.name === parte.name);
formulario.addEventListener('focusout', ({ target }) => {
  const control = controlDe(target);
  if (control && control.type !== 'radio' && control.value) marcar(control);
});
formulario.addEventListener('input', ({ target }) => {
  const control = controlDe(target);
  if (control?.hasAttribute('data-mal') && esValido(control)) marcar(control);
});

// "Otra cosa" abre un campo para escribir cuál.
const { puesto, otro } = formulario.elements;
function ajustarOtro() {
  otro.disabled = puesto.value !== 'otra';
  document.getElementById('campo-otro').hidden = otro.disabled;
}
puesto.addEventListener('change', ajustarOtro);
ajustarOtro();

formulario.addEventListener('submit', async (e) => {
  e.preventDefault();
  fallo.textContent = '';
  const malos = controles.filter((control) => !marcar(control));
  if (malos.length) { malos[0].focus(); return; }

  const datos = { estado: 'pendiente' };
  for (const [nombre, valor] of new FormData(formulario)) datos[nombre] = valor.trim();
  if (datos.otro) datos.puesto = datos.otro;
  delete datos.otro;
  const fields = Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, { stringValue: v }]));

  boton.disabled = true;
  boton.textContent = 'Enviando…';
  try {
    const respuesta = await fetch(`${urlPostulaciones}?documentId=${id}&key=${claveApi}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields }),
      signal: AbortSignal.timeout(15000),
    });
    // 409: ya había llegado en un intento anterior.
    if (!respuesta.ok && respuesta.status !== 409) throw new Error(`Firestore respondió ${respuesta.status}`);
    mostrarMensaje('Recibimos tu postulación', 'La leemos y, si nos interesa, te escribimos por Discord. Entra a nuestro servidor para que podamos encontrarte.');
    mensaje.focus();
  } catch (error) {
    console.error(error);
    fallo.textContent = 'No se pudo enviar. Lo que escribiste sigue aquí: revisa tu conexión y vuelve a intentarlo.';
  } finally {
    boton.disabled = false;
    boton.textContent = 'Enviar postulación';
  }
});

if (configurado) formulario.hidden = false;
else mostrarMensaje('Las postulaciones todavía no están abiertas', 'Entra a nuestro Discord y entérate cuando abran.');
