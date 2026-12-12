# Pilote Slurm en lecture seule

Le paysage 3D reste une **simulation**. Le flux Slurm est une vue distincte :
état des nœuds, appartenances, état des jobs visibles, motifs d’attente et
liste de nœuds seulement si Slurm la rapporte. Pas de métriques, d’allocations
CPU/RAM/GPU déduites, de commandes d’administration, de sessions SSH, de
réservations ni d’historique. Une liste de nœuds comprimée est affichée telle
quelle. Un job absent du relevé n’est pas présumé terminé. Le modèle du paysage
ne sert pas à reconstruire les données réelles.

## Tester sur le Mac sans cluster

Dans deux terminaux du dépôt :

```bash
npm run web
npm run slurm:fixture
```

Ouvrir http://127.0.0.1:5173, puis la vue Slurm. Ce flux d’exemple est
explicitement identifié et ne lance aucune commande Slurm. Il expose trois nœuds dont un partagé. Ce dernier passe de `draining`
(avec un job en cours) à `drained` au fil des relevés. Les lignes en attente
illustrent notamment `Resources`, `QOSMaxJobsPerUserLimit` et `PartitionConfig`.
Les codes restent visibles et recherchables ; aucune limite chiffrée ni date
de démarrage n’est déduite.

## Essai réel ultérieur, seulement côté Slurm

Depuis un hôte approuvé où le compte a déjà accès à `sinfo` et `squeue` :

```bash
npm run slurm:live
```

Le collecteur écoute sur `127.0.0.1:8788`, sans authentification/TLS : **ne
pas l’exposer au réseau**. Ouvrir le front sur le même hôte, ou convenir avec
l’administrateur d’un accès local approuvé. Le pilote ne prend ni commande ni
paramètre Slurm depuis le navigateur. Les origines navigateur acceptées sont
les frontaux locaux Vite sur les ports 5173/4173 uniquement. Toute autre
personne pouvant accéder au port local sur cet hôte peut lire le flux :
utiliser un hôte/une isolation adaptés, pas une machine mutualisée sans
mesure de cloisonnement.

Le collecteur lance ces deux commandes, une fois par collecte, lorsqu’un client
est connecté, avec un délai de 15 secondes entre collectes et un timeout de
4 secondes par commande :

```bash
sinfo --local --Node --noheader '--format=%N|%R|%T'
squeue --local --me --noheader '--format=%i|%u|%P|%T|%r|%N|%j'
```

`--me` limite les jobs au compte qui lance le pilote ; vérifier sa portée
et la compatibilité des commandes sur la version réellement installée avant
tout déploiement. Les deux commandes ne forment pas un instantané atomique :
elles peuvent couvrir des instants proches mais différents. L’heure de début
du relevé est transmise comme `observedAt` ; une erreur ne la rafraîchit pas et
ne génère pas d’état artificiel. Le client peut donc signaler le vieillissement
du dernier relevé. Les formats consultés sont ceux de la documentation
[Sinfo](https://slurm.schedmd.com/sinfo.html) et [Squeue](https://slurm.schedmd.com/squeue.html).
Aucun flux de cluster réel n’a été utilisé pour valider le pilote.

`npm run test:slurm` couvre les formats, multipartenances, états et erreurs
du parseur ; `npm run test` reste la suite du modèle de simulation.
