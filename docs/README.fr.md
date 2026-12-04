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

**Actualisation du 4 décembre 2026.** L'interface DropBond 0.5 passe les tests du parcours appairé, et PairDrop Origin sépare désormais l'interface Android embarquée des serveurs de signalisation standards. Ces avancées concernent les branches de développement et non une version stable publiée.

| Version | Développements réalisés | Validation / étape restante |
| :--- | :--- | :--- |
| **0.1 — Foundation** | Transferts Classic, tests de signalisation, autorisation des salons et contrôles du moteur | Node.js 22/24 et régressions Chromium/Firefox validés ; WebKit et critères de publication à résoudre |
| **0.2 — Discovery** | Commutation Classic/Discovery, navigation responsive, thèmes clair/sombre, radar interactif, 28 particules décoratives, balayage et ondes, profil local et 12 avatars intégrés | Tests principaux d'interface et d'animation réussis sous Chromium, Firefox et les deux environnements WebKit du dernier bilan terminé |
| **0.3 — Ghost Protection** | Identité ECDSA P-256 par périmètre, blocage IndexedDB, capacités authentifiées, consentement mutuel, anti-spam, réglages Ghost et aperçu de conversations privées appairées | Parcours complet de conversation privée et régression des écritures de confidentialité validés sous Chromium/Firefox ; WebKit et appareils physiques restent à valider |
| **0.4 — Découverte native** | [Recherche/annonce Wi-Fi/BLE, radar, consentement et APK debug consolidés](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-native.md) | 47 tests Node et 15 tests par navigateur Chromium/Firefox réussis ; APK compilé ; essais physiques nécessaires |
| **0.5 — Social** | [Registre de contacts DropBond signé et interface appairée](https://github.com/D-Synx/PairDrop-Discovery/blob/962f2feef91858305a1bdf5a096a0f1ffd213485/docs/discovery-dropbond.md) ; texte privé protégé | Interface DropBond et compatibilité serveur d'origine validées sous Chromium/Firefox ; fonctionnalités distantes et essais physiques à réaliser |

### Derniers résultats des tests

[Validation PairDrop Origin, lancement 47266450799](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47266450799) — 4 décembre 2026.

| Environnement | Résultat |
| :--- | :--- |
| Bibliothèque et APK debug embarqué Android (SDK 36) | **Compilation et tests Java réussis** |
| Node.js 22 et 24 | **54 / 54 tests réussis** sur chaque version |
| Chromium / Linux | **18 / 18 tests navigateur réussis** |
| Firefox / Linux | **18 / 18 tests navigateur réussis** |
| WebKit / Linux et macOS | 10 / 18 chacun ; huit échecs d'établissement WebRTC |
| Audit des dépendances de production | Réussi |

Chromium et Firefox valident les échanges de texte et de fichiers dans les deux sens avec le client original, contrôle d'intégrité inclus, ainsi que le parcours DropBond protégé sur le serveur PairDrop 1.11.3 préservé et non modifié. Ce test isolé ne valide pas le service public pairdrop.net en conditions réelles ni les WebView Android physiques.

### Moteur de communication commun

**Un moteur de communication, des fonctionnalités enrichies progressivement.** La première implémentation ajoute l'enveloppe authentifiée facultative content-v1 pour le texte protégé, des identifiants séquentiels par session, le rejet des doublons, un maximum de 16 accusés en attente et un délai de confirmation de 15 secondes. Les clients text-v1 conservent leur format d'origine. L'interface distingue attente, réception par le client distant et réception non confirmée ; ces accusés ne prouvent ni lecture humaine ni stockage. Les commandes DropBond signées réutilisent le même contrôle d'admission entrant. Le transport Classic et la signalisation PairDrop standard restent inchangés.

[Implémentation 0549163](https://github.com/D-Synx/PairDrop-Discovery/commit/05491637fbdca071beed85cf6cec6b8ac8ef8f36) · [Architecture et critères de validation](https://github.com/D-Synx/PairDrop-Discovery/blob/05491637fbdca071beed85cf6cec6b8ac8ef8f36/docs/discovery-communication-core.md) · [CI 47278659286](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47278659286). **60/60 tests Node réussis sur Node 22 et 24 ; audit réussi.** Les confirmations de réception sont en validation navigateur sur les serveurs Discovery et PairDrop d'origine. Compilation Android en attente. WebKit et les essais physiques restent ouverts. Fichiers, images, audio, vidéo, salons et direct prolongeront les mêmes contrats de session et de contrôle via des adaptateurs de contenu appropriés ; ces gestionnaires ne sont pas encore implémentés.

### Nouvelle architecture — PairDrop Origin (4 décembre 2026)

**PairDrop Origin** devient le choix par défaut Android : `https://pairdrop.net` en premier, avec un serveur HTTPS compatible personnalisé en alternative. L'interface complète de Discovery est embarquée dans l'APK, séparément de la signalisation. Un choix de serveur Discovery dédié prépare les optimisations futures ; les deux modes utilisent le protocole standard tant que les nouvelles capacités ne sont pas implémentées. Aucun serveur dédié obligatoire ni changement de serveur silencieux. Le stockage local est isolé par serveur, et le pont natif est accessible uniquement aux fichiers embarqués, jamais à une page web distante.

[Implémentation e87577e](https://github.com/D-Synx/PairDrop-Discovery/commit/e87577e0e8db65b75f5cc593e3f352bd3fcf5e4e) · [Architecture de transport](https://github.com/D-Synx/PairDrop-Discovery/blob/890e568bd4809484b76185edfc2da287079e6eed/docs/discovery-transport.md) · [CI de compatibilité serveur d'origine](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47264253365).

Les nouveaux tests couvrent les échanges de texte et de fichiers entre clients Discovery et d'origine, ainsi que le parcours DropBond protégé sur le serveur de signalisation PairDrop 1.11.3 préservé et non modifié. [**Télécharger PairDrop Discovery 0.5.0-preview.2 APK (ZIP)**](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47266450799/artifacts/15808248284) — [compilation Android](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47264134433) et tests Java réussis ; présence des fichiers de l'interface embarquée vérifiée dans l'APK. Les deux tâches Node et l'audit réussissent. La compatibilité avec le serveur d'origine est validée sous Chromium et Firefox lors du [lancement 47266450799](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47266450799). WebKit et les essais physiques restent ouverts. Le serveur officiel en conditions réelles, le WebView Android et les essais radio physiques restent à tester. Livraison hors ligne fiable, modération persistante et diffusion à grande échelle seront des capacités supplémentaires, non des prérequis aux transferts classiques.

### Découverte native — consolidation et APK de test

Le [commit dbcf729](https://github.com/D-Synx/PairDrop-Discovery/commit/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec) corrige la persistance des observations obsolètes : chaque résultat natif remplace uniquement les observations de son transport. Une recherche arrêtée ne peut pas faire réapparaître ses observations. La révocation de confidentialité dispose d'une place réservée dans le pont ; les réponses tardives ne peuvent pas rouvrir une génération web arrêtée. Contrôle du premier plan et expiration du bail renforcés. Quatre nouveaux tests Node et des vérifications navigateur étendues réussissent sur les configurations validées.

[**Ancien APK Android expérimental (ZIP ; nécessite un frontend Discovery hébergé)**](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47066424490/artifacts/15698713883) — Android 13+, compilation debug, artefact GitHub Actions temporaire. Saisir l'origine HTTPS exacte d'un déploiement de confiance de la branche de développement. Aucun serveur public préconfiguré. L'APK comprend les essais bornés de présence Wi-Fi/BLE ; les observations non vérifiées restent distinctes des appareils connectés. Les essais physiques, la conception des connexions authentifiées, l'intégration Android de production et WebKit restent des conditions de publication. Voir la [documentation native et les instructions de test](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-native.md).

### Nouveau développement — 0.5 Social / DropBond

[Branche discovery/0.5-social](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.5-social) · [Commit d66845a](https://github.com/D-Synx/PairDrop-Discovery/commit/d66845a18e7e78a7d8764308d9f31aad51dda130).

DropBond est maintenant intégré à l'interface expérimentale des conversations appairées. Le panneau Mes liens permet d'envoyer des invitations signées, d'accepter ou de refuser manuellement, de conserver les contacts, de leur attribuer un libellé local, de révoquer un lien sans session active et de renvoyer explicitement une commande signée lors d'une nouvelle session protégée. La capacité facultative bond-v1 est négociée et signée pendant la vérification d'identité ; les deux personnes doivent consentir au canal protégé. Les contrôles d'appairage et de protection restent nécessaires. Le registre local ne constitue pas une autorisation d'admission distante, et l'envoi ne confirme pas l'enregistrement sur l'autre appareil.

[Bilan validé 47066680247](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47066680247) : 51/51 tests Node.js sur Node 22 et 24, 16/16 tests navigateur Chromium et Firefox, dont la persistance du consentement signé entre onglets, ainsi que compilation Android/tests Java. [CI d'intégration 47068235600](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47068235600) : les deux tâches Node et l'audit réussissent ; le premier passage Chromium a révélé quatre échecs de sélecteurs ambigus dans les panneaux imbriqués et une fermeture prématurée d'IndexedDB dans un test. Le [correctif 962f2fe](https://github.com/D-Synx/PairDrop-Discovery/commit/962f2feef91858305a1bdf5a096a0f1ffd213485) corrige ces problèmes sans retirer d'assertions et ajoute trois tests de session. La [nouvelle CI](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47068535196) valide les deux tâches Node (54 tests chacune), Chromium/Firefox (16/16 chacun), Android et l'audit. WebKit Linux réussit 10/16 ; macOS a été annulé. Acceptation automatique, rendez-vous Internet authentifié indépendant, livraison fiable des révocations hors connexion et DropRooms restent à développer.

Voir la [spécification et les notes d'implémentation DropBond](https://github.com/D-Synx/PairDrop-Discovery/blob/962f2feef91858305a1bdf5a096a0f1ffd213485/docs/discovery-dropbond.md). Cette branche expérimentale ne dispense pas des essais physiques de la 0.4 ni de la validation WebKit.

### Périmètre actuel de Ghost

Le canal social expérimental est distinct des transferts Classic. Une session doit nécessiter un appairage existant, l'ouverture volontaire du panneau de protection, l'acceptation d'une invitation et la confirmation mutuelle des clés pseudonymes vérifiées. Ghost et le blocage local sont conçus pour interrompre ces sessions sociales. **Ghost ne masque ni la présence Classic ni les signaux radio** ; un nouvel appairage ou une réinitialisation du stockage peut changer l'identité par périmètre. Aucune diffusion publique, divulgation automatique d'identité ni conservation permanente des conversations n'est activée. Le parcours complet est validé sous Chromium et Firefox ; la validation multiplateforme et sur appareils physiques reste ouverte.

### Branches de développement et prochaines étapes

- [0.1 Foundation](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.1-foundation) — moteur réseau et tests de référence.
- [0.2 Interface](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.2-interface) — interface responsive et radar animé.
- [0.3 Protection — intégration Chromium/Firefox validée](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.3-protection) — identité, blocage, sessions protégées et commandes Ghost.

- [0.4 Découverte native — développement actif](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.4-native) — cycle de vie, recherche/annonce Wi-Fi/BLE, radar natif et APK debug.

- [0.5 Social — fondations expérimentales](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.5-social) — registre de contacts signé DropBond et interface appairée.

Priorités immédiates : réaliser les essais radio et de cycle de vie sur deux appareils, revoir les connexions authentifiées et valider l'interface DropBond appairée puis implémenter la confiance des contacts et le rendez-vous distant authentifié. Résoudre en parallèle les conditions de publication WebKit et sur appareils physiques. Aucune version stable ni fusion dans `master` n'est annoncée.

Documentation technique (en anglais) : [Interface](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-ui-spec.md) · [Identité](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-identity.md) · [Protection](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-protection.md) · [Sessions protégées](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-social-session.md) · [Feuille de route de développement](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-roadmap.md).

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

## DropBond — garder le lien au-delà de la proximité (expérimental)

**Rencontrez-vous à proximité. Gardez le lien partout.** Issu du concept Chaining-Drop, DropBond est une relation de contact privée et durable, distincte d'un compteur de followers ou d'un abonnement payant. Rencontrez-vous, demandez ou acceptez un lien, puis retrouvez-vous via Internet grâce à un service de signalisation compatible lorsque les deux personnes sont joignables. L'acceptation manuelle est la règle par défaut ; l'acceptation automatique facultative concernera d'abord les appareils appairés, vérifiés et explicitement approuvés. Ghost, le blocage, la suppression du lien et la désactivation de l'accès distant priment sur l'acceptation et la reconnexion. Les contacts hors ligne restent listés, sans promesse de connexion permanente, de réception automatique de fichiers ou de livraison hors ligne.

**État du développement :** registre de contacts signé et interface appairée implémentés et validés sous Chromium/Firefox. Rendez-vous Internet et acceptation automatique planifiés. Voir la [spécification technique DropBond](https://github.com/D-Synx/PairDrop-Discovery/blob/962f2feef91858305a1bdf5a096a0f1ffd213485/docs/discovery-dropbond.md).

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
| 0.4 | P1 | Découverte native Bluetooth/Wi-Fi, proximité | Wi-Fi/BLE, radar et cycle de vie consolidés en CI ; essais physiques à réaliser |
| 0.5 | P2 | Messagerie, contacts DropBond et DropRooms | Interface DropBond et signalisation standard validées ; enveloppe de contenu commune et accusés implémentés ; transport distant et salons planifiés |
| 0.6 | P2 | Diffusion de données | Planifié |
| 0.7 | P3 | Radio et playlists | Planifié |
| 0.8 | P3 | Diffusion sur Internet | Planifié |
| 0.9 | P4 | Vidéo, images et diaporamas | Planifié |
| 1.0 | Stable | Sécurité, performances, accessibilité et distribution | Planifié |

Voir la [feuille de route technique détaillée](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-roadmap.md). Chaque version devra être testée avant de passer à la suivante.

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

Ouvrir `http://localhost:3000` sur l'hôte. L'interface Discovery est facultative. Pour les essais entre plusieurs appareils, consulter les [notes Foundation](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-foundation.md) et configurer un point d'accès local sécurisé approprié.

## Participer et soutenir

Les contributions sont bienvenues : [signaler un problème ou proposer une fonctionnalité](https://github.com/D-Synx/PairDrop-Discovery/issues), [pull requests](https://github.com/D-Synx/PairDrop-Discovery/pulls), [règles de contribution](../CONTRIBUTING.md).

<div align="center">
  <a href="https://ko-fi.com/overstaz"><img src="https://img.shields.io/badge/Offrir%20un%20caf%C3%A9-OverStaz%20%2F%20Discovery-FF5E5B?style=for-the-badge&amp;logo=ko-fi&amp;logoColor=white" alt="Soutenir OverStaz et PairDrop Discovery sur Ko-fi"></a>
  <br>
  <a href="https://www.buymeacoffee.com/pairdrop"><img src="https://img.shields.io/badge/Offrir%20un%20caf%C3%A9-PairDrop%20original-4389ef?style=for-the-badge&amp;logo=buymeacoffee&amp;logoColor=white" alt="Soutenir le créateur de PairDrop"></a>
</div>

PairDrop Discovery est maintenu par [D-Synx](https://github.com/D-Synx). Les dons à OverStaz soutiennent ce fork ; les dons au PairDrop original soutiennent son propre mainteneur. Le projet reste libre et les dons facultatifs.

Merci à [schlagmichdoch et aux contributeurs de PairDrop](https://github.com/schlagmichdoch/PairDrop) et à [RobinLinus et aux contributeurs de Snapdrop](https://github.com/RobinLinus/snapdrop). Le fork conserve la [licence GPL-3.0](../LICENSE), l'historique Git et les [notices des bibliothèques tierces](../licenses/). Il ne s'agit pas d'une publication officielle du projet upstream.
