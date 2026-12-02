<div align="center">
  <img src="discovery-logo.svg" alt="Logo PairDrop Discovery" width="160" height="160">
  <h1>PairDrop Discovery</h1>
  <p><strong>Découvrir. Se connecter. Discuter. Partager. Diffuser.</strong></p>
  <p><a href="../README.md">English</a> · <strong>Français</strong></p>
  <a href="https://ko-fi.com/overstaz"><img src="https://img.shields.io/badge/Ko--fi-Soutenir%20Discovery-FF5E5B?logo=ko-fi&amp;logoColor=white" alt="Soutenir Discovery sur Ko-fi"></a>
</div>

> [!IMPORTANT]
> **Phase Foundation / pré-alpha.** PairDrop Discovery est un fork indépendant de PairDrop 1.11.3. Les fonctionnalités héritées sont présentes dans le code source. Les nouveautés Discovery présentées ci-dessous sont planifiées et ne sont pas encore publiées ni validées.

## Avancement Foundation

Le [lancement 46808368387](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46808368387) valide Node 22/24, l'audit npm et les six tests Chromium/Firefox, dont le radar interactif, les détails locaux et les transferts réels. WebKit macOS valide l'interface seule mais pas WebRTC ; le job Linux a été annulé. Pas encore de release alpha.

La branche `discovery/0.2-interface` ajoute 28 particules décoratives, un balayage lent, des ondes et un réglage local persistant des animations. Les effets s'arrêtent hors de Discovery, hors écran, lorsque le document est masqué ou si la réduction des animations est demandée. Les repères des appareils réels restent indépendants. Le catalogue d'avatars est inchangé. Le serveur vérifie désormais l’appartenance effective aux salons pour les relais et les modifications de salons secrets, et rejette les messages mal formés. C’est un préalable à Ghost, pas une protection complète. Aucun protocole Ghost ou social n'est activé. Tests d'animation et d'autorisation en attente. Voir la [spécification UI](discovery-ui-spec.md).

## Le projet

PairDrop Discovery souhaite faire évoluer PairDrop vers un réseau de proximité libre, simple et respectueux de la vie privée. Un smartphone ou un ordinateur pourra devenir un point de partage, un contact social, un diffuseur de documents, une station radio ou une station multimédia ambulante. Les nouveaux modules seront facultatifs et contrôlés par des interrupteurs ON/OFF, sans compte obligatoire pour les usages locaux.

## Déjà présent dans PairDrop

- Transfert de fichiers, d'images et de textes entre appareils sur un réseau compatible.
- Découverte via la signalisation existante, appairage persistant par code/QR code et salons temporaires permettant des transferts via Internet.
- Demandes de transfert avec acceptation, téléchargements ZIP, aperçus audio/vidéo, intégration aux menus de partage selon la plateforme.
- Nom d'affichage personnalisable, thèmes et traductions, application web installable (PWA), CLI et auto-hébergement.

