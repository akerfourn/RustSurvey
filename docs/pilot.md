# Essayer la version pilote de RustSurvey

## Périmètre de cette livraison

Ce pilote permet de créer un questionnaire natif, ouvrir une campagne figée,
distribuer son lien, enregistrer et reprendre des réponses puis exporter LSS et
VV. Il utilise le binaire Rust et un client web compilé, sur la même origine.
Rust et Node ne sont pas nécessaires sur la machine qui exécute le paquet.

La collecte couvre les 28 types sans fichiers et les règles actuellement
qualifiées : pertinences, validations, filtres, exclusivités, calculs et valeurs
par défaut prises en charge. Une fonction incompatible bloque l'ouverture avec
un diagnostic. Le pilote n'annonce pas la parité complète avec LimeSurvey.

Les questionnaires et leurs aperçus sont publics. L’espace `/admin` rassemble
l’éditeur, l’analyse LSS et les téléchargements administratifs. L'installation
possède un seul compte administrateur. Les restrictions d'invitation portent sur
la participation ; elles ne rendent pas les définitions confidentielles.

Restent hors du pilote : fichiers participants, médias dans la collecte, quotas
et aléatoire avancés, expressions ou réglages non pris en charge, courriels
automatiques et transfert des anciennes participations. Les images de l'éditeur
et des aperçus sont disponibles séparément. Les imports LSS exécutables doivent
satisfaire leur profil explicite ; les LSR restent une préparation privée. La
reprise exacte des études en cours est différée.

## Installer le service sur Ubuntu Server 24.04

Le `.deb` amd64 installe le serveur, le client web et un compte système dédié.
Sur Ubuntu Server avec systemd, l’installation active et démarre
`rustsurvey.service`. Le premier démarrage crée SQLite et applique les
migrations.

Le `.deb` est livré dans `dist/` à la racine du dépôt. Sur le serveur, lancer
ces commandes depuis le dossier où le fichier a été copié.

```sh
sudo apt install ./rustsurvey_0.1.0-1_amd64.deb
systemctl status rustsurvey
sudo rustsurvey-admin create
```

La commande demande le mot de passe sans l’afficher, puis le confirme. Choisir
au moins 12 caractères. `sudo rustsurvey-admin create [identifiant]` permet de
personnaliser le nom, `admin` par défaut. Les exemples installés sont dans
`/usr/share/doc/rustsurvey/examples/`.

| Chemin                              | Usage                                            |
| ----------------------------------- | ------------------------------------------------ |
| `/etc/rustsurvey/.env`              | Configuration du service et de la commande admin |
| `/var/lib/rustsurvey/rustsurvey.db` | Questionnaires, comptes et réponses SQLite       |
| `/var/lib/rustsurvey/media/`        | Objets du stockage local                         |

Le service écoute `127.0.0.1:3000`. Pour un accès distant, faire pointer le
frontal HTTPS vers cette adresse. L’administration est à `/admin` et son cookie
est configuré pour HTTPS.

```sh
sudoedit /etc/rustsurvey/.env
sudo systemctl restart rustsurvey
sudo journalctl -u rustsurvey -n 50 --no-pager
```

Installer le nouveau `.deb` avec `apt install` pour mettre à jour le service.
APT conserve les modifications locales de la configuration. La purge retire la
configuration du paquet. Une réinstallation retrouve les données dans
`/var/lib/rustsurvey/`. Pour une sauvegarde SQLite, arrêter le service et copier
le dossier de données entier avec la configuration.

## Démarrage du paquet local

Utiliser un paquet construit pour le même système et la même architecture. Sous
Linux, les bibliothèques système doivent être compatibles avec la machine de
construction. Le paquet contient un binaire natif ; il ne s'agit pas d'un
exécutable universel.

Depuis le dossier du paquet, copier `.env.example` en `.env` lors de la première
installation. Au premier démarrage, le serveur crée `.data/rustsurvey.db` et
applique les migrations. Les redémarrages réutilisent cette base.

Sur **Ubuntu Server 24.04 amd64**, le script demande le mot de passe sans
l’afficher et initialise SQLite si nécessaire. Choisir au moins 12 caractères.

```sh
cp .env.example .env
./create-admin.sh
./rustsurvey-server
```

Le script accepte un identifiant en argument, avec `admin` par défaut dans le
paquet. Pour une installation automatisée, la commande native
`rustsurvey-server admin create [identifiant]` lit une ligne de mot de passe sur
son entrée standard. Elle refuse de remplacer un compte existant. Le service
peut démarrer avant la création du compte. Dans ce cas, `/admin` invite à créer
le compte initial.

Sur un paquet Windows, `ADMIN_PASSWORD` reste une option de bootstrap du premier
compte. Renseigner la variable dans `.env` avant de lancer le programme, puis la
retirer une fois le compte créé.

Le catalogue public est à `http://127.0.0.1:3000/` et l’espace d’administration
à `http://127.0.0.1:3000/admin`. `Ctrl+C` arrête le serveur. Les questionnaires,
réponses et sessions sont retrouvés au prochain démarrage.

La configuration locale écoute seulement la boucle locale et autorise un cookie
HTTP local. Pour tester depuis un autre poste, utiliser un hébergement HTTPS
avec adresse d'écoute explicite et `ADMIN_COOKIE_SECURE=true`. Ne pas exposer
directement cette configuration locale sur Internet.

