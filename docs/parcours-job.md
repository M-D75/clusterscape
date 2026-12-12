# Du motif d’attente au nœud alloué

## Essayer la démo

Ouvrir **Démo t10 · avant / après** près du titre. Le focus passe à la fiche. Les deux états du profil fourni proviennent du scénario simple. La partition est `short` et la soumission est la même dans les deux relevés.

| Étape | Heure UTC simulée | Ce que montre la fiche |
| --- | --- | --- |
| Avant | 12:00:38 | Le motif signalé est « Nœud cible en maintenance ». Aucune allocation. Les trois nœuds ayant assez de place ne désignent aucune destination. |
| Après | 12:00:40 | Le job est en cours sur `node3` avec 8 CPU et 32 Gio. La mesure CPU de ce nœud reste partagée. |

Le bouton **Avant** permet de vérifier à nouveau le motif. **Quitter la démo** retrouve le profil, le périmètre et le suivi précédents. Une lecture en cours revient en pause à sa position. En revenant au direct, le journal signale les éventuels relevés manqués.

## Lire les changements

Depuis la fiche, **Historique de t10** sélectionne cette soumission. Depuis la carte, ouvrir **Historique et réservations → Événements observés**. Le menu **Afficher** propose les changements du périmètre, ses démarrages, le cluster entier ou le job suivi. Le filtre de compte de la carte ne limite pas le journal.

- Le journal commence au premier relevé conservé et s’arrête au curseur. Il liste les événements récents en premier, par groupes de 20. Les heures sont celles de la simulation. Une transition est constatée au second relevé. Son instant exact entre les deux reste inconnu.
- **Comparer** ouvre le job au second relevé. **Avant** et **Après** déplacent aussi le curseur, le paysage et les autres panneaux. La liste est donc vide au premier état de la démo.
- **Inspecter** ouvre le nœud au second relevé. Les boutons sous la ligne ouvrent les jobs réellement alloués juste avant ou après, toutes partitions confondues. Un nœud partagé figure dans chaque partition concernée. Sa présence et celle d’un changement de job au même instant ne prouvent aucun lien causal.
- Le passage d’un identifiant à une autre soumission ne constitue pas un changement du premier job. Une soumission inconnue empêche la comparaison. Une interruption sépare les observations et indique le nombre de relevés manquants, y compris dans la liste des démarrages. Aucune admission ni impulsion n’est déduite à travers ce trou.
- La fenêtre de 240 relevés est locale à l’onglet. Les changements de profil et de producteur isolent les sessions. Le journal couvre la simulation seule. Le pilote Slurm conserve son flux séparé.

## Vérification technique

Avec Node.js 20+, après `npm install`, lancer `npm run dev` puis, dans un autre terminal, `npm run test:jobs:browser`. Playwright Core utilise Brave ou Chrome aux emplacements usuels sur macOS. Pour un autre exécutable Chromium, renseigner `CLUSTERSCAPE_BROWSER` avec son chemin. Le test utilise un profil temporaire. Pour la compilation, lancer `npm run build` puis `./node_modules/.bin/vite preview apps/web --port 4173 --host 127.0.0.1 --strictPort` et tester avec `npm run test:jobs:browser -- --preview`.

Le test ouvre la vraie interface puis fournit au connecteur du scénario simple une série contrôlée de relevés. Il omet le premier démarrage de `t10` et conserve le suivant. Le contrôle complémentaire `npm run test:stream` vérifie la coupure et la reconnexion du simulateur local. Les tests de modèle et de rendu s’exécutent avec `npm test`, ceux de l’adaptateur avec `npm run test:slurm`.

| Disposition testée dans Brave sur Mac | Navigation observée |
| --- | --- |
| 1 366 × 900 | Le panneau reste à côté du paysage. Tab atteint la démo avant le canevas. Entrée ouvre la fiche, Tab rejoint les étapes et Espace change d’état. |
| 320 × 740 | La fiche passe sous le paysage. Le focus y amène la page. Les deux étapes restent côte à côte et le journal empile les heures et les libellés sans défilement horizontal. Le même ordre de tabulation fonctionne. |

Le focus revient au bouton de démo à la sortie. Le curseur répond aux flèches. Sur le sélecteur natif de Brave sur Mac, la lettre C choisit **Changements**. La touche Début n’a pas sélectionné la première option lors de l’essai. Un contrôle supplémentaire à 360 px a couvert la fiche, y compris sans données du simulateur.

Ces contrôles automatisés ne mesurent ni la compréhension d’une personne qui découvre le produit, ni le temps de réussite sans aide. La navigation sur téléphone physique et l’annonce par lecteur d’écran restent à vérifier.

## Choix de conception et références

L’[audit de ClusterScape](https://chatgpt.com/c/6afebaf3-9c04-83ed-b275-72f5840f8d8a?messageId=471c3e4a-9a31-5e52-8156-c28331b24a6d) propose de commencer par la tâche du soumissionnaire. Le lien entre chronologie, fiche et carte reprend la piste de [JobViewer](https://ieeexplore.ieee.org/abstract/document/10062112). La distinction entre vérification technique et évaluation de la tâche suit le [modèle de validation de Tamara Munzner](https://www.cs.ubc.ca/labs/imager/tr/2009/NestedModel/).

Les choix de boutons natifs, de libellés textuels et d’adaptation à 320 pixels s’appuient sur les explications du W3C relatives au [clavier](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html), à [l’usage de la couleur](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) et à la [redistribution du contenu](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html). Ces vérifications ciblées ne certifient pas la conformité globale de l’application.
