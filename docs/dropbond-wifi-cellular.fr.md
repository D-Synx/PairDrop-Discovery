# Démo DropBond : reprendre le chat du Wi-Fi à la 4G

**Ce que couvre cette étape :** retrouver un contact déjà appairé, puis rouvrir manuellement un chat protégé, sans créer de nouveau code d’appairage. La conservation du lien n’ouvre pas le chat automatiquement et ne recharge pas l’historique.

## Essai sur deux téléphones

1. Installer la même version Discovery sur A et B. Ouvrir les deux applications au premier plan sur le même Wi-Fi, avec le même serveur de signalisation HTTPS. Ce serveur doit rester accessible depuis la 4G ; une adresse du réseau local ne suffit pas.
2. Appairer A et B une seule fois avec le code PairDrop. Dans Discovery, ouvrir la protection, activer les invitations, ouvrir une conversation protégée et valider sur les deux appareils. Créer le lien DropBond et l’accepter dans **Mes liens**.
3. Depuis A, envoyer « Avant la bascule ». Vérifier le texte sur B et l’accusé de réception sur A. L’accusé confirme la réception par l’application, pas la lecture par la personne.
4. Sur A, couper le Wi-Fi et garder les données mobiles actives ; B reste en Wi-Fi. Attendre le retour de la connexion. Si le contact n’apparaît pas spontanément, noter le résultat, puis relancer A pour vérifier séparément si l’appairage persiste.
5. Sans saisir de nouveau code ni recréer le lien, vérifier que le contact figure toujours dans **Mes liens**. Envoyer une nouvelle invitation de chat et confirmer la session des deux côtés. Envoyer « Après la bascule » et vérifier le texte et son accusé.
6. Refaire la bascule avec Ghost activé sur B : la conversation protégée ne doit pas s’ouvrir. La présence Classic n’est pas un indicateur du mode Ghost.

**À noter :** version de l’application, serveur utilisé, modèles Android et sens de la bascule. Indiquer séparément si le contact réapparaît sans relance, si le nouveau chat s’ouvre après confirmation et si le message est reçu. Ne pas joindre de code d’appairage, d’adresse IP ni de journal de signalisation brut.

## Test automatisé

Le scénario Playwright « Paired social preview » recharge un des deux clients et désactive seulement sa découverte locale par IP pour cette nouvelle connexion. Il vérifie que le lien reste enregistré, que la paire se retrouve sans nouveau code, que le chat exige toujours l’accord des deux personnes et qu’un nouveau message est reçu.

Le test tourne en boucle locale. Il n’émule ni une antenne 4G, ni les conditions de connexion d’un opérateur, ni une transition à chaud dans Android WebView. Le scénario physique reste nécessaire.
