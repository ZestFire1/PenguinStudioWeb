// Datos del proyecto de Firebase (Configuración del proyecto > General).
// No son secretos: quién puede leer lo deciden las reglas de firestore.rules.
// La contraseña del equipo NUNCA va en este archivo.
export const proyecto = 'penguin-c45f9';
export const claveApi = 'AIzaSyAEpdJz44zr3FpKcgzA3xCYHxZ0NAjbUTs';

// Cuenta compartida del equipo. Tiene que ser igual a la de firestore.rules.
export const correoEquipo = 'penguin-equipo@example.com';

export const configurado = Boolean(proyecto && claveApi);
export const urlPostulaciones =
  `https://firestore.googleapis.com/v1/projects/${proyecto}/databases/(default)/documents/postulaciones`;
