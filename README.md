# ClusterScape

Observatoire HPC local en paysage 3D. **Le paysage est une simulation.** Une vue séparée peut afficher les états Slurm en lecture seule. Aucun lancement/arrêt de job, aucune analyse de script. Interface et documentation en français.

## Démarrer

Node.js 20+ et navigateur WebGL requis.

```sh
cd /Users/ekko-vi/Documents/5-GIT/work-with-codex/clusterscape
npm install
npm run dev
```

Ouvrir http://127.0.0.1:5173. Le simulateur séparé écoute ws://127.0.0.1:8787 ; arrêter avec Ctrl+C. Les services peuvent aussi être lancés séparément avec `npm run simulator` et `npm run web`.

**Retrouver un job.** Ouvrir **Mes jobs** depuis la simulation. Choisir un compte simulé ou saisir un identifiant dans **Rechercher un job**. La recherche couvre tout le cluster. [Menus, périmètres et navigation au clavier](docs/menus.md).

**Découvrir un job en deux étapes.** Ouvrir **Démo t10** près de **Configuration**. Lire le motif, puis choisir **Après** pour retrouver le nœud. **Avant** revient au premier état. Au clavier, utiliser Tab, Entrée ou Espace. **Quitter la démo** retrouve le profil et le suivi précédents, au direct ou à la position de relecture laissée en pause. L’exemple fonctionne aussi avec `npm run web` seul.

**Essayer Slurm sans cluster.** Lancer `npm run slurm:fixture` dans un autre terminal et cliquer sur **Observatoire Slurm**. Vérifier les mentions **Jeu de test** et **Lecture seule**. La vue affiche les jobs, les nœuds, les motifs disponibles et l’âge du relevé. **Simulation 3D** revient à la session simulée. [Périmètre du pilote](docs/slurm-pilot.md).

## Profil affiché par défaut

**Activité vivante** est le scénario par défaut : 100 utilisateurs fictifs, vagues hétérogènes sur 120 secondes réelles, temps simulé ×10 et mises à jour chaque seconde. Les ressources disponibles régulent les démarrages ; les files se résorbent lorsque les jobs finissent. Les profils simples restent disponibles dans Configuration. [Règles et limites](docs/simulation-vivante.md).

Le **profil fourni** contient 30 nœuds distincts, noms exacts sans zéro ajouté, et sept partitions : `long`, `short`, `normal` (défaut), `supermem`, `global`, `highmem`, `gpu`. `node6` et `node19` sont absents. `node26` est l’unique nœud GPU, avec sept GPU configurés. Les noms/appartenances et états initiaux viennent du relevé utilisateur, qui n’est pas temps réel. Les jobs, allocations et mesures évolutives sont fictifs.

Les CPU/mémoires marqués `+` sont des minima de groupes hétérogènes, pas les configurations exactes de chaque nœud. Des capacités représentatives cohérentes sont utilisées pour la simulation et explicitement étiquetées. La mémoire Slurm en Mio est convertie en Gio par division par 1024. Node31 (global) et node26 (gpu) conservent les CPU/RAM exacts fournis. Le panneau « Résumé Slurm fourni » sépare les valeurs de référence de la simulation.

Voir [profil et hypothèses](docs/profil-fourni.md). Atlas et Aurore restent disponibles. L’ancienne hypothèse Cluster 31 est archivée et n’est plus proposée comme profil fidèle.

## Comparer les partitions

Dans la barre de la carte, **Socles** sélectionne une mesure pour toutes les terrasses. Les files de jobs occupent le parvis avant. Les socles de ressources se trouvent sur des plateformes surélevées à l’arrière des terrasses. Le socle garde sa position et porte une turbine CPU, un rack GPU, une cuve RAM ou des plateaux SSD. La taille compare la capacité des partitions pour la ressource choisie. Le remplissage indique le rapport entre le total alloué ou occupé et la capacité correspondante. Un astérisque signale une couverture partielle, un point d’interrogation une donnée inconnue. Cliquez sur un socle ou son étiquette pour ouvrir les quatre lectures, puis sur **Cadrer les nœuds**. Les partitions peuvent partager des nœuds : leurs totaux ne s’additionnent pas. **Durée maximale** retrouve les horloges.

## Lire le paysage

Chaque nœud est un petit complexe régulier : **turbine CPU au centre ou à gauche**, **RAM à l’arrière**, **rack GPU à droite** et **plateaux SSD à l’avant gauche** selon le matériel déclaré. Les turbines, cuves et cassettes restent reconnaissables sans couleur. Les formes sont simples et ne décrivent pas un site physique.

