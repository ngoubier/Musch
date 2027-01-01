# École de musique

Application pour apprendre la musique en jouant, avec un mode enfant et un mode adulte. Elle fonctionne dans le navigateur, s'installe sur téléphone et ordinateur, et marche hors ligne après la première ouverture.

**Ouvrir l'application :** https://ngoubier.github.io/Musch/

## Ce que contient le prototype

- **Profils** : chacun a son nom, son image, son mode enfant ou adulte et sa progression.
- **Leçons** : 34 pour l'enfant, 50 pour l'adulte, de deux minutes chacune, suivies d'un exercice.
- **Séance du jour** : révisions à 1, 3 et 7 jours, une leçon nouvelle, son exercice, un morceau. Un bouton mène à la suite après chaque étape.
- **Test de niveau** (adulte) : quatre domaines, chacun s'arrête à la première notion non acquise. Les leçons déjà sues sont passées.
- **Espace parents** : la semaine de chaque enfant, ce qui est à reprendre ensemble, une pause à proposer après 15, 20 ou 30 minutes.
- **Lecture** : reconnaître les notes en clé de sol et de fa, les armures et les intervalles, retrouver la partition d'une mesure entendue.
- **Jeu** : chaque leçon ajoute un musicien ou une piste à un morceau. Missions du jour, défi, niveaux et badges. On ne perd jamais rien.
- **Piano** : 8 morceaux pour l'enfant, 10 pour l'adulte, découpés en phrases. Écouter, jouer pas à pas (la partition attend la bonne touche), puis en rythme avec une couleur par note. L'adulte revoit la mesure la moins réussie. Et un jeu libre.
- **Guitare et basse** : un manche à toucher, des accords à placer puis à gratter, des suites et des lignes à jouer en rythme avec la batterie.
- **Clavier MIDI** : un vrai clavier joue les morceaux, le jeu libre et l'improvisation, sur les navigateurs qui le permettent.
- **Batterie** : pads et métronome.
- **Oreille** : 7 jeux pour l'enfant, 9 exercices pour l'adulte.
- **Rythme** : des motifs qui tournent en boucle, 6 niveaux pour l'enfant et 10 pour l'adulte, avec les mesures à 3/4 et 6/8 et les triolets. Les notes s'allument au moment de frapper, et chaque frappe prend une couleur selon sa précision. Le retard du son de l'appareil est mesuré.
- **Chant** : l'application écoute au micro et montre si la voix est trop haute ou trop basse. 3 jeux pour l'enfant, 4 exercices pour l'adulte.
- **Accords** : l'enfant trace un chemin d'accords-personnages qui rentre à la maison, l'adulte construit une suite de quatre accords avec, pour chacun, la façon dont il s'enchaîne. Des suites associées à des émotions, et un jeu pour les reconnaître.
- **Accords enrichis** : diminués, augmentés, suspendus, 7e, 9e, 11e et 13e. L'adulte voit les notes de seize accords, les entend seuls puis dans une phrase, enrichit une suite et s'entraîne à l'oreille sur trois niveaux. L'enfant bâtit une tour de notes qu'il agrandit, serre ou étire.
- **Composer** : l'enfant invente une chanson en choisissant à l'oreille un début, une suite et une fin. L'adulte écrit huit mesures sur une portée, avec les accords au-dessus, toutes les durées de la ronde à la double croche, les notes pointées et les silences. Douze mélodies gardées par profil.
- **Atelier du son** : l'enfant fabrique des voix de créatures avec trois réglages, l'adulte sculpte un son sur un synthétiseur simplifié. Un jeu pour retrouver un son caché, et une banque de cinq sons par profil, réutilisables dans l'orchestre de l'adulte, l'arrangement et l'improvisation.
- **Improviser** : cinq notes qui vont toujours bien sur un accompagnement. Jeu libre, ou questions et réponses.
- **Studio** : enregistrer un instrument de l'application avec le rond rouge, ou sa voix et un vrai instrument au micro. Écouter, renommer, partager en WAV. Trois minutes par prise, vingt prises par profil.
- **Sauvegarde** : un fichier avec tous les profils, à reprendre sur un autre appareil. La reprise garde le meilleur des deux côtés.
- **Orchestre** : l'enfant dirige huit musiciens et devine qui joue, l'adulte distribue mélodie, contre-chant, harmonie et basse selon les tessitures, avec un conseil à chaque choix.
- **Arrangement** : l'enfant remplit les wagons d'un train de musiciens, l'adulte construit une chanson en six sections et six pistes, avec trois styles et deux harmonies.

La progression reste sur l'appareil. Pendant les exercices de chant, la voix est analysée sans être enregistrée. Les prises du studio restent sur l'appareil tant qu'on ne les partage pas.

## Méthode

Le projet avance par petites améliorations continues : maquette validée, développement, test d'utilisabilité, correction. Voir [docs/methode.md](docs/methode.md).

## Développement

HTML, CSS et JavaScript, sans étape de compilation.

- Lancer en local : `npx http-server .`
- Tester : `npm i playwright && node tests/parcours.cjs && node tests/lecons.cjs && node tests/hauteur.mjs && node tests/chant.cjs && node tests/jeu.cjs && node tests/profils.cjs && node tests/son.cjs && node tests/orchestre.cjs && node tests/arrangement.cjs && node tests/accords.cjs && node tests/composer.cjs && node tests/enrichis.cjs && node tests/piano.cjs && node tests/studio.cjs && node tests/seance.cjs && node tests/notions.cjs && node tests/cordes.cjs && node tests/proteger.cjs`
- Publier : augmenter la version sémantique dans `js/version.js`, puis pousser sur `main`. GitHub Actions lance les tests, puis met en ligne. Si un test échoue, la version en ligne ne change pas.

## Sons et police

- Piano : [Upright Piano KW](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html), projet FreePats, licence CC0.
- Instruments de l'orchestre : [University of Iowa Musical Instrument Samples](https://theremin.music.uiowa.edu/MIS.html), utilisables sans restriction. Notes coupées, égalisées en volume et compressées. Les timbales sont calculées par l'application.
- Batterie et atelier du son : sons calculés par l'application.
- Police : Bricolage Grotesque, licence OFL (`fonts/OFL.txt`).
- Guitare : Spanish Classical Guitar, et basse : Bass Guitar YR d'Andrea Biasior, projet FreePats (https://freepats.zenvoid.org/), domaine public CC0.
- Clés de sol et de fa : dessins tirés de Noto Music, licence OFL.
