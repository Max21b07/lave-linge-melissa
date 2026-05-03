# Lave-linge Mélissa

Application web mobile-first pour comparer des machines à laver à chargement par le haut et aider Mélissa à prendre une décision d’achat.

## Fonctionnalités

- Filtrage obligatoire sur les modèles à chargement par le haut
- Budget, capacité, classe énergétique, marques préférées et blacklist
- Comparateur avec prix moyen, consommation annuelle, fiabilité, durée de vie et disponibilité France
- Simulateur de coût total sur plusieurs années avec prix du kWh configurable
- Analyse Classe A vs Classe B et point de rentabilité
- Module extension de garantie avec probabilité de panne simplifiée
- Carte Leaflet des magasins d’électroménager autour du Havre
- Synthèse de fiabilité par marque
- Assistant de décision et score “meilleur choix pour Mélissa”
- Mode clair/sombre et export PDF du comparatif
- Sources d’achat locales autour du Havre et en ligne
- Lecteur audio avec conseils synthétiques générés via VoxCPM2

## Lancement local

```bash
npm install
npm run dev
```

Build production :

```bash
npm run build
```

Déploiement GitHub Pages : le workflow `.github/workflows/pages.yml` publie automatiquement `dist` à chaque push sur `main`.

## Données

Les données produits, marques, sources et magasins sont locales dans `src/data.js`. La base inclut des modèles repérés en magasin autour du Havre, en retrait/livraison selon stock, et des offres internet only. Les scores de fiabilité sont une modélisation simplifiée destinée à l’aide à la décision, pas une certification constructeur.

Les magasins proches du Havre incluent des liens vers les sites officiels ou pages de recherche officielles des enseignes quand disponibles.

## Calculs

Le coût électrique utilise l’usage indiqué pour Mélissa :

```text
coût énergie = kWh par cycle rapide 30 min × 3 lavages/semaine × 52 semaines × prix en €/kWh × durée en années
coût total = prix d’achat + coût énergie
```

Le score Mélissa est expliqué dans l’interface. Pondération : fiabilité 34%, énergie 20%, longévité 20%, valeur/prix 16%, respect du budget 10%.
