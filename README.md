# Lagon Jet — jeu de jet-ski pour Odoo 19

[![tests](https://github.com/Junmodeste/odoo-lagon-jet/actions/workflows/tests.yml/badge.svg)](https://github.com/Junmodeste/odoo-lagon-jet/actions/workflows/tests.yml)
[![Odoo 19](https://img.shields.io/badge/Odoo-19.0-714B67)](https://www.odoo.com)
[![License: LGPL-3](https://img.shields.io/badge/License-LGPL--3-blue.svg)](LICENSE)

🇫🇷 [Français](#français) · 🇬🇧 [English](#english)

![Menu de Lagon Jet dans Odoo](lagon_jet/static/description/menu.png)

## Français

Lagon Jet est un jeu de course en jet-ski en 3D, jouable directement dans Odoo 19 depuis son propre menu.
Affrontez trois pilotes virtuels ou le chrono sur deux slaloms, dans un lagon fictif inspiré d'Assinie.

![Course contre trois adversaires](lagon_jet/static/description/race.png)

### Le jeu

- **Deux modes** : course contre Aya, Noé et Kimi, chacun avec sa vitesse et sa trajectoire, ou contre-la-montre en solo.
- **Deux parcours** : Lagune (900 m, 12 portes) et Pro (1 500 m, 20 portes). Chaque porte manquée ajoute 3 secondes.
- **Classement en direct** : les portraits se réordonnent à chaque dépassement. Le classement final tient compte des pénalités.
- **Records** : le meilleur temps de chaque parcours est gardé dans le navigateur. Aucun score n'est envoyé au serveur.
- **Commandes** : ↑ ou Z pour accélérer, ← → ou Q D pour tourner, ↓ ou S pour freiner, P pour la pause. Sur écran tactile, boutons à l'écran en mode paysage.

### Prérequis

- Odoo 19 (Community ou Enterprise), module `web` uniquement
- Un navigateur récent avec WebGL 2 et l'accélération graphique

### Installation

1. Copiez le dossier `lagon_jet` dans un répertoire de votre `addons_path`.
2. Redémarrez Odoo, activez le mode développeur et mettez à jour la liste des applications.
3. Installez **Lagon Jet**, puis ouvrez le menu Lagon Jet (réservé aux utilisateurs internes).

### Fonctionnement

Une action cliente Owl ouvre le jeu dans un cadre autonome. Le rendu 3D (Three.js r170) et la simulation tournent entièrement dans le navigateur, sans compilation npm ni dépendance Enterprise.
Le son est coupé au lancement. Le menu Musique propose le titre « DJOROBITÉ » de Himra via le lecteur Deezer officiel (choix par défaut), le moteur seul, ou un fichier audio local. Le lecteur Deezer est le seul service externe du jeu : il ne se charge que lorsqu'on active le son avec ce choix.

### Versions supportées

Odoo **19.0**. Testé sur Odoo 19 Community (`odoo:19` + `postgres:16`), à chaque push par GitHub Actions.

### Crédits et licence

- Code du module : [LGPL-3](LICENSE).
- [Three.js](https://threejs.org) r170 et son chargeur RGBELoader, inclus dans `static/lib` sous licence MIT.
- Textures [Poly Haven](https://polyhaven.com/license) sous CC0 : [Kloofendal 38d Partly Cloudy](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky), [Coast Sand 01](https://polyhaven.com/a/coast_sand_01), [Rock Face 03](https://polyhaven.com/a/rock_face_03), [Palm Tree Bark](https://polyhaven.com/a/palm_tree_bark).
- Les jet-skis, les pilotes et leurs portraits sont générés par le code du jeu.

### Auteur

Koffi Modeste Junior — [@Junmodeste](https://github.com/Junmodeste) · [modestekoffi.com](https://www.modestekoffi.com/)

## English

Lagon Jet is a 3D jet ski racing game you play right inside Odoo 19, from its own menu.
Race three AI riders or the clock on two slalom courses, in a fictional lagoon inspired by Assinie, Côte d'Ivoire.

### The game

- **Two modes**: race against Aya, Noé and Kimi, each with their own speed and line, or a solo time trial.
- **Two courses**: Lagune (900 m, 12 gates) and Pro (1,500 m, 20 gates). Each missed gate adds 3 seconds.
- **Live standings**: portraits reorder on every overtake. Final ranking includes penalties.
- **Records**: the best time on each course is kept in the browser. No score is sent to the server.
- **Controls**: ↑ or Z to accelerate, ← → or Q D to steer, ↓ or S to brake, P to pause. On touch screens, on-screen buttons in landscape mode.

### Requirements

- Odoo 19 (Community or Enterprise), `web` module only
- A recent browser with WebGL 2 and hardware acceleration

### Installation

1. Copy the `lagon_jet` folder into a directory of your `addons_path`.
2. Restart Odoo, enable developer mode and update the apps list.
3. Install **Lagon Jet**, then open the Lagon Jet menu (internal users only).

### How it works

An Owl client action opens the game in a standalone frame. 3D rendering (Three.js r170) and simulation run fully in the browser, with no npm build and no Enterprise dependency.
Sound is off at start. The Music menu offers Himra's track "DJOROBITÉ" through the official Deezer player (default), engine sound only, or a local audio file. The Deezer player is the game's only external service: it loads only when sound is turned on with that choice.

### Supported versions

Odoo **19.0**. Tested on Odoo 19 Community (`odoo:19` + `postgres:16`) on every push with GitHub Actions.

### Credits and license

- Module code: [LGPL-3](LICENSE).
- [Three.js](https://threejs.org) r170 and its RGBELoader, bundled in `static/lib` under the MIT license.
- [Poly Haven](https://polyhaven.com/license) textures under CC0 (listed above).
- Jet skis, riders and their portraits are generated by the game code.

### Author

Koffi Modeste Junior — [@Junmodeste](https://github.com/Junmodeste) · [modestekoffi.com](https://www.modestekoffi.com/)
