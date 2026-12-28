// Menú: en línea si cabe, desplegable si no.
const barra = document.querySelector('.barra');
const fila = document.querySelector('.barra-fila');
const menu = document.getElementById('menu');
let anchoPrevio = 0;

function ajustarMenu() {
  const ancho = fila.clientWidth;
  const eraAncha = barra.classList.contains('ancha');
  if (!eraAncha && ancho <= anchoPrevio) { anchoPrevio = ancho; return; }
  anchoPrevio = ancho;
  const abierto = !eraAncha && menu.matches(':popover-open');
  menu.removeAttribute('popover');
  barra.classList.add('ancha');
  if (fila.scrollWidth <= fila.clientWidth) return;
  barra.classList.remove('ancha');
  menu.setAttribute('popover', 'auto');
  if (abierto) menu.showPopover();
}
new ResizeObserver(ajustarMenu).observe(barra);
document.fonts?.ready.then(() => { anchoPrevio = 0; ajustarMenu(); });
menu.addEventListener('click', (e) => {
  if (e.target.closest('a') && menu.hasAttribute('popover')) menu.hidePopover();
});

// Carrusel de proyectos: desplazamiento nativo con flechas y marcas.
const carrusel = document.querySelector('.carrusel');
const pista = carrusel.querySelector('.pista');
const laminas = [...pista.children];
const estado = carrusel.querySelector('[role=status]');
const marcas = laminas.map((lamina, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', `Ver ${lamina.querySelector('h3').textContent.toLowerCase()}`);
  b.addEventListener('click', () => ir(i));
  carrusel.querySelector('.marcas').append(b);
  return b;
});
let marcada = -1, asentada = 0, destino = null, cuadro = 0, espera = 0;

const actual = () => {
  const centro = pista.scrollLeft + pista.clientWidth / 2;
  const lejos = (l) => Math.abs(l.offsetLeft - pista.offsetLeft + l.offsetWidth / 2 - centro);
  return laminas.reduce((mejor, l, i) => (lejos(l) < lejos(laminas[mejor]) ? i : mejor), 0);
};
function marcar(i) {
  if (i === marcada) return;
  marcada = i;
  marcas.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
}
function ir(i) {
  destino = (i + laminas.length) % laminas.length;
  marcar(destino);
  pista.scrollTo({ left: laminas[destino].offsetLeft - pista.offsetLeft });
  programarFin();
}
function asentar() {
  destino = null;
  const i = actual();
  marcar(i);
  if (i !== asentada) estado.textContent = `Proyecto ${i + 1} de ${laminas.length}`;
  asentada = i;
}
function programarFin() {
  clearTimeout(espera);
  espera = setTimeout(asentar, 180);
}
pista.addEventListener('scroll', () => {
  programarFin();
  if (destino !== null || cuadro) return;
  cuadro = requestAnimationFrame(() => { cuadro = 0; marcar(actual()); });
}, { passive: true });
carrusel.querySelectorAll('[data-paso]').forEach((b) =>
  b.addEventListener('click', () => ir((destino ?? actual()) + Number(b.dataset.paso))));
marcar(0);

// Fotos del equipo: el avatar actual de Discord, leído con Lanyard.
// Si no responde o la persona no está en su servidor, queda lo que ya había en el espacio.
async function ponerAvatar(espacio) {
  const id = espacio.dataset.discord;
  const r = await fetch(`https://api.lanyard.rest/v1/users/${id}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) return;
  const avatar = (await r.json())?.data?.discord_user?.avatar;
  if (!/^(a_)?[0-9a-f]{32}$/.test(avatar ?? '')) return;
  const foto = new Image(512, 512);
  foto.alt = `Foto de ${espacio.dataset.nombre}`;
  foto.src = `https://cdn.discordapp.com/avatars/${id}/${avatar}.png?size=512`;
  await foto.decode();
  espacio.replaceChildren(foto);
}
document.querySelectorAll('[data-discord]').forEach((espacio) =>
  ponerAvatar(espacio).catch((e) => console.warn('Avatar de Discord no disponible:', e.message)));
