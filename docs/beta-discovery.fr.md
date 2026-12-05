# PairDrop Discovery : feuille de route bêta

## 1. Une bêta Android testable avec PairDrop Origin

Point de départ : [0.5.0-preview.2](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47266450799/artifacts/15808248284), APK de test Android 13 ou plus récent. La préversion n’est pas une version stable. Le lien GitHub Actions est temporaire. L’APK embarque le client Discovery ; Origin utilise par défaut le serveur de signalisation PairDrop standard et ne nécessite pas de serveur Discovery. L’interopérabilité automatisée porte sur le serveur PairDrop d’origine utilisé comme référence, pas sur le service public en conditions réelles.

La bêta doit rendre trois usages faciles à trouver : **repérer un appareil dans le radar**, **échanger des textes dans une conversation protégée**, **créer un lien dans Mes liens pour retrouver son contact**. Les détections radio éventuelles sont des indices de présence, pas des identités vérifiées. Garder les échanges Classic de texte et de fichiers compatibles avec PairDrop standard. Ghost protège l’usage social, pas la visibilité Classic ni les émissions radio.

Critère pour annoncer la première bêta : deux appareils Android échangent avec un client standard en mode Classic ; deux clients Discovery appairés échangent un message protégé avec accusé, acceptent un lien DropBond, puis retrouvent ce lien après un passage Wi-Fi → réseau mobile. Il doit être possible de rouvrir le chat sans nouveau code, avec confirmation des deux côtés. Vérifier aussi que Ghost et le blocage empêchent l’ouverture de la conversation. Voir le [scénario sur deux téléphones](dropbond-wifi-cellular.fr.md). Pas de promesse de reconnexion automatique, d’historique restauré ou de réception hors ligne à ce stade.

## 2. Un seul cœur de communication, plusieurs transports

- **PairDrop Origin** reste le choix par défaut. Le serveur PairDrop standard met les clients en relation. Les nouveaux usages entre clients Discovery passent par le canal protégé lorsque les deux clients les prennent en charge. Aucun changement de serveur silencieux.
- **Chaque appareil peut héberger un salon expérimental** : l’appareil hôte tient la liste des membres et les règles, et les pairs échangent directement quand le réseau le permet. Commencer par une invitation privée (QR/code temporaire), puis évaluer un salon accessible via un lien DropBond existant. Ne pas exposer d’identifiant permanent sur le radar. Le fonctionnement direct ne dispense pas de retrouver les pairs, et un relais peut être nécessaire sur certains réseaux. Si l’hôte ferme l’application ou devient injoignable, le salon s’arrête dans la première version.
- **Serveur PairDrop Discovery dédié, plus tard et sur choix explicite** : d’abord observer quelles limites restent gênantes avec Origin (par exemple mise en relation à distance, passage par un relais ou disponibilité d’un salon quand l’hôte est absent). N’ajouter que les capacités justifiées, sans en faire un prérequis à la bêta.

Distinguer **être dans Mes liens** et **être connecté maintenant**. Un DropBond accepté garde le lien, pas une connexion permanente ; les deux appareils doivent être joignables. Garder la main sur la visibilité, le consentement, le blocage et la révocation. Valider ces règles avant d’ajouter la reconnexion automatique.

## 3. Ordre des prochaines itérations

1. Valider la bêta texte, radar, DropBond et la compatibilité Classic.
2. Ajouter photos et fichiers au chat avec consentement de réception. Réutiliser les règles de la messagerie et prévoir un chemin adapté aux gros transferts.
3. Prototyper un petit salon hébergé par un appareil, puis tester le départ de l’hôte et le blocage. Ajouter l’audio et la vidéo après avoir vérifié le fonctionnement du cœur commun.
4. Reporter la radio, la diffusion à plusieurs et les services permanents jusqu’à ce que leurs besoins de relais et de modération soient établis.

Références : [architecture de transport](discovery-transport.md), [cœur de communication](discovery-communication-core.md), [DropBond](discovery-dropbond.md), [salons](discovery-droprooms.md).
