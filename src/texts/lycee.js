/**
 * Niveau lycée (terminale scientifique), proposé par défaut. Il sert aussi de texte commun à l'atelier.
 * `refs` remplace, pour ce niveau, les sources de l'étape. Les étiquettes 3D sont celles des décors.
 */
export const lycee = {
  ouverture: {
    quote: 'Bonjour. Moi, c’est H₂O. Installez-vous : je vais vous faire faire un tour. Un de plus.',
    science: '<p>Nous suivons une molécule d’eau dans une serre aquaponique de 24 m². Poissons, bactéries et plantes y partagent la même eau.</p><p>L’eau est un <b>solvant polaire</b> : son dipôle hydrate les ions (NH₄⁺, NO₃⁻, K⁺) et les transporte. C’est ce qui relie tous les compartiments vivants du système.</p>',
    eq: 'H₂O : dipôle ≈ 1,85 D',
  },
  circuit: {
    quote: 'Vous êtes ici… enfin, moi, je suis ici. Huit escales, une boucle.',
    science: '<p>Une seule pompe (2 000 L/h) relève l’eau ; ailleurs, elle descend par <b>gravité</b>.</p><p>Deux branches partent des filtres radiaux : en <b style="color:#6fe6ff">bleu</b>, l’eau clarifiée vers les biofiltres et les cultures ; en <b style="color:#ffb35c">orange</b>, les boues vers le lit de sable.</p><p>L’écosystème suit un flux d’azote : aliment → poisson → bactéries → plante.</p>',
    eq: 'Volume visé ≈ 1 renouvellement des cuves par heure',
  },
  plongeon: {
    quote: 'La pompe me recrache dans la cuve façon grand huit. J’appelle ça la salle de sport gratuite.',
    science: '<p>Le retour <b>tangentiel</b> met la masse d’eau en rotation. Près du fond, le frottement ralentit l’eau : la force centrifuge n’y équilibre plus la pression, et un courant secondaire ramène les particules vers le centre.</p><p>C’est l’effet « feuilles de thé », qui rend la cuve autonettoyante.</p>',
    eq: 'accélération centripète : a = v²/r',
  },
  poissons: {
    quote: 'La carpe, le carassin, et la tanche : Tanca… pardon, Tinca tinca.',
    science: '<p>Trois espèces d’eau douce tolérantes à l’hypoxie. Le <b>carassin</b> est un cas extrême : sans oxygène et au froid, il convertit le lactate en <b>éthanol</b>, évacué par les branchies, ce qui évite l’acidose.</p><p>Tolérer 2 à 3 mg/L d’O₂ n’est pas prospérer : on vise au moins 5 mg/L.</p>',
    eq: 'pyruvate → acétaldéhyde + CO₂ → éthanol',
  },
  aliment: {
    quote: 'Il mange, il digère… et devinez qui récupère le paquet.',
    science: '<p>Un aliment à 32 % de protéines apporte environ 51 g d’azote par kilo. Les acides aminés en excès ne se stockent pas : dans le foie, des <b>enzymes</b> leur retirent leur groupe amine (–NH₂).</p><p>L’azote devient de l’ammonium, NH₄⁺. Le reste de la molécule, le squelette carboné, rejoint la respiration cellulaire.</p>',
    eq: 'acide aminé → NH₄⁺ + squelette carboné',
  },
  lamelles: {
    quote: 'À chaque passage près des branchies, il me refile son colis.',
    science: '<p>Chaque arc porte des filaments, eux-mêmes hérissés de <b>lamelles secondaires</b> : une surface immense, et quelques micromètres entre l’eau et le sang.</p><p>Selon la loi de Fick, le flux croît avec la surface et le gradient, et décroît avec l’épaisseur.</p>',
    eq: 'J = D · S · ΔC / e',
  },
  contrecourant: {
    quote: 'Moi dans un sens, le sang dans l’autre. On se croise, on échange, on ne se salue pas.',
    science: '<p>Le sang circule en <b>sens inverse</b> de l’eau. Un gradient d’O₂ subsiste ainsi sur toute la longueur de la lamelle, ce qu’un échange dans le même sens ne permettrait pas.</p><p>Par la même surface sort <b>l’essentiel</b> de l’azote ammoniacal du poisson.</p>',
    eq: 'O₂ : eau → sang · NH₃ : sang → eau',
  },
  rhesus: {
    quote: 'Une porte de service, une sortie discrète. Et me voilà avec un ammoniac sur les bras.',
    science: '<p>NH₃ traverse la membrane par des protéines canal, les <b>glycoprotéines Rhésus</b>, parentes de celles de nos groupes sanguins. À côté, la cellule rejette des ions H⁺.</p><p>Dans la couche d’eau ainsi acidifiée, NH₃ capte un H⁺ et devient NH₄⁺, qui ne peut pas revenir : ce <b>piégeage acide</b> entretient le gradient.</p>',
    eq: 'NH₃ + H⁺ → NH₄⁺',
  },
  tan: {
    quote: 'L’ammonium dort. L’ammoniac mord. Entre les deux, il n’y a qu’un proton. Et ce proton, je le fais passer.',
    science: '<p>Le dosage <b>TAN</b> additionne NH₄⁺ et NH₃. À pH 7 et 20 °C, seulement 0,4 % est sous forme NH₃, la plus toxique ; à pH 8, environ 4 %.</p><p>L’eau n’est pas attachée à l’ion : elle l’<b>entoure</b>, oxygène vers lui, et chaque molécule cède vite sa place. Quand le pH monte, NH₄⁺ lui donne un <b>proton</b> : elle devient H₃O⁺, puis OH⁻ lui en reprend un.</p><p>NH₃, neutre, franchit les membranes. Si le TAN de l’eau monte, le poisson n’évacue plus le sien.</p>',
    eq: '[NH₃]/[NH₄⁺] = 10^(pH − pKa), pKa ≈ 9,25 à 25 °C',
  },
  drain: {
    quote: 'Aucune pompe : la gravité fait tout le travail. Un toboggan. J’en ai descendu un paquet.',
    science: '<p>Le <b>SLO</b> (<i>Solids Lifting Outlet</i>) aspire l’eau du fond, la plus chargée, puis la remonte jusqu’à une surverse. Le moteur est la différence de niveau.</p><p>L’évent, au sommet, laisse entrer l’air : il empêche un siphon de vider la cuve.</p>',
    eq: 'v = √(2·g·Δh)',
  },
  conduite: {
    quote: 'Accrochez-vous, je passe en vitesse lumière ! Bon, en vrai… vingt-cinq centimètres par seconde.',
    science: '<p>Dans un tube de 50 mm dimensionné pour 1 500 L/h, l’eau file à environ <b>25 cm/s</b>. C’est assez pour emporter les fèces : il faut au moins 15 cm/s dans la colonne.</p><p>L’écoulement est <b>turbulent</b> : des tourbillons mélangent tout le tube. Contre la paroi, pourtant, la vitesse est nulle. L’hyperespace, lui, est un clin d’œil.</p>',
    eq: 'Re = v·D / ν ≈ 11 500, donc turbulent',
  },
  entree: {
    quote: 'Fini le manège. J’arrive au centre, je m’étale, je ralentis.',
    science: '<p>Un cylindre central <b>casse la rotation</b>. L’eau s’écoule ensuite du centre vers le bord : la section de passage augmente, donc la vitesse diminue comme 1/r.</p><p>Deux filtres de 200 L travaillent en série. Tout est mécanique ici : la biologie vient après.</p>',
    eq: 'v(r) = Q / (2π·r·h)',
  },
  stokes: {
    quote: 'Les gros tombent, les fins planent. Rien de personnel, c’est de la physique.',
    science: '<p>Une particule tombe à vitesse constante quand son poids apparent équilibre la traînée visqueuse. Cette vitesse varie avec le <b>carré du diamètre</b>.</p><p>Une fèce entière décante vite. Brisée en fines, elle reste en suspension : il faut donc la manipuler en douceur.</p>',
    eq: 'v = g·(ρₚ − ρₑ)·d² / 18μ',
  },
  bifurcation: {
    quote: 'Une partie de la bande part avec les boues, vers le sable. Moi, d’abord, je file aux billes.',
    science: '<p>L’eau clarifiée déborde vers les <b>biofiltres</b>, avec l’azote dissous. Les boues, riches en azote organique et en phosphore particulaire, partent vers le <b>lit de sable</b>.</p><p>Deux voies biologiques s’ouvrent : la nitrification d’un côté, la minéralisation de l’autre.</p>',
    eq: 'dissous → nitrification · particulaire → minéralisation',
  },
  billes: {
    quote: 'De loin, un bocal de billes. De près, une mégapole.',
    science: '<p>Trois demi-IBC remplis de <b>billes d’argile expansée</b>, à niveau d’eau constant. Le matériau est inerte ; ce qui compte, c’est sa surface, de l’ordre de 300 m² par m³.</p><p>Fixées, les bactéries lentes ne sont pas emportées par le courant.</p>',
    eq: 'capacité ∝ surface colonisée × flux de substrat',
  },
  biofilm: {
    quote: 'Des étages, des rues, des voisins qui travaillent à la chaîne.',
    science: '<p>Les cellules vivent dans une matrice d’<b>exopolymères</b> (EPS). O₂ et NH₄⁺ y entrent par diffusion et sont consommés en chemin : des gradients se forment.</p><p>Les oxydeuses d’ammonium et de nitrite sont voisines : le nitrite, toxique, change de mains sur quelques micromètres.</p>',
    eq: 'flux de diffusion ∝ différence de concentration / distance',
  },
  cellule: {
    quote: 'La cheffe de l’étage 1 : la Nitrosomachin… pardon, Nitrosomonas.',
    science: '<p>Une bactérie <b>autotrophe</b> qui se passe de lumière : elle tire son énergie de l’oxydation de l’ammoniac et son carbone du CO₂. C’est une chimiosynthèse.</p><p>Ses membranes internes empilées portent beaucoup d’enzymes. Le rendement est faible, d’où une croissance lente : une division en 12 à 32 h.</p>',
    eq: 'énergie : NH₃ · carbone : CO₂ · accepteur : O₂',
  },
  amo: {
    quote: 'Elle attaque l’ammoniac à l’oxygène. Moi, je regarde. De loin.',
    science: '<p>L’<b>ammoniac mono-oxygénase</b>, enzyme membranaire à cuivre, prend NH₃ pour substrat, et non NH₄⁺. Elle insère un atome d’O₂ dans la molécule et réduit l’autre en eau.</p><p>L’étape <b>consomme</b> deux électrons : la cellule doit investir avant de gagner.</p>',
    eq: 'NH₃ + O₂ + 2 H⁺ + 2 e⁻ → NH₂OH + H₂O',
  },
  hao: {
    quote: 'Et voilà le nitrite. On a troqué un problème contre un autre.',
    science: '<p>L’<b>HAO</b> poursuit l’oxydation : l’hydroxylamine (NH₂OH) perd des électrons et donne du nitrite, NO₂⁻. Sur 4 électrons libérés, 2 retournent à l’AMO et 2 servent à produire de l’ATP.</p><p>Le nitrite reste toxique : il modifie l’hémoglobine, qui ne transporte plus le dioxygène.</p>',
    eq: 'bilan : NH₂OH + H₂O → NO₂⁻ + 5 H⁺ + 4 e⁻',
    refs: ['caranto', 'fao'],
  },
  nxr: {
    quote: 'Et là, on prend l’oxygène d’une de mes copines. Oui : l’oxygène de l’eau.',
    science: '<p>La <b>nitrite oxydoréductase</b> (NXR) transforme le nitrite en nitrate. L’atome d’oxygène ajouté ne vient pas d’O₂ mais d’une <b>molécule d’eau</b>. O₂ ne sert qu’à recevoir les électrons.</p><p><i>Nitrospira</i> et <i>Nitrobacter</i> sont deux bactéries différentes qui font le même métier. Dans les biofiltres d’élevage, c’est souvent <b><i>Nitrospira</i></b> qui domine.</p><p>Le nitrate repart entouré d’eau, un <b>hydrogène</b> tourné vers lui : une couronne souple, faiblement liée.</p>',
    eq: 'NO₂⁻ + H₂O → NO₃⁻ + 2 H⁺ + 2 e⁻',
  },
  bilan: {
    quote: 'Du poison à l’engrais. L’azote n’est pas supprimé : il est transformé.',
    science: '<p>Le <b>degré d’oxydation</b> de l’azote, qui compte les électrons perdus, passe de −3 à +5 : 8 électrons, cédés à l’oxygène. D’où un coût de 4,57 g d’O₂ par gramme d’azote.</p><p>La réaction libère des <b>protons</b> : elle consomme 7,14 g d’alcalinité (en CaCO₃) par gramme d’azote. Sans tampon, le pH chute.</p>',
    eq: 'NH₄⁺ + 2 O₂ → NO₃⁻ + 2 H⁺ + H₂O',
  },
  comammox: {
    quote: 'Et puis il y a la Comammox. Elle fait tout toute seule. Bon.',
    science: '<p>Pendant plus d’un siècle, on a cru la nitrification partagée entre deux groupes. En 2015, deux équipes décrivent des <i>Nitrospira</i> <b>complètes</b>, dont le génome porte les enzymes des deux étapes.</p><p>Elles captent très bien l’ammonium, même rare : un avantage dans les eaux pauvres et les biofilms matures.</p>',
    eq: 'NH₃ → NO₃⁻ dans une seule cellule',
  },
  maree: {
    quote: 'Les vraies marées, je les ai connues, ça remonte à loin. Ici, c’est une électrovanne.',
    science: '<p>Sur l’autre branche, le lit iAVs (3 m², 30 cm) reçoit environ 150 L de boues par cycle. L’eau noie les pores, puis <b>draine</b> et aspire l’air derrière elle.</p><p>L’O₂ diffuse environ 10 000 fois plus vite dans l’air que dans l’eau : le drainage est la respiration du lit.</p>',
    eq: 'D(O₂, air) / D(O₂, eau) ≈ 10⁴',
  },
  jungle: {
    quote: 'On m’avait vendu un simple filtre à sable. Tu parles.',
    science: '<p>Chaque grain porte des bactéries hétérotrophes (<i>Bacillus</i>, <i>Pseudomonas</i>). Les hyphes des champignons franchissent les pores vides d’eau.</p><p>Les <b>protozoaires</b> broutent les bactéries et rejettent l’azote en excès : cette boucle microbienne accélère la libération de NH₄⁺.</p>',
    eq: 'bactéries → protozoaires → NH₄⁺',
  },
  mineralisation: {
    quote: 'Les boues sont un garde-manger verrouillé. Eux, ils ont les clés.',
    science: '<p>Trop gros pour entrer, les polymères sont coupés dehors par des <b>exoenzymes</b> : protéases, cellulases, phosphatases. Les petites molécules sont absorbées, puis respirées.</p><p>Si le rapport <b>C/N</b> est bas, l’azote excède les besoins des microbes et sort sous forme de NH₄⁺.</p>',
    eq: 'protéine → acides aminés → NH₄⁺ + CO₂',
  },
  elements: {
    quote: 'Le phosphore triple ses portions. Le potassium, lui, est toujours en cavale.',
    science: '<p>En minéralisation aérobie, le <b>phosphore soluble</b> a été multiplié par 3,2 en trois semaines (mesure en réacteur, transposée ici au sable).</p><p>Le <b>potassium</b> ne forme pas de molécules organiques : il reste ionique et se concentre peu dans les boues. C’est souvent l’un des premiers à manquer, avec le fer et le calcium.</p>',
    eq: 'R–O–PO₃²⁻ + H₂O → R–OH + HPO₄²⁻',
  },
  seaux: {
    quote: 'Me voilà au réfectoire. Je suis la livreuse. On ne me dit jamais merci.',
    science: '<p>Retour sur la ligne principale. Douze <b>seaux hollandais</b> portent les légumes-fruits. L’eau y circule entre les racines, et l’essentiel repart vers le puisard.</p><p>Les plantes préfèrent un pH de 5,5 à 6,5, les nitrifiantes un pH proche de 7,5. Le système vit à <b>6,5-7,0</b> : un compromis.</p>',
    eq: 'pH de compromis : 6,5 à 7,0',
  },
  rhizosphere: {
    quote: 'Des milliers de petits poils tendus vers moi. Pour une fois, c’est moi qu’on attend.',
    science: '<p>Un <b>poil absorbant</b> est une seule cellule étirée. Il multiplie la surface et explore les films d’eau.</p><p>La racine cède une part de ses sucres sous forme d’<b>exsudats</b> : elle nourrit, et sélectionne, une communauté microbienne bien plus dense qu’à distance.</p>',
    eq: 'flux = transport par l’eau + diffusion',
  },
  transporteurs: {
    quote: 'Chaque ion a sa porte. Moi, j’ai la mienne : l’aquaporine.',
    science: '<p>Une pompe, la <b>H⁺-ATPase</b>, dépense de l’ATP pour expulser des H⁺. Le gradient créé fait ensuite entrer le nitrate avec des H⁺, par le transporteur <b>NRT</b>. L’ammonium passe par les transporteurs <b>AMT</b>.</p><p>Bilan : absorber NH₄⁺ acidifie l’eau autour de la racine, absorber NO₃⁻ l’alcalinise. L’eau entre par osmose, à travers les aquaporines.</p>',
    eq: 'NO₃⁻(ext) + 2 H⁺(ext) → NO₃⁻(int) + 2 H⁺(int)',
  },
  caspary: {
    quote: 'On passe entre les cellules, peinard… et là : contrôle des passeports.',
    science: '<p>Dans le cortex, l’eau chemine par les parois (<b>apoplasme</b>) ou de cellule en cellule (<b>symplasme</b>).</p><p>À l’endoderme, la <b>bande de Caspary</b>, imprégnée de lignine, ferme l’apoplasme. Tout soluté doit franchir une membrane : la plante trie avant le xylème.</p>',
    eq: 'apoplasme → bande de Caspary (bloqué) · symplasme → xylème',
  },
  ascension: {
    quote: 'Ascenseur express. Personne ne pousse : on nous tire.',
    science: '<p>Les vaisseaux sont des cellules <b>mortes</b>, vidées et mises bout à bout. Leurs épaississements de lignine résistent à la dépression.</p><p>Le débit suit la loi de Poiseuille : à la puissance 4 du rayon. Un vaisseau deux fois plus large transporte seize fois plus, mais il est plus exposé à l’embolie.</p>',
    eq: 'débit ∝ rayon⁴ (loi de Poiseuille)',
  },
  cohesion: {
    quote: 'On se tient par la main, toutes. Si l’une s’envole, les autres montent.',
    science: '<p>Les <b>liaisons hydrogène</b> font de l’eau une corde continue. L’évaporation dans la feuille la met sous tension, jusqu’à la racine.</p><p>L’eau va vers le <b>potentiel hydrique</b> le plus bas (son énergie disponible, exprimée comme une pression) : environ −0,03 MPa dans un sol bien humide, −1,5 dans la feuille, −94 dans un air à 50 % d’humidité.</p>',
    eq: 'potentiel hydrique : sol > racine > feuille ≫ air',
  },
  limbe: {
    quote: 'Dernier étage : verrière, lumière, espaces verts. Très verts.',
    science: '<p>Sous l’épiderme, le <b>parenchyme palissadique</b> concentre les chloroplastes et capte la lumière. Dessous, le <b>parenchyme lacuneux</b> laisse circuler les gaz.</p><p>L’eau quitte la nervure et s’évapore depuis les parois humides vers ces lacunes, saturées en vapeur.</p>',
    eq: 'nervure → parois → lacunes → stomate',
  },
  chloroplaste: {
    quote: 'Une ancienne bactérie, devenue locataire. Ça crée des liens.',
    science: '<p>Il descend d’une <b>cyanobactérie</b> intégrée par endosymbiose : il garde son ADN, ses ribosomes et une double membrane.</p><p>Les réactions lumineuses se déroulent dans les <b>thylakoïdes</b>, empilés en grana. Le cycle de Calvin fixe le CO₂ dans le stroma grâce à la <b>Rubisco</b>.</p>',
    eq: 'lumière → ATP + NADPH → sucres',
  },
  photosysteme: {
    quote: 'Certaines de mes copines finissent ici. Scindées. Moi, cette fois, je passe à côté.',
    science: '<p>La lumière arrache un électron à la chlorophylle du <b>photosystème II</b>. Pour le remplacer, un petit groupe d’atomes de manganèse et de calcium oxyde l’eau. Il faut <b>quatre flashs</b> pour briser deux molécules et libérer un O₂.</p><p>L’O₂ que nous respirons vient donc de l’eau, idée suggérée par marquage isotopique en 1941, confirmée ensuite. Moins de 1 % de l’eau absorbée finit ainsi.</p>',
    eq: '2 H₂O → O₂ + 4 H⁺ + 4 e⁻',
  },
  bulles: {
    quote: 'Je glisse dans le puisard. Un bain de fines bulles, une lampée d’oxygène.',
    science: '<p>Au point bas, deux anneaux diffusent 60 L d’air par minute. Plus les bulles sont <b>fines</b>, plus la surface d’échange est grande par litre d’air.</p><p>Le transfert ralentit à l’approche de la saturation, soit environ 9,1 mg/L à 20 °C. Les bulles chassent aussi le CO₂.</p>',
    eq: 'vitesse de dissolution ∝ (saturation − O₂ dissous)',
  },
  lentilles: {
    quote: 'Je nourris très exactement ceux qui m’ont salie. De la rancune bien recyclée.',
    science: '<p><i>Lemna minor</i> est une plante à fleurs réduite à une fronde et une racine. Elle se multiplie par <b>bourgeonnement</b> et double en 2 à 3 jours dans de bonnes conditions.</p><p>Elle préfère l’ammonium et peut fournir 10 à 30 % de la ration des carpes : la boucle nutritive se referme.</p>',
    eq: 'N(t) = N₀ · 2^(t / 2 à 3 j)',
  },
  retour: {
    quote: 'C’est donc terminé, bonne soirée, vous pouvez… attendez. Encore un tour, oui.',
    science: '<p>La pompe me relève vers les cuves : les <b>nutriments</b> tournent en boucle.</p><p>Le cycle n’est pourtant pas fermé. L’aliment y fait entrer de la matière, les récoltes en font sortir, et l’eau elle-même s’échappe par les feuilles. C’est un <b>système ouvert</b>, entretenu par un flux d’énergie.</p>',
    eq: 'aliment + lumière → poissons + récoltes + chaleur',
  },
  stomate: {
    quote: 'Et puis, en plein tour, une feuille m’aspire. Une petite bouche… un stomate.',
    science: '<p>À la lumière bleue, les <b>cellules de garde</b> expulsent des H⁺, accumulent K⁺, puis se gonflent d’eau. Leur paroi inégale les courbe : l’ostiole s’ouvre.</p><p>En cas de sécheresse, l’<b>acide abscissique</b> provoque l’effet inverse. La plante arbitre sans cesse entre gagner du CO₂ et perdre de l’eau.</p>',
    eq: 'entrée de K⁺ → entrée d’eau par osmose → ouverture',
  },
  envol: {
    quote: 'Zéro goutte perdue, que je disais. Eh bien, voilà la première. Moi.',
    science: '<p>Plus de 95 % de l’eau absorbée est <b>transpirée</b>. Ce n’est pas du gaspillage : ce flux tire les minéraux et refroidit la feuille.</p><p>Dans un système iAVs, l’évapotranspiration emporte environ <b>1 à 3 %</b> du volume total par jour. Il faut donc un appoint régulier.</p>',
    eq: 'chaleur latente ≈ 2,45 MJ par kg d’eau',
  },
  ascendance: {
    quote: 'Je me disperse, je me refroidis. En bas, le bipède rajoute de l’eau. Forcément.',
    science: '<p>L’air humide est plus <b>léger</b> que l’air sec : H₂O pèse 18 g/mol, contre 29 pour l’air. Il monte, se détend et se refroidit.</p><p>Une molécule d’eau reste en moyenne 8 à 10 jours dans l’atmosphère : assez pour changer de continent.</p>',
    eq: '≈ −10 °C par km (air non saturé)',
  },
  condensation: {
    quote: 'On se serre autour d’un grain de poussière. À cent mille milliards, on commence à se voir.',
    science: '<p>Sans support, la vapeur condense mal : une surface très courbe s’évapore trop vite. Un <b>noyau de condensation</b> d’environ 0,1 µm lève l’obstacle.</p><p>Une gouttelette de 10 µm de rayon réunit déjà environ <b>140 000 milliards de molécules</b> d’eau. Et il faut environ un million de ces gouttelettes pour former une seule goutte de pluie : plus de cent milliards de milliards de molécules.</p>',
    eq: 'gouttelette ≈ 1,4 × 10¹⁴ molécules · goutte de pluie (1 mm) ≈ 1,4 × 10²⁰',
  },
  pluie: {
    quote: 'Et on redescend. Rivière, nappe, océan… le circuit des grandes.',
    science: '<p>Les gouttelettes entrent en <b>collision</b> et fusionnent. Assez lourdes, elles tombent, puis ruissellent, s’infiltrent ou repartent par les plantes.</p><p>Sur les continents, les végétaux renvoient une large part de la pluie vers l’atmosphère : le cycle de l’eau est aussi un cycle <b>biologique</b>.</p>',
    eq: 'précipitations = évapotranspiration + écoulement ± stock',
  },
  dinosaure: {
    quote: 'J’ai désaltéré un dinosaure, un matin, il y a très, très longtemps. J’étais là.',
    science: '<p>Les dinosaures non aviens disparaissent il y a <b>66 millions d’années</b>. L’eau qu’ils ont bue a rejoint le cycle global, et les océans ont eu largement le temps de tout mélanger.</p><p>Il est donc très probable qu’un verre d’eau contienne des atomes passés par l’un d’eux.</p>',
    eq: '1 verre (250 mL) ≈ 8 × 10²⁴ molécules',
  },
  glace: {
    quote: 'J’ai dormi au fond d’un glacier, à compter les siècles comme d’autres comptent les moutons.',
    science: '<p>Dans la <b>glace Ih</b>, chaque molécule tient quatre voisines dans un réseau hexagonal, plus vide que le liquide : la glace flotte.</p><p>En Antarctique, une carotte couvre 800 000 ans. Les rapports <b>isotopiques</b> de l’eau (²H, ¹⁸O) y enregistrent les températures passées.</p>',
    eq: 'ρ(glace) ≈ 0,917 < ρ(eau) ≈ 1,00 g/cm³',
  },
  etoile: {
    quote: 'Mon oxygène est né dans une étoile. Mes hydrogènes, eux, ont connu le tout début.',
    science: '<p>Les noyaux d’<b>hydrogène</b> datent des tout premiers instants de l’Univers. L’<b>oxygène</b> est fabriqué dans les étoiles massives, puis dispersé à leur mort.</p><p>Une part de l’eau du Système solaire serait même <b>plus ancienne que le Soleil</b>. Sur Terre, des zircons suggèrent qu’elle coule depuis 4,3 à 4,4 milliards d’années.</p>',
    eq: '¹²C + ⁴He → ¹⁶O + γ',
  },
  atomes: {
    quote: 'Suis-je la même molécule ? Pas vraiment. Mes atomes changent de partenaires. Mais eux, ils tournent toujours.',
    science: '<p>Une molécule d’eau n’est pas éternelle : à pH neutre, elle échange un <b>proton</b> avec ses voisines environ toutes les millisecondes. La photosynthèse la scinde, la respiration en reforme.</p><p>Ce qui se conserve, dans toute la chimie du vivant, ce sont les <b>atomes</b>. Lavoisier avait raison, à cette échelle.</p>',
    eq: 'H₂O + H₂O ⇌ H₃O⁺ + OH⁻',
  },
  atelier: {
    quote: 'À vous de jouer',
    science: '<p>Choisissez une <b>échelle</b> pour entrer dans la molécule : l’atome, son noyau, puis un proton. Ou choisissez <b>avec qui</b> elle se trouve : la 3D montre comment elle s’oriente.</p><p>Au premier choix, la lecture passe en manuel. La barre d’espace la relance.</p><p>Les distances entre molécules sont à l’échelle ; le noyau est très agrandi.</p>',
    eq: 'molécule > atome > noyau > proton > quarks',
  },
  epilogue: {
    quote: 'Vous ne me buvez pas vraiment : vous me prêtez un corps pour le prochain tour. Encore un ? Allez… encore un.',
    science: '<p>Une branchie, trois enzymes, un grain de sable, un poil absorbant, un stomate : à chaque étape, un <b>gradient</b> fait avancer la matière, et un être vivant l’entretient.</p><p>L’aquaponie met ces échanges dans 24 m². La planète fait la même chose, en plus grand.</p>',
    eq: 'respiration : C₆H₁₂O₆ + 6 O₂ → 6 CO₂ + 6 H₂O',
  },
};
