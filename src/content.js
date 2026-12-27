import { references } from './references.js';

const cite = (...keys) => keys.map((key) => references[key]);

/** Une entrée par sous-phase, dans l'ordre de lecture. Les textes, eux, dépendent du niveau : voir `texts/`. */
const chapter = (name, steps) => steps.map((s) => ({ chapter: name, dur: 23, ...s }));

export const steps = [
  ...chapter('Prologue', [
    { id: 'ouverture', scene: 'serre', dur: 19, title: 'Encore un tour ?', src: cite('clough') },
    { id: 'circuit', scene: 'serre', dur: 26, title: 'Le circuit, vu du ciel', src: cite('fao') },
  ]),
  ...chapter('La cuve et le poisson', [
    { id: 'plongeon', scene: 'cuve', title: 'Le plongeon', src: cite('davidson2004') },
    { id: 'poissons', scene: 'cuve', title: 'Trois cyprinidés rustiques', src: cite('fagernes', 'fao') },
    { id: 'aliment', scene: 'cuve', title: 'Des protéines à l’azote', src: cite('ip', 'fao') },
  ]),
  ...chapter('La branchie', [
    { id: 'lamelles', scene: 'branchie', title: 'Une forêt de lamelles', src: cite('evans') },
    { id: 'contrecourant', scene: 'branchie', title: 'L’échange à contre-courant', src: cite('evans', 'ip') },
    { id: 'rhesus', scene: 'branchie', title: 'Le canal Rhésus', src: cite('wright') },
    { id: 'tan', scene: 'branchie', dur: 32, title: 'Deux visages pour un colis', src: cite('emerson', 'ip') },
  ]),
  ...chapter('La séparation des solides', [
    { id: 'drain', scene: 'cuve', title: 'La bonde sans moteur', src: cite('davidson2004') },
    { id: 'conduite', scene: 'conduite', dur: 27, title: 'Vitesse lumière', src: cite('reynolds', 'davidson2004') },
    { id: 'entree', scene: 'radial', title: 'Le filtre radial', src: cite('davidson2005') },
    { id: 'stokes', scene: 'radial', title: 'La loi de Stokes', src: cite('wong') },
    { id: 'bifurcation', scene: 'radial', title: 'Changement de ligne', src: cite('davidson2005') },
  ]),
  ...chapter('La nitrification', [
    { id: 'billes', scene: 'biofiltre', title: 'Un immeuble en argile', src: cite('fao') },
    { id: 'biofilm', scene: 'biofiltre', dur: 25, title: 'Le biofilm, une ville en gel', src: cite('stewart', 'flemming') },
    { id: 'cellule', scene: 'nitrification', title: 'Nitrosomonas', src: cite('arp') },
    { id: 'amo', scene: 'nitrification', title: 'Première enzyme : l’AMO', src: cite('arp') },
    { id: 'hao', scene: 'nitrification', dur: 25, title: 'Deuxième enzyme : l’HAO', src: cite('caranto') },
    { id: 'nxr', scene: 'nitrification', dur: 30, title: 'Nitrospira et l’atome volé', src: cite('aleem', 'bartelme') },
    { id: 'bilan', scene: 'nitrification', dur: 25, title: 'Le bilan : huit électrons', src: cite('ebeling') },
    { id: 'comammox', scene: 'nitrification', title: 'La rebelle : Comammox', src: cite('daims', 'vanKessel') },
  ]),
  ...chapter('Le sable vivant', [
    { id: 'maree', scene: 'sable', dur: 25, title: 'Une marée sur commande', src: cite('mcmurtry') },
    { id: 'jungle', scene: 'sable', title: 'La jungle des pores', src: cite('bonkowski') },
    { id: 'mineralisation', scene: 'sable', dur: 25, title: 'La minéralisation', src: cite('schimel') },
    { id: 'elements', scene: 'sable', title: 'Le phosphore et le fugitif', src: cite('monsees') },
  ]),
  ...chapter('Les racines', [
    { id: 'seaux', scene: 'serre', dur: 20, title: 'L’étage des cultures', src: cite('fao') },
    { id: 'rhizosphere', scene: 'racine', title: 'La rhizosphère', src: cite('hinsinger', 'philippot') },
    { id: 'transporteurs', scene: 'racine', dur: 26, title: 'Quatre portes dans la membrane', src: cite('nacry', 'maurel') },
    { id: 'caspary', scene: 'racine', dur: 25, title: 'La douane de Caspary', src: cite('geldner') },
  ]),
  ...chapter('L’ascension', [
    { id: 'ascension', scene: 'xyleme', title: 'L’ascenseur du xylème', src: cite('venturas') },
    { id: 'cohesion', scene: 'xyleme', dur: 26, title: 'Cohésion et tension', src: cite('dixon', 'venturas') },
  ]),
  ...chapter('La feuille', [
    { id: 'limbe', scene: 'feuille', title: 'Au cœur du limbe', src: cite('sack') },
    { id: 'chloroplaste', scene: 'feuille', title: 'Le chloroplaste', src: cite('archibald') },
    { id: 'photosysteme', scene: 'feuille', dur: 32, title: 'La molécule que l’on brise', src: cite('ruben', 'umena', 'klauss') },
  ]),
  ...chapter('La boucle se ferme', [
    { id: 'bulles', scene: 'puisard', title: 'Le bain de bulles', src: cite('benson') },
    { id: 'lentilles', scene: 'puisard', title: 'Les lentilles d’eau', src: cite('ziegler', 'fao') },
    { id: 'retour', scene: 'serre', dur: 20, title: 'Retour à la case départ', src: cite('fao') },
  ]),
  ...chapter('L’évasion', [
    { id: 'stomate', scene: 'feuille', dur: 25, title: 'La bouche de la feuille', src: cite('shimazaki') },
    { id: 'envol', scene: 'feuille', dur: 20, title: 'Zéro goutte perdue ?', src: cite('fao', 'sack') },
  ]),
  ...chapter('Le grand cycle', [
    { id: 'ascendance', scene: 'ciel', title: 'Vers les nuages', src: cite('vanDerEnt') },
    { id: 'condensation', scene: 'ciel', dur: 25, title: 'Naissance d’une gouttelette', src: cite('kohler') },
    { id: 'pluie', scene: 'ciel', title: 'La chute, au sens propre', src: cite('jasechko') },
  ]),
  ...chapter('Le temps profond', [
    { id: 'dinosaure', scene: 'cretace', dur: 24, title: 'Il avait soif', odometer: '66 000 000 ans', src: cite('renne') },
    { id: 'glace', scene: 'glacier', dur: 23, title: 'Huit mille siècles immobiles', odometer: '800 000 ans de glace', src: cite('jouzel') },
    { id: 'etoile', scene: 'cosmos', dur: 25, title: 'Forgée dans une étoile', odometer: '13 800 000 000 ans', src: cite('cleeves', 'wilde') },
    { id: 'atomes', scene: 'cosmos', dur: 28, title: 'Ce que j’ai vraiment au compteur', odometer: 'Toujours en route', src: cite('meiboom', 'nasa') },
  ]),
  ...chapter('L’atelier', [
    { id: 'atelier', scene: 'atelier', dur: 40, title: 'L’atelier des molécules', src: cite('guo', 'vchirawongkwin', 'nitrate') },
  ]),
  ...chapter('Épilogue', [
    { id: 'epilogue', scene: 'serre', dur: 26, title: 'Allez, encore un', src: cite('fao') },
  ]),
];

