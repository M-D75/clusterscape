# Grammaire visuelle CPU / GPU / mémoire

Un nœud reste une identité, un emplacement et une sélection. Il devient un petit complexe sur une dalle, jamais trois nœuds ni une centrale fusionnée de partition.

## Disposition et silhouettes

La turbine CPU horizontale occupe le centre gauche de la dalle, les cuves RAM l’arrière et les cassettes GPU l’aile droite. Les équipements fournis avec une capacité nulle sont absents. Les types complémentaires apparaissent comme des modules sur la traverse de service à l’avant. La façade et les groupes de ressources sont sélectionnables indépendamment.

Le type du nœud vient du champ `kind`. La valeur `access` désigne le serveur d’accès. Pour les nœuds de calcul, les modules dépendent des capacités fournies. Un producteur peut compléter les champs CPU/RAM/GPU du contrat v3 avec, par exemple, `"extraResources": [{"type":"FPGA","unit":"carte","capacity":2}]`. Le couple type/unité identifie la famille. Sa capacité est affichée dans la fiche. Les champs d’allocation et d’utilisation natifs restent propres aux ressources pour lesquelles le protocole les fournit.

## Échelle de capacité

Pour chaque famille et unité, le maximum provient de tous les nœuds de calcul du cluster chargé. La référence basse est la plus petite capacité positive observée, abaissée au besoin à 16 CPU, 64 Gio ou 1 GPU. Les autres familles prennent leur minimum positif comme référence.

Le rapport entre capacité et référence est exprimé en doublements et normalisé par l’étendue, avec une étendue minimale de trois doublements. Pour la RAM, le nombre de modules progresse de un à quatre et leur hauteur varie continûment. Une quantité identique d’une même ressource a la même représentation dans ce périmètre. Le zoom, l’activité et la sélection de partition conservent cette échelle. Charger un autre cluster recalcule l’échelle : les valeurs numériques permettent la comparaison entre vues indépendantes.

## Allocation versus mesure

Le diamètre de la turbine augmente avec la capacité CPU selon la même échelle de doublements. Sur sa face supérieure, la surface du secteur clair est proportionnelle à la fraction des CPU alloués aux jobs. La surface sombre représente les CPU non alloués, même sur un nœud indisponible. Les pales bleues tournent entre ce disque et la couronne fixe. Chaque dent ivoire représente 2 CPU installés, chaque groupe de quatre en représente 8. Une demi-dent termine les capacités impaires. Au-delà de 128 CPU, la couronne porte un signe + et la fiche donne la capacité exacte. Les réservations restent des contours distincts bleu/ambre ; elles ne remplissent pas les silos et ne font pas tourner les turbines. Le contour violet de suivi conserve son sens : nœud lié au job, allocation ou réservation différenciée.

La turbine tourne selon `usage` CPU connue et fraîche. Trois petits volumes de vapeur au maximum apparaissent en détail proche pour une mesure CPU positive ; c’est une métaphore informatique sans mesure d’énergie ou d’émission réelle. Le remplissage des silos représente `memoryUsed / memory`, mesure globale au nœud en Gio, distincte de la mémoire allouée et non attribuable à un job seul. Une faible mémoire système de fond peut être mesurée sur un nœud sans job. Les secteurs CPU et les silos RAM rejoignent progressivement chaque nouvelle valeur en simulation. Les nombres du panneau restent ceux du dernier relevé ; le mouvement réduit, la relecture et les mesures inconnues ne sont pas interpolés.

Le rack cuivré montre une cassette par GPU jusqu’à huit, puis regroupe les cartes en huit rangées. Sa plaque hachurée porte un point d’interrogation. La simulation ne fournit aucune mesure GPU : cœur et bandes restent **neutres fixes**, sans animation attribuée à une utilisation inventée. L’allocation GPU reste connue et peut être signalée par son contour.

`null` ou mémoire absente : état inconnu, hachure/fil de fer et `?` dans les détails ; jamais réservoir vide ou turbine « inactive donc zéro » sans indication. Un zéro connu reste une mesure nulle. Sur maintenance/inval/down/non réponse, aucun mouvement d’activité. Données périmées : les effets s’arrêtent, le dernier remplissage connu reste visible sous avertissement.

## Zoom et performance

Les capacités restent visibles au dézoom. Les géométries de façade, turbine et cassette sont partagées. Les effets CPU détaillés apparaissent en vue rapprochée et respectent le mouvement réduit.

## Plateaux SSD locaux

Le profil vivant simule une capacité et une occupation locales en Gio, indépendantes des allocations des jobs. Les sources sans inventaire SSD omettent la pile. Chaque axe porte jusqu’à quatre plateaux de capacité égale ; dans les exemples de 2 et 4 Tio, chacun représente 1 Tio. Le volume turquoise monte depuis la base. Chaque étage se remplit en hauteur avant le suivant et se vide dans l’ordre inverse. Une occupation inconnue conserve la silhouette et affiche des hachures. La fiche donne la capacité, l’occupation et l’espace libre.
