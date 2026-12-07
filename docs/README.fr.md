<div align="center">
  <img src="discovery-logo.svg" alt="Logo PairDrop Discovery" width="160" height="160">
  <h1>PairDrop Discovery</h1>
  <p><strong>Découvrir. Se connecter. Discuter. Partager. Diffuser.</strong></p>
  <p><a href="../README.md">English</a> · <strong>Français</strong></p>
  <a href="https://ko-fi.com/overstaz"><img src="https://img.shields.io/badge/Ko--fi-Soutenir%20Discovery-FF5E5B?logo=ko-fi&amp;logoColor=white" alt="Soutenir Discovery sur Ko-fi"></a>
</div>

> [!IMPORTANT]
> **Version de développement 0.5.0-preview.4.** PairDrop Discovery est un fork indépendant de PairDrop 1.11.3. Cette branche fournit un client web testable et un APK Android de développement.

## Essayer l’interface Discovery

Ouvrez **Discovery** dans le client web. Le bouton principal du radar propose d’associer un appareil. Dès qu’un appareil est connecté, il ouvre la liste des destinataires pour le partage. **Chat** donne accès à la messagerie protégée, et **Profil** regroupe les avatars locaux et **Mes liens** DropBond. Le menu **⋯** contient les outils et options d’affichage. **Classic** ramène à l’interface PairDrop habituelle.

L’APK de test nécessite Android 13 ou plus récent et embarque l’interface Discovery avec le [transport PairDrop Origin](discovery-transport.md). Ouvrez **Options réseau** pour accéder aux commandes Wi-Fi et Bluetooth, qui demandent un accord explicite. Les photos passent par le transfert de fichiers actuel. Les pièces jointes dans le chat protégé, les salons modérés et la diffusion figurent dans la [feuille de route](discovery-roadmap.md).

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

## DropBond — garder le lien au-delà de la proximité (prévu)

**Rencontrez-vous à proximité. Gardez le lien partout.** Issu du concept Chaining-Drop, DropBond est une relation de contact privée et durable : se rencontrer via Discovery, demander ou accepter un lien, puis se retrouver par Internet via un service de signalisation compatible lorsque les deux personnes sont joignables. L'acceptation manuelle est la règle par défaut ; l'acceptation automatique facultative concernera d'abord les appareils appairés, vérifiés et explicitement approuvés. Ghost, le blocage et la suppression du lien priment sur l'acceptation et la reconnexion. Un contact hors ligne reste dans la liste sans prétendre qu'une connexion est active en permanence. Ni compteur public de followers, ni abonnement payant, ni réception automatique de fichiers.

Le panneau expérimental **Mes liens** de la **0.5 Social** gère le registre local signé. Le rendez-vous sur Internet et la disponibilité en arrière-plan restent prévus. Voir la [spécification technique en anglais](discovery-dropbond.md).

## DropRooms — canaux de discussion modérés (prévu)

Créez un canal de discussion privé et invitez des participants. Le propriétaire peut sélectionner des contacts DropBond vérifiés et de confiance comme modérateurs ; chacun doit accepter ce rôle. Les modérateurs pourront retirer des messages, rendre temporairement muet un membre perturbateur, l'expulser ou le bannir du canal, même en l'absence du propriétaire lorsqu'un service de salon autorisé reste joignable. Le propriétaire garde le contrôle des rôles et peut les révoquer à tout moment. Un modérateur ne pourra ni s'attribuer davantage de droits ni agir contre le propriétaire ou un autre modérateur.

Les droits du salon sont distincts des liens personnels DropBond. Le service de salon de confiance devra vérifier les autorisations à chaque action ; Ghost et le blocage personnel restent des protections indépendantes. Les canaux sont privés par défaut ; l'ouverture publique nécessitera des validations de sécurité et de modération supplémentaires.

**Prévu pour la 0.5 Social ; non implémenté.** Voir la [spécification technique DropRooms](discovery-droprooms.md).

### Admirateur secret — participation anonyme (prévu)

Un participant peut demander à rejoindre un DropRoom sous un pseudonyme temporaire propre au salon, avec un avatar neutre, plutôt que sous son profil habituel. Le propriétaire peut autoriser ou interdire les admirateurs secrets avant l'ouverture du salon ou pendant une discussion. L'admission anonyme est désactivée par défaut ; la désactiver expulse automatiquement les admirateurs secrets déjà présents et refuse les nouvelles demandes anonymes, sans révéler leur pseudonyme habituel. Revenir en mode normal nécessite un accord explicite et une nouvelle admission autorisée. Les modérateurs peuvent toujours rendre muet, expulser ou bannir ces membres via des références opaques propres au salon. Il s'agit d'une pseudonymité vis-à-vis des autres participants, pas d'une garantie d'anonymat envers le service d'hébergement.

Voir la [spécification Admirateur secret](discovery-secret-admirer.md). Prévu pour la 0.5, non implémenté.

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
| 0.5 | P2 | Messagerie, contacts DropBond et DropRooms | Planifié ; prototype de sessions appairées existant |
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