- Le nombre et la hauteur des modules dépendent des capacités installées dans le cluster observé. **Affichage → Mettre en évidence** isole visuellement une famille. Cliquez sur un équipement pour inspecter sa capacité et ses mesures, ou sur la façade pour inspecter le bâtiment.
- La couronne fixe indique la capacité CPU (2 CPU par dent). Le secteur clair de la turbine montre la fraction allouée. Une réservation porte un contour bleu/ambre et le job suivi un halo avec le symbole ◎.
- Mesure CPU connue : turbine et vapeur légère en vue proche. Mesure mémoire : remplissage du silo. La fiche GPU donne le nombre de cartes allouées sur le nombre installé. La pile SSD se remplit étage par étage, depuis la base, selon l’occupation locale en Gio.
- Inconnu : hachure, réservoir filaire et texte `?`, jamais assimilé à zéro. Maintenance, invalide et down sont distincts. Les effets s’arrêtent si les données sont périmées ou si le mouvement réduit est préféré.
- Au dézoom, les positions et complexes demeurent ; seuls les détails disparaissent progressivement. Aucun regroupement en une centrale unique.

`◎` est un centre de communication **logique**, hors ressources de calcul. Ses liens pointillés sont schématiques, sans trafic mesuré : un lien par entrée de groupe, à tous les niveaux de zoom. Le centre est fixe devant un éventail calculé ; les bâtiments restent uniques et les groupes grandissent vers l’extérieur. Voir [le placement](docs/placement-eventail.md).

## Navigation et sélection

Le sélecteur **Périmètre** cadre une partition. **Global** rétablit le cluster entier. Glissez pour pivoter et pointez un bâtiment avant de zoomer à la molette. Pour un gros plan, sélectionnez-le puis cliquez sur **Cadrer**. **Figer l’état** permet de lire les chiffres au même instant et de revenir au direct.

Dans les vues Global et Partition, chaque drone représente un compte distinct exécutant au moins un job dans la partition. Chaque drone survole un nœud utilisé par ce compte. Dans **Affichage**, choisissez le mode automatique (global et partition), la visibilité à tous les niveaux ou le masquage. Le compte observé et le périmètre filtrent les drones sans plafonner leur nombre. Le décor paysager peut aussi être masqué. L’onglet **Partitions** donne les effectifs exacts et permet d’ouvrir une file en cliquant sur son nombre de jobs en attente. En vue Nœuds, les agents détaillent les jobs. La largeur des routes indique le nombre de jobs en cours.

**Affichage** remplace temporairement l’explorateur à côté du paysage, ou en dessous sur petit écran. **Fermer** et **Retour à la carte** ramènent le focus au bouton d’ouverture. Les aides des indicateurs s’ouvrent au survol, au focus ou au toucher. **Lire le paysage** reprend les définitions.

L’onglet **Jobs** donne accès à la recherche et au suivi. **Inspection** permet de choisir un nœud dans une liste. Un clic sur un bâtiment ou une zone d’attente ouvre aussi cette vue. Échap ferme d’abord l’aide, les réglages ou la rubrique ouverte qui contient le focus. Hors saisie, Échap ou un clic vide efface la sélection et le filtre de compte en conservant le suivi du job.

Au dézoom, chaque étiquette de partition montre le total et les compteurs d’états courants non nuls, avec symbole et couleur. Le panneau donne ces compteurs pour toutes les partitions, y compris les appartenances partagées. Les catégories sont exclusives ; le total global déduplique les nœuds et exclut accès/centre. « Alloué » désigne une allocation CPU complète, jamais une saturation mesurée. Les mesures inconnues ne rendent pas inconnu un état d’allocation connu. Les textes accessibles et le survol exposent aussi les zéros. Les badges sont séparés en pixels dans le canevas.

## Rechercher et suivre un job

« Rechercher un job » accepte un identifiant, un utilisateur ou un nom de job (avec ou sans accents), sur le cluster entier. L’identifiant exact apparaît en premier. La sélection ouvre directement la fiche sans effacer la recherche. La fiche distingue demande totale/par nœud, allocation actuelle, attente, réservation, état, utilisateur et partition. Elle reste visible hors filtre. Le bouton « Voir sa partition » cadre explicitement ; une recherche ne rapproche pas automatiquement la caméra.

