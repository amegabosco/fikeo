# Napkin Map

A mobile-first web app that generates a hand-drawn, napkin-style map of your surroundings.

## Features

- 📍 Automatic geolocation on page load
- 🗺️ Hand-drawn, sketch-style street map
- 📱 Mobile-first responsive design
- 🎨 Napkin aesthetic (beige background, wobbly lines)
- ↗️ Directional arrows for one-way streets
- 🖱️ Pan/drag to explore the area
- 🔄 Refresh and recenter controls

## How It Works

1. Open `index.html` in your browser
2. Grant location permission
3. The app fetches nearby streets from OpenStreetMap
4. Generates a simplified, hand-drawn style map
5. Shows "You are here" marker

## Technology

- Vanilla JavaScript (no dependencies)
- HTML5 Canvas for rendering
- OpenStreetMap Overpass API for street data
- Mobile-first CSS

## Usage

Simply open `index.html` in a web browser. The app works best on mobile devices but also works on desktop.

### Controls

- **Recenter**: Returns the map to your current location
- **Refresh**: Fetches the latest street data
- **Pan/Drag**: Touch or click and drag to move around the map

## Development

To test locally:
```bash
# Simple HTTP server (Python 3)
python3 -m http.server 8000

# Or use any other local server
# Then visit http://localhost:8000
```


## Browser Support

Requires:
- Geolocation API support
- HTML5 Canvas support
- Modern JavaScript (ES6+)

Works on all modern browsers (Chrome, Firefox, Safari, Edge).
