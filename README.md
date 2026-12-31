# École de musique

Application pour apprendre la musique en jouant, avec un mode enfant et un mode adulte. Elle fonctionne dans le navigateur, s'installe sur téléphone et ordinateur, et marche hors ligne après la première ouverture.

**Ouvrir l'application :** https://ngoubier.github.io/Musch/

## Ce que contient le prototype

- **Piano** : jeu libre et trois morceaux guidés.
- **Batterie** : pads et métronome.
- **Oreille** : 3 jeux pour l'enfant, 5 exercices pour l'adulte.
- **Rythme** : écouter une mesure puis la frapper, avec mesure du retard du son de l'appareil.

La progression reste sur l'appareil. Rien n'est envoyé.

## Méthode

Le projet avance par petites améliorations continues : maquette validée, développement, test d'utilisabilité, correction. Voir [docs/methode.md](docs/methode.md).

## Développement

HTML, CSS et JavaScript, sans étape de compilation.

- Lancer en local : `npx http-server .`
- Tester : `npm i playwright && node tests/parcours.cjs`
- Publier : augmenter la version sémantique dans `js/version.js`, puis pousser sur `main`. GitHub Actions lance les tests, puis met en ligne. Si un test échoue, la version en ligne ne change pas.

## Sons et police

- Piano : [Upright Piano KW](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html), projet FreePats, licence CC0.
- Batterie : sons calculés par l'application.
- Police : Bricolage Grotesque, licence OFL (`fonts/OFL.txt`).