/** Commandes de l'atelier : [libellé de la rangée, sorte de choix, choix]. Les identifiants sont ceux de workshop.js. */
export const workshopChoices = [
  ['Échelle', 'scale', [
    { id: 'molecule', label: 'Molécule', science: '<p>Un oxygène, deux hydrogènes, un angle de <b>104,5°</b>. L’oxygène attire davantage les électrons partagés : il porte un excès de charge négative (δ−), les hydrogènes un défaut (δ+).</p><p>Ce <b>dipôle</b> explique tout le reste : l’eau s’oriente face à chaque voisin.</p>', eq: 'O–H = 0,096 nm · angle = 104,5°', src: cite('clough') },
    { id: 'atome', label: 'Atome', science: '<p>L’oxygène : un noyau et <b>8 électrons</b>. Ils ne tournent pas comme des planètes. Chaque point est une position possible ; le nuage est dense là où l’électron a le plus de chances d’être.</p><p>Deux électrons restent près du noyau, six forment la couche externe, celle des liaisons.</p>', eq: '1s² 2s² 2p⁴', src: cite('angeli') },
    { id: 'noyau', label: 'Noyau', science: '<p>Huit <b>protons</b>, qui font de l’atome un oxygène, et huit <b>neutrons</b>, qui aident à tenir l’ensemble. La force nucléaire l’emporte sur la répulsion électrique.</p><p>Le noyau est des dizaines de milliers de fois plus petit que l’atome, mais il en porte plus de 99,9 % de la masse.</p>', eq: '¹⁶O = 8 protons + 8 neutrons', src: cite('angeli') },
    { id: 'proton', label: 'Proton', science: '<p>Deux quarks <b>up</b> et un quark <b>down</b>, liés par des <b>gluons</b>. Les trois « couleurs » sont une charge, pas une teinte réelle, et elles s’échangent sans cesse.</p><p>La masse des quarks compte pour environ 1 % : le reste est de l’énergie. Un noyau d’hydrogène, c’est un proton seul.</p>', eq: '2/3 + 2/3 − 1/3 = +1 · rayon ≈ 0,84 fm', src: cite('pdg') },
  ]],
  ['Avec qui ?', 'partner', [
    { id: 'seule', label: 'Seule', science: '<p>Isolée, comme dans la vapeur. Ses trois atomes vibrent et tournent, mais restent ensemble : les liaisons <b>covalentes</b> O–H sont environ vingt fois plus fortes qu’une liaison hydrogène.</p>', eq: 'covalente ≫ hydrogène', src: cite('clough') },
    { id: 'eau', label: 'H₂O', science: '<p>Dans l’eau liquide, jusqu’à <b>quatre voisines</b>, en tétraèdre : je donne deux hydrogènes, j’en reçois deux.</p><p>Ces liaisons se rompent et se reforment sans cesse, à l’échelle de la picoseconde. C’est ce qui rend l’eau à la fois fluide et cohésive.</p>', eq: 'O···O ≈ 0,28 nm', src: cite('eaves') },
    { id: 'nh3', label: 'NH₃', science: '<p>L’<b>ammoniac</b> est neutre, mais son azote garde un doublet d’électrons libre. Je lui tends un <b>hydrogène</b>.</p><p>De temps en temps, le proton passe pour de bon : NH₃ devient NH₄⁺, et je deviens OH⁻. L’ammoniac est donc une base.</p>', eq: 'NH₃ + H₂O ⇌ NH₄⁺ + OH⁻', src: cite('emerson') },
    { id: 'nh4', label: 'NH₄⁺', science: '<p>L’<b>ammonium</b> est positif : je lui présente mon <b>oxygène</b>. Ses quatre hydrogènes tiennent chacun une molécule d’eau.</p><p>La 3D montre ces quatre places. En solution, on en compte plutôt cinq à sept, qui se relaient : la structure exacte est encore discutée.</p>', eq: 'N–H···O : l’ion donne, l’eau reçoit', src: cite('guo') },
    { id: 'no2', label: 'NO₂⁻', science: '<p>Le <b>nitrite</b> est négatif et coudé. Je me retourne : cette fois, c’est un <b>hydrogène</b> que je pointe vers l’un de ses oxygènes.</p><p>Une simulation trouve environ quatre à cinq molécules d’eau liées à la fois, faiblement.</p>', eq: 'O–H···O : l’eau donne, l’ion reçoit', src: cite('vchirawongkwin') },
    { id: 'no3', label: 'NO₃⁻', science: '<p>Le <b>nitrate</b> est plat, en triangle. Sa charge négative est étalée sur trois oxygènes : chacun me retient donc mollement.</p><p>Deux ou trois molécules d’eau par oxygène, sans cesse remplacées. Une raison de plus pour qu’il voyage si bien avec l’eau.</p>', eq: 'une charge −1 répartie sur 3 oxygènes', src: cite('nitrate') },
    { id: 'n2', label: 'N₂', science: '<p>Le <b>diazote</b> n’a ni charge ni dipôle : je ne m’y attache pas. Avec mes voisines, je forme une <b>cage</b> souple autour de lui, en nous tenant entre nous.</p><p>Sa triple liaison le rend presque inerte. Seuls quelques microbes savent la rompre.</p>', eq: 'N≡N : pas de liaison hydrogène notable avec l’eau', src: cite('hoffman') },
    { id: 'o2', label: 'O₂', science: '<p>Même histoire pour le <b>dioxygène</b> : pas de vraie liaison, juste une place au milieu de nous. Il se dissout donc très peu : environ 9 mg par litre à 20 °C.</p><p>C’est pour cela que les poissons ont besoin d’un bullage.</p>', eq: 'saturation ≈ 9,1 mg/L à 20 °C', src: cite('benson') },
  ]],
];
