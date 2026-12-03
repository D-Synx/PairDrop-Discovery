<div align="center">
  <img src="discovery-logo.svg" alt="Logo PairDrop Discovery" width="160" height="160">
  <h1>PairDrop Discovery</h1>
  <p><strong>Découvrir. Se connecter. Discuter. Partager. Diffuser.</strong></p>
  <p><a href="../README.md">English</a> · <strong>Français</strong></p>
  <a href="https://ko-fi.com/overstaz"><img src="https://img.shields.io/badge/Ko--fi-Soutenir%20Discovery-FF5E5B?logo=ko-fi&amp;logoColor=white" alt="Soutenir Discovery sur Ko-fi"></a>
</div>

> [!IMPORTANT]
> **Phase actuelle de développement : 0.4 — Fondations de la découverte native (pré-alpha).** La branche principale `master` conserve la base PairDrop héritée. Les nouveautés Discovery sont publiées sur des branches de développement distinctes, sans fusion dans `master` ni version stable distribuée. La découverte sociale publique et la diffusion restent désactivées. Un premier prototype Wi-Fi Android existe sur la branche de développement, sans être installé ni activé dans l'application web standard.

## Avancement du développement

**Actualisation du 3 décembre 2026.** L'intégration complète des conversations privées appairées et de Ghost Protection passe désormais les 13 tests navigateur sous Chromium et Firefox. La phase 0.4 comprend désormais un pont natif Android et un premier navigateur de services Wi-Fi DNS-SD. Ces avancées concernent les branches de développement et non une version stable publiée.

