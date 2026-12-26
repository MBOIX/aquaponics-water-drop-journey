/** Téléphone ou tablette : le doigt est le pointeur principal. Un portable à écran tactile garde sa souris, il n'est pas concerné. */
export const isHandheld = ({ matchMedia }) => matchMedia('(hover: none) and (pointer: coarse)').matches;

/** Invite à passer sur ordinateur, et attend que le visiteur choisisse de continuer malgré tout. */
export function suggestComputer(notice) {
  const proceed = notice.querySelector('button'); notice.hidden = false; proceed.focus();
  return new Promise((resolve) => proceed.addEventListener('click', () => { notice.hidden = true; resolve(); }, { once: true }));
}