Pour un **job simulé en attente**, le motif rapporté et le calcul de capacité sont distincts. La fiche compare les nœuds capables de réunir CPU, mémoire et GPU à vide avec ceux qui ont encore assez de place à l’instant affiché. Les nœuds hors service sont écartés du second décompte. Sur un nœud partagé, les allocations de toutes les partitions et les réservations actives des autres jobs sont déduites une seule fois. La mesure d’usage n’est pas une allocation. Ces chiffres n’indiquent ni destination ni heure de départ et ne sont pas extrapolés au pilote Slurm. **Voir la file** ouvre les autres attentes de la partition sans arrêter le suivi.

Scénario simple du profil fourni : `t3` est multi-nœuds sur node4/node8 ; `t9` attend puis utilise un créneau sur node0 à 16–24 s du cycle ; `t10` attend une maintenance de node3 puis démarre à 40 s et finit à 56 s ; `t8` utilise les ressources GPU de node26 ; `t18` illustre un échec. Ce ne sont pas les jobs du relevé réel.

En vue globale, **Attente** regroupe les files non vides et donne accès à chacune. Lorsqu’un job est suivi, le parvis ressort et le bandeau indique le motif observé, ou les nœuds effectivement alloués. **Cadrer le parcours** adapte la vue ; le trait est une représentation schématique, pas une mesure du trafic réseau. Dans **Historique et réservations → Événements observés**, choisissez **Démarrages à comparer** pour retrouver le même contrôle avant/après dans la fiche d’un job enregistré.

Une réservation n’est pas une allocation ni une garantie de démarrage. Un pending sans nœud ne reçoit aucun bâtiment fictif. Aucune allocation passée n’est inventée après fin/échec ; consommation propre au job non fournie. Le suivi se fige si l’identifiant est réutilisé avec une autre soumission ou si le producteur redémarre. « Arrêter le suivi » ferme la fiche et ses repères.

## Vérifications

```sh
npm run typecheck
npm test
npm run test:slurm
npm run build
# Avec le site ouvert sur 127.0.0.1:5173 et un navigateur Chromium installé
npm run test:jobs:browser
npm run test:menus:browser
npm run examples
# Contrôle réseau optionnel avec simulateur démarré (~80 s) :
npm run test:stream
```

Le build est dans `apps/web/dist`. Le direct du paysage nécessite le simulateur WebSocket ; la vue Slurm utilise un flux local distinct. Le contrôle réseau shell peut être bloqué par le bac à sable (`EPERM`) même quand le navigateur accède au flux.

## Limites

Capacités représentatives sur les groupes hétérogènes, source statique non temps réel, activité fictive. Pas de mesures GPU ni de consommation individuelle des jobs. Pas d’authentification/TLS, historique persistant, plan matériel réel ou commandes d’administration. Services et ports localhost fixes. Bundle 3D encore au-dessus du seuil de taille conseillé par Vite.

[Grammaire visuelle](docs/grammaire-ressources.md) · [Contrat v3](docs/contrat.md) · [Architecture](docs/architecture.md) · [Vérifications](docs/verification.md)

## Attente et agents symboliques

Les zones d’attente comptent séparément jobs et utilisateurs uniques ; clic pour ouvrir une recherche limitée à la partition et des listes complètes regroupées par utilisateur. Aucun ordre FIFO ou nœud cible n’est déduit. Au niveau Nœuds, des agents simples représentent les jobs en cours : deux par nœud au maximum, 18 instances au total (10 en format étroit), avec regroupements `+N jobs`. Les badges ordinaires sont discrets ; identifiant au survol ou au suivi, avec réservation de la fiche nœud et masquage des repères qui ne tiennent pas. « Tous les jobs » conserve une liste exhaustive. Un agent ouvre la fiche existante ; les autres jobs du même utilisateur peuvent être révélés séparément. La consommation reste portée par les bâtiments. [Identités, transitions, limites](docs/agents-attente.md).

Les zones d’attente portent aussi des capsules : une par job jusqu’à huit, puis surplus regroupé en lot. L’échelle est absolue pour toutes les partitions et le compteur reste exact. [Badges et capsules](docs/lisibilite-capsules.md).

## Routes d’admission

