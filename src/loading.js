/** Rend la main au navigateur jusqu'à l'affichage de l'image suivante ; un onglet masqué n'affiche rien, il n'attend donc pas. */
export const painted = ({ requestAnimationFrame, setTimeout } = globalThis) => new Promise((resolve) => {
  requestAnimationFrame(() => setTimeout(resolve)); setTimeout(resolve, 300);
});

/** Annonce l'étape de préparation, et s'assure qu'elle est à l'écran avant le calcul qui va bloquer la page. */
export function announce(status, text) {
  status.textContent = text; return painted();
}
