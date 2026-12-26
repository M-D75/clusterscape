# Menus et périmètres de ClusterScape

## Essayer depuis l’accueil

Lancer `npm run dev` et ouvrir [ClusterScape en local](http://127.0.0.1:5173/). L’explorateur s’ouvre sur **Partitions** pour garder la vue d’ensemble à côté de la carte. **Mes jobs** ouvre directement le choix du compte. On peut aussi rechercher un job par identifiant, nom ou utilisateur sans choisir de compte.

| Pour… | Commande | Effet |
| --- | --- | --- |
| Suivre un exemple | **Démo t10** puis **Après** | La même soumission passe de l’attente sans allocation à l’exécution sur `node3`. **Quitter la démo** retrouve la session précédente. |
| Lire un état stable | **Figer l’état** | La simulation passe en relecture. Le bandeau indique l’heure UTC simulée. **Retour au direct** reprend le flux du profil. |
| Réduire le périmètre | **Périmètre** | La carte, ses indicateurs et les événements du périmètre suivent la partition. La comparaison des partitions et la recherche restent globales. |
| Changer d’échelle | **Global**, **Partition**, **Nœuds** | Global rétablit le cluster entier. Depuis le cluster entier, les deux autres cadrages choisissent la partition par défaut, ou la plus étendue en nombre de nœuds. |
| Examiner un compte | **Mes jobs** ou **Affichage → Compte observé** | Même compte dans les deux menus. Le choix conserve la partition et le suivi. **Cadrer ses jobs** élargit la vue au cluster entier. Les indicateurs et le journal couvrent tous les comptes. |
| Choisir un nœud sans cliquer sur la 3D | **Inspection → Inspecter un nœud** | La liste inclut toutes les partitions et indique les états de l’ordonnanceur. La fiche donne les ressources et les jobs associés. |
| Comparer les ressources sur la carte | **Socles** | Choisir CPU, GPU, RAM ou stockage pour toutes les terrasses. Cliquer sur un socle arrière pour lire les quatre mesures. **Durée maximale** affiche les horloges. |
| Trouver une file en vue globale | **Attente** sur la carte | Cliquer sur le panneau ⌛ du parvis ou ouvrir le résumé et choisir une partition pour consulter ses jobs en attente. Le parvis correspondant se trouve à l’entrée de sa terrasse. |
| Comparer les partitions | **Partitions → Capacités par partition** | Les barres bleues ont la même largeur de référence. Chaque barre rapporte les CPU alloués à la capacité de sa partition. Les états des nœuds sont écrits en clair. Les barres du tableau d’activité comparent des nombres de jobs. |
| Distinguer une allocation d’une mesure | Aide de **CPU alloués** ou **Lire le paysage** | Le total est la capacité des nœuds du périmètre. Sur un nœud partagé, le numérateur inclut les allocations de toutes les partitions. La consommation est une mesure distincte. |

Les aides des comptes et des CPU s’ouvrent au survol ou à la prise de focus. Au toucher, appuyer sur le bouton d’information, puis une seconde fois pour le refermer. Les deux définitions figurent aussi sous **Lire le paysage**.

**Tab** rejoint la source, la configuration, les jobs et la démo avant le paysage. **Aller à l’explorateur** apparaît au focus pour passer les repères 3D. **Échap** ferme d’abord l’aide, les réglages ou la rubrique ouverte contenant le focus, hors saisie. Dans la carte, il efface la sélection et le filtre de compte tout en préservant le suivi. Sur écran étroit, **Voir la carte** et **Retour à la carte** ramènent aux commandes situées au-dessus du paysage.

## Slurm sur données synthétiques

Dans un second terminal, lancer uniquement `npm run slurm:fixture` pour cet essai. Ouvrir **Observatoire Slurm** et vérifier **Jeu de test** et **Lecture seule**. Filtrer sur `Resources` pour retrouver le job `1043`. Le nombre de nœuds correspondants tombe à zéro, car chaque tableau filtre ses propres lignes. **Effacer** rend la liste complète. **Nœuds** rejoint les états et les appartenances.

Le changement de source déconnecte le simulateur et arrête le rendu 3D. **Simulation 3D** le reconnecte. La recherche, le compte, le suivi et le curseur restent en mémoire dans l’onglet. Une relecture en cours revient en pause. Le journal signale les éventuels trous dans l’enregistrement au retour au direct. Un rechargement de page perd cette mémoire. Les relevés Slurm restent séparés de la carte et du journal.

## Audit et vérifications du 12 décembre 2026

L’[audit de conception](https://chatgpt.com/c/6afebaf3-9c04-83ed-b275-72f5840f8d8a?messageId=471c3e4a-9a31-5e52-8156-c28331b24a6d) portait sur des maquettes. Les relevés ci-dessous viennent de l’application lancée localement dans Brave, au chargement du profil fourni, sans sélection active.

| Écran | Avant modification | Après modification |
| --- | --- | --- |
| 320 × 740 | La navigation de l’explorateur commençait à 1 241 px du haut. La carte commençait à 608 px, puis 856 px avec Affichage ouvert. | Mes jobs est visible dès l’accueil. La carte commence à 491 px. Les réglages s’ouvrent sous le paysage avec déplacement du focus. |
| 1 366 × 820 | Affichage déplaçait le haut de la scène de 370 à 517 px. | Le haut de la scène reste à 347 px, réglages ouverts ou fermés. |
| Slurm à 320 px | Chaque tableau débordait de 118 px. | Les libellés accompagnent les valeurs de chaque ligne. Les deux tableaux tiennent dans la largeur disponible. |

Avec le serveur de développement actif, exécuter `npm run test:menus:browser` puis `npm run test:jobs:browser`. Pour répéter sur la compilation, suivre les [instructions de relecture](parcours-job.md#vérification-technique) et ajouter `-- --preview` à chaque commande.

- Les tests des menus injectent des relevés déterministes dans les connexions de la page. Le port Slurm est intercepté dans le navigateur. Les essais couvrent le clavier, la souris, le tactile émulé, le focus, le débordement horizontal et les intersections avec la scène. À 320 px, ils déplient aussi les rubriques secondaires, comparent les largeurs de référence des barres CPU et ouvrent une file depuis les capacités. Les largeurs automatiques sont 320, 390, 740, 850, 900 et 1 366 px.
- La suite t10 vérifie les deux étapes, le journal, les relevés manquants et le retour à la relecture. Le test du flux local a confirmé la reconnexion après interruption.
- Un essai complémentaire sur le serveur local lancé avec `--fixture` a vérifié la source `slurm-fixture`, le filtrage, le retour à l’étape Après et l’absence de messages applicatifs envoyés par le navigateur au pilote. Les écrans à 851 et 1 024 px ont aussi fait l’objet d’une revue visuelle.

Les captures locales de la compilation portent les noms `docs/menus-*.jpg`. Le dépôt ignore ces fichiers.

Ces essais ne valident ni un lecteur d’écran ni un téléphone physique. Ils ne mesurent pas la compréhension par de nouveaux utilisateurs. Les étiquettes internes à la scène restent dépendantes du cadrage et de la place disponible. Aucun cluster réel ni benchmark GPU n’a été utilisé. Vite signale la taille du fichier JavaScript principal, environ 1,25 Mo minifié avant compression.
