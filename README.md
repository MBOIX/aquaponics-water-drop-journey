# Le voyage d'une goutte d'eau

Une cinématique 3D dans le navigateur : on suit une molécule d'eau dans une serre aquaponique, de la branchie d'une carpe jusqu'aux nuages. 49 étapes, une vingtaine de minutes, avec un atelier interactif des molécules.

*A 3D journey, in French, following a single water molecule through an aquaponic greenhouse.*

**[Lancer le voyage](https://mboix.github.io/aquaponics-water-drop-journey/)**

## Commandes

- `←` `→` : étape précédente ou suivante ; `↑` `↓` : chapitre
- `Espace` : lecture automatique ou manuelle
- `S` science, `N` niveau, `M` son, `F` plein écran, `H` masquer l'interface, `D` mesures techniques (ou `?debug` dans l'adresse)

## Développement

```bash
npm ci
npm test                # tests unitaires
npm run build           # écrit dist/index.html, un fichier unique qui marche hors connexion
npm run lumiere         # recalcule la lumière de la serre par lancer de rayons, puis relancer build
npm run terre           # refait les cartes de la Terre (ffmpeg et cwebp requis), puis relancer build
npm run test:browser    # parcours complet dans Chrome (CHROME_PATH pour un autre emplacement)
```

Chaque envoi sur `main` teste, construit et publie le site avec GitHub Actions.

Trois niveaux d’explication sont proposés, au choix sur l’écran d’accueil ou avec la touche `N` : collège, lycée et licence de biologie. Leurs textes sont dans `src/texts/`, l’ordre des étapes dans `src/content.js`, les publications citées dans `src/references.js`. Rendu : [Three.js](https://threejs.org) (licence MIT). Le son est entièrement synthétisé. Images de la Terre : [NASA, Blue Marble et Black Marble](https://science.nasa.gov/earth/earth-observatory/collections/blue-marble/), domaine public.
