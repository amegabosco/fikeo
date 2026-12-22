# Plan sur serviette

Une petite appli web, pensée pour le mobile : « voici comment me trouver », dessiné comme sur une serviette en papier.

1. À l'ouverture, votre position devient l'**arrivée** (ou collez un lien Google Maps long / `lat, lon`).
2. L'appli choisit un repère connu comme départ (métro, gare, tram, bus, sinon un lieu connu (station-service, école, pharmacie…) ou un carrefour).
3. Elle dessine le seul trajet à pied, simplifié (angles de 45°), avec flèches, noms de rues et rues croisées.
4. « Autre départ » change de repère, « Partager » envoie l'image.

Les maisons et immeubles griffonnés sont décoratifs. Le plan n’est pas à l’échelle exacte. Les liens courts `maps.app.goo.gl` ne sont pas lus.

## Lancer

```bash
python3 -m http.server 8000   # puis http://localhost:8000
```

Sur un téléphone, la géolocalisation exige HTTPS : ouvrir `index.html` via l'adresse IP d'un ordinateur ne suffit pas.

## Tests

```bash
node test.js
```

Données : tuiles [OpenFreeMap](https://openfreemap.org) © OpenMapTiles, données © les contributeurs d'OpenStreetMap.