| Version | Développements réalisés | Validation / étape restante |
| :--- | :--- | :--- |
| **0.1 — Foundation** | Transferts Classic, tests de signalisation, autorisation des salons et contrôles du moteur | Node.js 22/24 et régressions Chromium/Firefox validés ; WebKit et critères de publication à résoudre |
| **0.2 — Discovery** | Commutation Classic/Discovery, navigation responsive, thèmes clair/sombre, radar interactif, 28 particules décoratives, balayage et ondes, profil local et 12 avatars intégrés | Tests principaux d'interface et d'animation réussis sous Chromium, Firefox et les deux environnements WebKit du dernier bilan terminé |
| **0.3 — Ghost Protection** | Identité ECDSA P-256 par périmètre, blocage IndexedDB, capacités authentifiées, consentement mutuel, anti-spam, réglages Ghost et aperçu de conversations privées appairées | Parcours complet de conversation privée et régression des écritures de confidentialité validés sous Chromium/Firefox ; WebKit et appareils physiques restent à valider |
| **0.4 — Découverte native** | [Cycle de vie, registre temporaire, pont WebView Android et recherche de services Wi-Fi DNS-SD](https://github.com/D-Synx/PairDrop-Discovery/blob/750d6947f611672563feb5e4958650af3be0a1f8/docs/discovery-native.md) | 41 tests Node réussis au premier lancement du pont ; compilation Android en attente après correctif SDK ; BLE et essais physiques à réaliser |
| **0.5 — Social** | Premier prototype de texte privé entre appareils déjà appairés (dans la phase 0.3) | Messagerie complète, salons et modération à développer |

### Derniers résultats des tests

[Dernier bilan terminé 47031662683](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47031662683) — 3 décembre 2026.

| Environnement | Résultat |
| :--- | :--- |
| Chromium / Linux | **13 / 13 tests navigateur réussis** |
| Firefox / Linux | **13 / 13 tests navigateur réussis** |
| WebKit / Linux | 7 / 13 réussis ; six échecs d'établissement WebRTC |
| WebKit / macOS | 7 / 13 réussis ; six échecs d'établissement WebRTC |
| Node.js 22 et 24 | 36 / 36 tests réussis |
| Audit des dépendances de production | Réussi |

Le [premier lancement du pont Android 47039506202](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47039506202) valide les **41 tests Node** (dont cinq nouveaux tests simulant le pont natif), les tâches Chromium/Firefox et l'audit npm. La tâche Android a échoué avant la compilation du code, faute d'outils SDK installés. La configuration est corrigée ; le [nouveau lancement 47039654386](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47039654386) est en attente. WebKit et les essais sur appareils physiques restent des conditions de publication. L'audit npm ne constitue pas un audit de sécurité complet.

### Nouveau développement — Wi-Fi Android (3 décembre 2026)

Le [commit b161355](https://github.com/D-Synx/PairDrop-Discovery/commit/b161355e8c1b671e1b77f1c64b5abf8293304869) ajoute une bibliothèque Java/Gradle indépendante pour Android 13+ (API 33), un pont WebView borné lié à une origine HTTPS autorisée et un navigateur de services Wi-Fi DNS-SD sur le réseau Wi-Fi actif, au premier plan. La découverte se limite au type de service Discovery et aux identifiants temporaires ; aucune résolution ni conservation d'adresse réseau ou de nom d'appareil. Consentement natif, vérification des permissions, annulation, bail renouvelable de 12 secondes et durée maximale de deux minutes. Les [correctifs suivants](https://github.com/D-Synx/PairDrop-Discovery/commit/750d6947f611672563feb5e4958650af3be0a1f8) traitent les délais et l'installation du SDK dans la CI.

Il s'agit de code source, pas d'un APK installé ni d'un scanner validé sur appareil physique. L'interface Android de consentement, l'annonce de services, le scanner BLE et le raccordement au radar restent à développer. Voir la [documentation native](https://github.com/D-Synx/PairDrop-Discovery/blob/750d6947f611672563feb5e4958650af3be0a1f8/docs/discovery-native.md).

### Périmètre actuel de Ghost

Le canal social expérimental est distinct des transferts Classic. Une session doit nécessiter un appairage existant, l'ouverture volontaire du panneau de protection, l'acceptation d'une invitation et la confirmation mutuelle des clés pseudonymes vérifiées. Ghost et le blocage local sont conçus pour interrompre ces sessions sociales. **Ghost ne masque ni la présence Classic ni les signaux radio** ; un nouvel appairage ou une réinitialisation du stockage peut changer l'identité par périmètre. Aucune diffusion publique, divulgation automatique d'identité ni conservation permanente des conversations n'est activée. Le parcours complet est validé sous Chromium et Firefox ; la validation multiplateforme et sur appareils physiques reste ouverte.

### Branches de développement et prochaines étapes

- [0.1 Foundation](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.1-foundation) — moteur réseau et tests de référence.
- [0.2 Interface](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.2-interface) — interface responsive et radar animé.
- [0.3 Protection — intégration Chromium/Firefox validée](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.3-protection) — identité, blocage, sessions protégées et commandes Ghost.

- [0.4 Découverte native — développement actif](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.4-native) — cycle de vie, observations temporaires, pont natif Android et premier adaptateur Wi-Fi DNS-SD.

Priorités immédiates : compiler et valider la bibliothèque Android, ajouter l'interface native de consentement et l'annonce Wi-Fi, puis implémenter BLE et distinguer dans le radar les appareils détectés, connectés et vérifiés. Résoudre en parallèle les conditions de publication WebKit et sur appareils physiques. Aucune version stable ni fusion dans `master` n'est annoncée.

Documentation technique (en anglais) : [Interface](https://github.com/D-Synx/PairDrop-Discovery/blob/750d6947f611672563feb5e4958650af3be0a1f8/docs/discovery-ui-spec.md) · [Identité](https://github.com/D-Synx/PairDrop-Discovery/blob/750d6947f611672563feb5e4958650af3be0a1f8/docs/discovery-identity.md) · [Protection](https://github.com/D-Synx/PairDrop-Discovery/blob/750d6947f611672563feb5e4958650af3be0a1f8/docs/discovery-protection.md) · [Sessions protégées](https://github.com/D-Synx/PairDrop-Discovery/blob/750d6947f611672563feb5e4958650af3be0a1f8/docs/discovery-social-session.md) · [Feuille de route de développement](https://github.com/D-Synx/PairDrop-Discovery/blob/750d6947f611672563feb5e4958650af3be0a1f8/docs/discovery-roadmap.md).

## Le projet

PairDrop Discovery souhaite faire évoluer PairDrop vers un réseau de proximité libre, simple et respectueux de la vie privée. Un smartphone ou un ordinateur pourra devenir un point de partage, un contact social, un diffuseur de documents, une station radio ou une station multimédia ambulante. Les nouveaux modules seront facultatifs et contrôlés par des interrupteurs ON/OFF, sans compte obligatoire pour les usages locaux.

## Déjà présent dans PairDrop

- Transfert de fichiers, d'images et de textes entre appareils sur un réseau compatible.
- Découverte via la signalisation existante, appairage persistant par code/QR code et salons temporaires permettant des transferts via Internet.
- Demandes de transfert avec acceptation, téléchargements ZIP, aperçus audio/vidéo, intégration aux menus de partage selon la plateforme.
- Nom d'affichage personnalisable, thèmes et traductions, application web installable (PWA), CLI et auto-hébergement.

Voir le [README original au point de départ du fork](https://github.com/D-Synx/PairDrop-Discovery/blob/372814cf19d13dcc77300b23f4ff9f638458bb42/README.md) et le [guide d'utilisation](how-to.md).

## Maquettes de l'interface

**Concepts graphiques — rendu cible, et non captures d'écran de l'application actuelle.** Le radar, les avatars locaux et les commandes de confidentialité ont des implémentations expérimentales sur les branches de développement. Les maquettes complètes et les futurs modules ne sont pas encore distribués.

![PairDrop Discovery — maquette de découverte](concepts/01-discovery.svg)

| Identité et Ghost | Chat et salons |
| --- | --- |
| [![Identité et Ghost](concepts/02-identity-ghost.svg)](concepts/02-identity-ghost.svg) | [![Chat et salons](concepts/03-chat-rooms.svg)](concepts/03-chat-rooms.svg) |

| Data Station | Radio Station |
| --- | --- |
| [![Data Station](concepts/04-data-station.svg)](concepts/04-data-station.svg) | [![Radio Station](concepts/05-radio-station.svg)](concepts/05-radio-station.svg) |

[Voir la galerie complète, avec la future Media Station](concepts/README.md).

## DropBond — garder le lien au-delà de la proximité (prévu)

**Rencontrez-vous à proximité. Gardez le lien partout.** Issu du concept Chaining-Drop, DropBond est une relation de contact privée et durable, distincte d'un compteur de followers ou d'un abonnement payant. Rencontrez-vous, demandez ou acceptez un lien, puis retrouvez-vous via Internet grâce à un service de signalisation compatible lorsque les deux personnes sont joignables. L'acceptation manuelle est la règle par défaut ; l'acceptation automatique facultative concernera d'abord les appareils appairés, vérifiés et explicitement approuvés. Ghost, le blocage, la suppression du lien et la désactivation de l'accès distant priment sur l'acceptation et la reconnexion. Les contacts hors ligne restent listés, sans promesse de connexion permanente, de réception automatique de fichiers ou de livraison hors ligne.

**Ajouté à la feuille de route 0.5 Social le 3 décembre 2026.** Fonction proposée, non implémentée. Voir la [spécification technique DropBond](https://github.com/D-Synx/PairDrop-Discovery/blob/85e3a5fc7a48e86e12c0930276bbf58c3274e39a/docs/discovery-dropbond.md). La découverte native 0.4 reste la priorité de développement.

## DropRooms — canaux de discussion modérés (prévu)

Créez un canal de discussion privé et invitez des participants. Le propriétaire choisit des contacts DropBond vérifiés et de confiance comme modérateurs, avec leur accord explicite. Les modérateurs pourront retirer des messages, rendre temporairement muet un membre perturbateur, l'expulser ou le bannir, même en l'absence du propriétaire si un service de salon autorisé reste joignable. Le propriétaire peut révoquer les rôles à tout moment. Un modérateur ne pourra ni s'attribuer davantage de droits ni agir contre le propriétaire ou un autre modérateur.

Les droits du salon sont distincts des liens personnels DropBond ; le serveur devra vérifier les autorisations, les rôles et les bannissements. Ghost et le blocage personnel restent indépendants. Les canaux sont privés par défaut ; leur ouverture publique nécessitera des validations de sécurité et de modération supplémentaires.

**Ajouté à la feuille de route 0.5 Social. Fonction planifiée, non implémentée.** Voir la [spécification DropRooms](https://github.com/D-Synx/PairDrop-Discovery/blob/a742d21a711a0711f7181ea82a4087ae94e4866f/docs/discovery-droprooms.md).

### Admirateur secret — participation anonyme (prévu)

Rejoignez un DropRoom sous un pseudonyme temporaire propre au salon, avec un avatar neutre, plutôt que sous votre profil habituel, lorsque le propriétaire l'autorise. Celui-ci peut autoriser ou interdire les admirateurs secrets avant l'ouverture du salon ou pendant la discussion. L'admission anonyme est désactivée par défaut. La désactiver expulse automatiquement les admirateurs secrets déjà présents et refuse les nouvelles demandes anonymes, sans révéler leur pseudonyme habituel. Revenir en mode normal nécessite un accord explicite et une nouvelle admission autorisée. Les modérateurs peuvent toujours rendre muet, expulser ou bannir ces membres grâce à des références opaques propres au salon. Il s'agit d'une pseudonymité vis-à-vis des autres participants, pas d'une garantie d'anonymat envers le service d'hébergement.

**Prévu pour la 0.5 Social ; non implémenté.** Voir la [spécification Admirateur secret](https://github.com/D-Synx/PairDrop-Discovery/blob/18631b23c35e48815ae946d971e3fec7d777e3ab/docs/discovery-secret-admirer.md).

## Fonctionnalités prévues

Ce tableau décrit les capacités cibles du projet, et non une version disponible. Voir l'[avancement du développement](#avancement-du-développement) pour distinguer les prototypes codés des fonctions planifiées.

| Module | Description |
| :--- | :--- |
| Discovery | Un interrupteur pour la découverte sociale Wi-Fi et Bluetooth lorsque la plateforme le permet ; particules et indicateurs accessibles. |
| Identité | Pseudonyme et avatars animaliers dessinés, ludiques, gratuits, intégrés localement. |
| Informations | Affichage facultatif du transport, du type d'appareil et de la proximité estimée ; contrôle distinct des informations que l'on accepte de diffuser. |
| Passive Ghost Protection | Invisibilité sociale facultative, blocage silencieux et persistant, disparition mutuelle dans les clients compatibles lorsque le protocole le permet, refus des demandes indésirables. |
| Social | Messagerie privée sur consentement, salons de discussion, partage de fichiers et outils de modération. |
| Data Broadcast | Catalogue de documents sélectionnés, consultable sans conversation ni appairage persistant. |
| Radio Broadcast | Station radio personnelle diffusant une playlist audio avec écoute indépendante du chat. |
| Internet Broadcast | Diffusion distante volontaire, liens et QR codes, relais adaptés. |
| Media Broadcast | Vidéo, galeries d'images et diaporamas dans une version ultérieure. |

Le mode **diffuseur uniquement** permettra de couper les invitations à discuter et les demandes de fichiers entrantes tout en laissant accessibles les contenus volontairement publiés. Le mode classique restera disponible.

La distance Bluetooth sera approximative, jamais assimilée à une localisation exacte. Le Ghost Mode protège la visibilité dans l'application, pas contre les scanners radio externes. Le consentement, la protection contre le harcèlement et la modération doivent précéder l'ouverture sociale publique. La diffusion sur Internet sera désactivée par défaut ; seuls les contenus que l'utilisateur a le droit de diffuser devront être publiés.

## Ordre d'implémentation

| Version | Priorité | Objectif | État |
| :--- | :--- | :--- | :--- |
| 0.1.0 Alpha | P0 | Fondations, audit, installation et tests de référence | Base implémentée ; critères de publication ouverts |
| 0.2 | P1 | Discovery, pseudonymes, avatars et particules | Interface expérimentale implémentée ; tests UI réussis |
| 0.3 | P1 | Ghost, blocage, consentement et anti-spam | Intégration Chromium/Firefox validée ; WebKit et appareils physiques à valider |
| 0.4 | P1 | Découverte native Bluetooth/Wi-Fi, proximité | Prototype Wi-Fi Android codé ; compilation, essais physiques et BLE à réaliser |
| 0.5 | P2 | Messagerie, contacts DropBond et DropRooms | Prototype appairé validé ; DropBond et salons planifiés |
| 0.6 | P2 | Diffusion de données | Planifié |
| 0.7 | P3 | Radio et playlists | Planifié |
| 0.8 | P3 | Diffusion sur Internet | Planifié |
| 0.9 | P4 | Vidéo, images et diaporamas | Planifié |
| 1.0 | Stable | Sécurité, performances, accessibilité et distribution | Planifié |

Voir la [feuille de route technique détaillée](https://github.com/D-Synx/PairDrop-Discovery/blob/750d6947f611672563feb5e4958650af3be0a1f8/docs/discovery-roadmap.md). Chaque version devra être testée avant de passer à la suivante.

## Architecture et démarrage

Le projet part de HTML/CSS/JavaScript, Node.js/Express, WebSockets, WebRTC et d'une PWA. Les plateformes cibles sont le Web, Windows, Linux, macOS, Android et iOS, selon leurs capacités. La découverte Bluetooth entre utilisateurs nécessitera probablement des composants natifs. Le fonctionnement sans Internet nécessite un serveur local de signalisation ou un mécanisme natif adapté ; la diffusion distante à grande échelle peut nécessiter un relais média.

Pour exécuter la base PairDrop héritée, avec une version LTS prise en charge de Node.js :

```bash
git clone https://github.com/D-Synx/PairDrop-Discovery.git
cd PairDrop-Discovery
npm ci
npm start
```

Ouvrir `http://localhost:3000` sur l'hôte. Consulter le [guide d'auto-hébergement](host-your-own.md) pour HTTPS et les accès réseau. Les exemples d'images Docker de ce guide sont ceux du projet original. Aucune version stable de Discovery n'est distribuée pour le moment.

### Tester localement la branche expérimentale

Réservé aux développeurs et testeurs, avec Node.js 22 ou 24. Utiliser un dossier séparé ; la préversion 0.3 a passé les tests Chromium/Firefox, mais WebKit et les essais physiques restent à valider. Pour suivre le développement 0.4, utiliser la branche séparée `discovery/0.4-native`, dont les nouveaux tests sont en attente. Ne pas exposer cette pré-alpha comme service de production.

```bash
git clone --branch discovery/0.3-protection https://github.com/D-Synx/PairDrop-Discovery.git PairDrop-Discovery-dev
cd PairDrop-Discovery-dev
npm ci
npm test
npm start -- --localhost-only
```

Ouvrir `http://localhost:3000` sur l'hôte. L'interface Discovery est facultative. Pour les essais entre plusieurs appareils, consulter les [notes Foundation](https://github.com/D-Synx/PairDrop-Discovery/blob/750d6947f611672563feb5e4958650af3be0a1f8/docs/discovery-foundation.md) et configurer un point d'accès local sécurisé approprié.

## Participer et soutenir

Les contributions sont bienvenues : [signaler un problème ou proposer une fonctionnalité](https://github.com/D-Synx/PairDrop-Discovery/issues), [pull requests](https://github.com/D-Synx/PairDrop-Discovery/pulls), [règles de contribution](../CONTRIBUTING.md).

<div align="center">
  <a href="https://ko-fi.com/overstaz"><img src="https://img.shields.io/badge/Offrir%20un%20caf%C3%A9-OverStaz%20%2F%20Discovery-FF5E5B?style=for-the-badge&amp;logo=ko-fi&amp;logoColor=white" alt="Soutenir OverStaz et PairDrop Discovery sur Ko-fi"></a>
  <br>
  <a href="https://www.buymeacoffee.com/pairdrop"><img src="https://img.shields.io/badge/Offrir%20un%20caf%C3%A9-PairDrop%20original-4389ef?style=for-the-badge&amp;logo=buymeacoffee&amp;logoColor=white" alt="Soutenir le créateur de PairDrop"></a>
</div>

PairDrop Discovery est maintenu par [D-Synx](https://github.com/D-Synx). Les dons à OverStaz soutiennent ce fork ; les dons au PairDrop original soutiennent son propre mainteneur. Le projet reste libre et les dons facultatifs.

Merci à [schlagmichdoch et aux contributeurs de PairDrop](https://github.com/schlagmichdoch/PairDrop) et à [RobinLinus et aux contributeurs de Snapdrop](https://github.com/RobinLinus/snapdrop). Le fork conserve la [licence GPL-3.0](../LICENSE), l'historique Git et les [notices des bibliothèques tierces](../licenses/). Il ne s'agit pas d'une publication officielle du projet upstream.