## Recette courte

1. Dans l'administration, importer la définition native
   `examples/collecte-simple.json`. L'exemple `28-types.json` permet ensuite
   d'explorer les autres contrôles.
2. Dans **Collecter des réponses**, choisir une présentation et **Public —
   limiter à un envoi par navigateur**, puis ouvrir la campagne sur la version
   enregistrée.
3. Ouvrir le lien de participation. Répondre Oui à la première question, saisir
   `24` dans le champ numérique de la page suivante, choisir une réponse et
   écrire un court texte. Vérifier les réponses enregistrées dans
   l’administration.
4. Sauvegarder, conserver le lien privé de reprise puis arrêter le serveur. Le
   relancer, reprendre la réponse et la soumettre. Revenir au lien public avec
   le même navigateur doit signaler la limitation après cet envoi.
5. Dans l'administration, consulter les participations, fermer la campagne et
   télécharger les réponses VV et la structure LSS.

La limitation par cookie peut être contournée en changeant de navigateur. Pour
un contrôle serveur, ouvrir une autre campagne **Sur invitation — reprendre la
même réponse**, puis créer un lien limité à une utilisation. Les invitations
sont distribuées manuellement dans ce pilote. Les liens privés restent des
droits d'accès : ne pas les partager avec d'autres personnes.

## Adresses et suivi des ouvertures

Le lien de campagne utilise `/runs/{id}`. Un accès direct ou un clic depuis
l'interface charge cette page auprès du serveur. Les journaux HTTP du frontal
peuvent donc compter les ouvertures par campagne, y compris sur invitation. Les
démarrages de participation et les réponses soumises se consultent dans
l'administration. Plusieurs ouvertures peuvent correspondre à la même personne.

Les invitations et reprises placent leurs jetons après `#`. Le navigateur
n'envoie pas le fragment dans la requête de page. La reprise charge le seul
chemin `/responses`. Les anciens liens continuent de fonctionner et ouvrent le
nouveau chemin quand le client se charge.

## Données et hébergement

Le paquet local conserve SQLite et les objets dans `.data/`. Une sauvegarde
complète conserve ce dossier entier, serveur arrêté. Ne pas remplacer ce dossier
par celui d'un autre paquet. Les données ne sont jamais incluses dans la
commande de préparation d'un nouveau paquet.

Les trois pilotes SQLite, PostgreSQL et MariaDB sont compilés. Une installation
sans disque persistant utilise `DATABASE_URL` vers une base gérée et
`OBJECT_STORE_BACKEND=s3`, avec les paramètres S3 privés documentés dans le
dépôt. Les fichiers statiques du paquet sont des ressources du déploiement, sans
données d'étude. Leur racine est `STATIC_ASSETS_DIRECTORY=web`.

Le déploiement distant, TLS, sauvegardes restaurables et conditions de
l'hébergement doivent être vérifiés sur la cible choisie avant une collecte
réelle. Aucun compte Clever Cloud ou service HDS distant n'est qualifié par le
test local. Une seule instance doit appliquer les migrations au déploiement.

## Préparation et preuves

Depuis le dépôt avec ses outils de build installés :

```sh
npm run package:pilot
```

Sur Ubuntu 24.04 amd64 avec l’outillage du dépôt, cette commande prépare le
paquet natif pour ce système. La commande construit le client et Rust en
release, avec les trois pilotes SQL. Elle crée un dossier neuf dans
`target/pilot/`, sans écraser les précédents. Elle copie le binaire, le build
web, ce guide, une configuration sans mot de passe et deux exemples
synthétiques. Le script de création du compte est inclus dans les paquets Unix.
Aucun `.env`, objet, compte ou base de travail n'est copié.

Avant d'annoncer la réussite, la commande exécute le paquet sur des données
temporaires : ressources web et cache, contrôles d'accès, campagnes natives et
importées qualifiées, invitations, réponses, reprises après arrêt complet,
LSS/VV et préparation LSR. `manifest.json` contient les empreintes des fichiers,
la plateforme, la révision Git et l'état des modifications locales. Il ne
constitue pas une signature de distribution.

Sur Ubuntu 24.04 amd64, avec `debhelper` et `dpkg-dev`, assembler le `.deb` à
partir du dossier pilote affiché par la commande précédente.

```sh
npm run package:deb -- /chemin/vers/le/dossier-pilote
```

La commande vérifie les empreintes du binaire, du client et des exemples puis
écrit `dist/rustsurvey_<version>_amd64.deb`. La version du paquet provient de
`packaging/debian/changelog`. Une nouvelle construction de la même version
remplace le fichier une fois le paquet assemblé.

Dans une VM Ubuntu 24.04 vierge avec systemd, Python et curl, la recette vérifie
le démarrage, la création du compte, la mise à jour et la suppression. Utiliser
deux `.deb` successifs du pilote.

```sh
sudo bash scripts/test-deb.sh /chemin/paquet.deb /chemin/mise-a-jour.deb
```

La recette HTTP est automatisée. Un essai Chromium avec un proxy local a vérifié
l'ouverture directe, les anciens liens et la protection avant de quitter une
saisie. La recette visuelle complète du pilote reste à faire. Les tests locaux
n'établissent pas une compatibilité générale ni une aptitude de toutes les
enquêtes à la production.