Des voies symboliques relient le centre aux entrées des partitions. Depuis chaque parvis vitré, les impulsions dorées suivent les voies de desserte jusqu’au premier nœud alloué. Elles représentent uniquement un passage observé de `queued` à `running` pour la même soumission ; le chargement initial et les changements de producteur ne créent pas de départ. Elles durent trois secondes, avec un budget de 24 admissions visibles, sans prétention de débit réseau ni de temps de trajet. Les effets sont suspendus sur données périmées ; le mouvement réduit conserve les routes et bandes fixes.

Les capsules ambrées se regroupent sous un abri visible à chaque zoom, avec un lot au-delà de huit jobs. Une file non vide lève un panneau côté route. En vue globale, son sablier et son chiffre donnent l’effectif. Si les repères manquent de place, ouvrez **Attente** pour lire le total exact de chaque file non vide. Au zoom, un compteur peut apparaître près du parvis si la place le permet. Les voies de desserte restent visibles quand la file est vide. En vue rapprochée, les agents occupent le trottoir au pied des nœuds. Les branches d’une admission multi-nœuds et celles du job suivi indiquent toutes les destinations allouées.

## Vue utilisateur, attente et relecture

« Mes jobs » regroupe les jobs de l’utilisateur simulé choisi, sur le cluster entier. Les compteurs distinguent exécution, attente et états terminaux ; la sélection ouvre le suivi existant, sans changer implicitement la caméra. Ce filtre local n’est pas une authentification. Les motifs d’attente fournis sont regroupés dans le panneau de file et détaillés avec les demandes de ressources dans la fiche du job ; aucune prédiction de démarrage n’est calculée.

Dans **Simulation 3D**, la relecture conserve les 240 derniers snapshots reçus dans la mémoire de l’onglet. Le curseur affiche un état enregistré dans tous les panneaux et le paysage. Lire avance d’un snapshot par seconde, puis s’arrête au dernier état enregistré. L’enregistrement est suspendu pendant la relecture ; le flux direct reste connecté, et « Retour au direct » reprend l’enregistrement. Changer de profil réinitialise la session ; une nouvelle époque producteur réinitialise l’enregistrement au direct. Les effets d’admission sont suspendus en relecture. Le journal s’arrête au curseur. Il signale les interruptions et sépare les changements d’état des nœuds, de statut et de motif des jobs. Ni persistance après rechargement, ni durée d’exécution individuelle déduite de la soumission.

Ouvrir **Observatoire Slurm** suspend la connexion du simulateur et met une relecture en pause. Au retour, le simulateur se reconnecte et les éventuels relevés manquants figurent dans le journal.

**Historique de…** dans la fiche limite le journal à la soumission suivie. Le sélecteur permet de retrouver la partition de la carte ou le cluster entier. Une ligne de job ouvre la comparaison. Une ligne de nœud donne accès à son inspection et aux jobs alloués de part et d’autre du changement. [Parcours, limites et contrôles au clavier](docs/parcours-job.md).

### Serveur de contrôle et routes

Le repère central est présenté comme un serveur de contrôle plus grand, hors des nœuds de calcul et des agrégats. Ses comptes connectés, sessions SSH et pourcentages CPU/RAM sont une télémétrie de présentation **entièrement simulée**, déterministe à partir de l’horloge du snapshot : une relecture reproduit les valeurs et un flux figé les conserve. Les sessions SSH peuvent être multiples par compte ; ces compteurs ne sont pas les utilisateurs déclarés ou les utilisateurs ayant des jobs actifs. Aucun nouveau relevé réel n’est inféré.

La largeur des routes suit uniquement le nombre de jobs `running` de chaque partition, sur une échelle commune en unités du monde. Les chaussées courbes ont des bordures menthe et un marquage central discontinu. Les impulsions restent liées aux transitions observées d’attente vers l’exécution, et les capsules ambre à la file d’attente. Le décor sans interaction reste au-delà de l’ensemble des groupes, y compris lorsque le périmètre est filtré.

Les bornes de partition portent deux cadrans indiquant la limite par job. Un à cinq anneaux ambrés et des mâts de hauteur croissante distinguent les limites ≤ 24 h, ≤ 168 h, ≤ 336 h, ≤ 504 h et supérieures à 504 h. La couronne menthe indique une limite illimitée (∞). Une borne courte sans anneau indique une durée inconnue (?).

Dans **Partitions → Tendance de la file**, comparez les files sur les dix dernières minutes simulées. Les courbes s’arrêtent au relevé affiché (y compris en relecture) et laissent les interruptions visibles. Une baisse ne signifie pas nécessairement un démarrage.