Voir le [README original au point de départ du fork](https://github.com/D-Synx/PairDrop-Discovery/blob/372814cf19d13dcc77300b23f4ff9f638458bb42/README.md) et le [guide d'utilisation](how-to.md).

## Maquettes de l'interface

**Concepts graphiques — fonctionnalités planifiées, non implémentées.** Radar de découverte, avatars animaliers gratuits, interface commune et contrôle de la confidentialité.

![PairDrop Discovery — maquette de découverte](concepts/01-discovery.svg)

| Identité et Ghost | Chat et salons |
| --- | --- |
| [![Identité et Ghost](concepts/02-identity-ghost.svg)](concepts/02-identity-ghost.svg) | [![Chat et salons](concepts/03-chat-rooms.svg)](concepts/03-chat-rooms.svg) |

| Data Station | Radio Station |
| --- | --- |
| [![Data Station](concepts/04-data-station.svg)](concepts/04-data-station.svg) | [![Radio Station](concepts/05-radio-station.svg)](concepts/05-radio-station.svg) |

[Voir la galerie complète, avec la future Media Station](concepts/README.md).

## Fonctionnalités prévues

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
| 0.1.0 Alpha | P0 | Fondations, audit, installation et tests de référence | En préparation |
| 0.2 | P1 | Discovery, pseudonymes, avatars et particules | Planifié |
| 0.3 | P1 | Ghost, blocage, consentement et anti-spam | Planifié |
| 0.4 | P1 | Découverte native Bluetooth/Wi-Fi, proximité | Planifié |
| 0.5 | P2 | Messagerie et salons sociaux | Planifié |
| 0.6 | P2 | Diffusion de données | Planifié |
| 0.7 | P3 | Radio et playlists | Planifié |
| 0.8 | P3 | Diffusion sur Internet | Planifié |
| 0.9 | P4 | Vidéo, images et diaporamas | Planifié |
| 1.0 | Stable | Sécurité, performances, accessibilité et distribution | Planifié |

Voir la [feuille de route technique détaillée](discovery-roadmap.md). Chaque version devra être testée avant de passer à la suivante.

## Architecture et démarrage

Le projet part de HTML/CSS/JavaScript, Node.js/Express, WebSockets, WebRTC et d'une PWA. Les plateformes cibles sont le Web, Windows, Linux, macOS, Android et iOS, selon leurs capacités. La découverte Bluetooth entre utilisateurs nécessitera probablement des composants natifs. Le fonctionnement sans Internet nécessite un serveur local de signalisation ou un mécanisme natif adapté ; la diffusion distante à grande échelle peut nécessiter un relais média.

Pour exécuter la base PairDrop héritée, avec une version LTS prise en charge de Node.js :

```bash
git clone https://github.com/D-Synx/PairDrop-Discovery.git
cd PairDrop-Discovery
npm ci
npm start
```

Ouvrir `http://localhost:3000` sur l'hôte. Consulter le [guide d'auto-hébergement](host-your-own.md) pour HTTPS et les accès réseau. Les exemples d'images Docker de ce guide sont ceux du projet original. Aucune version Discovery n'est annoncée comme disponible pour le moment.

## Participer et soutenir

Les contributions sont bienvenues : [signaler un problème ou proposer une fonctionnalité](https://github.com/D-Synx/PairDrop-Discovery/issues), [pull requests](https://github.com/D-Synx/PairDrop-Discovery/pulls), [règles de contribution](../CONTRIBUTING.md).

<div align="center">
  <a href="https://ko-fi.com/overstaz"><img src="https://img.shields.io/badge/Offrir%20un%20caf%C3%A9-OverStaz%20%2F%20Discovery-FF5E5B?style=for-the-badge&amp;logo=ko-fi&amp;logoColor=white" alt="Soutenir OverStaz et PairDrop Discovery sur Ko-fi"></a>
  <br>
  <a href="https://www.buymeacoffee.com/pairdrop"><img src="https://img.shields.io/badge/Offrir%20un%20caf%C3%A9-PairDrop%20original-4389ef?style=for-the-badge&amp;logo=buymeacoffee&amp;logoColor=white" alt="Soutenir le créateur de PairDrop"></a>
</div>

PairDrop Discovery est maintenu par [D-Synx](https://github.com/D-Synx). Les dons à OverStaz soutiennent ce fork ; les dons au PairDrop original soutiennent son propre mainteneur. Le projet reste libre et les dons facultatifs.

Merci à [schlagmichdoch et aux contributeurs de PairDrop](https://github.com/schlagmichdoch/PairDrop) et à [RobinLinus et aux contributeurs de Snapdrop](https://github.com/RobinLinus/snapdrop). Le fork conserve la [licence GPL-3.0](../LICENSE), l'historique Git et les [notices des bibliothèques tierces](../licenses/). Il ne s'agit pas d'une publication officielle du projet upstream.
