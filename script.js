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

// Animaciones al bajar: lo que todavía no se ve entra cuando llega a la pantalla.
const pinguino = document.querySelector('.pinguino');
if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const piezas = document.querySelectorAll('.fila > *, .proximo > div, .launcher > div, .launcher > img, #equipo h2, .equipo li, .contacto > *');
  const vigia = new IntersectionObserver((entradas) => {
    for (const { target, isIntersecting } of entradas) {
      if (!isIntersecting) continue;
      vigia.unobserve(target);
      target.classList.remove('oculta');
      if (target === pinguino) target.classList.add('camina');
    }
  }, { rootMargin: '0px 0px -12% 0px' });
  document.querySelectorAll('.equipo li').forEach((li, i) => li.style.setProperty('--espera', `${i * 0.12}s`));
  for (const pieza of [...piezas, pinguino]) {
    if (pieza.getBoundingClientRect().top < innerHeight) continue;
    if (pieza !== pinguino) pieza.classList.add('revelar');
    pieza.classList.add('oculta');
    vigia.observe(pieza);
  }
  // Si alguien llega con el teclado, el contenido se muestra enseguida.
  document.addEventListener('focusin', (e) => e.target.closest('.oculta')?.classList.remove('oculta'));
  pinguino.addEventListener('pointerdown', () => {
    pinguino.classList.remove('camina', 'salta');
    void pinguino.getBoundingClientRect();
    pinguino.classList.add('salta');
  });
}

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
