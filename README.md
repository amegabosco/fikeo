# Hand-Drawn Location Map

A beautiful, interactive location map with a hand-drawn aesthetic featuring the main street and multiple waypoints.

## Features

- **Hand-Drawn Style**: Sketch-like appearance with wavy lines and organic shapes
- **Interactive Waypoints**: Click on any location marker to see details
- **Keyboard Navigation**: Use arrow keys to navigate between waypoints
- **Zoom Functionality**: Double-click the map to zoom in/out
- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices
- **Smooth Animations**: Engaging visual effects and transitions
- **Current Location Indicator**: Special marker showing "You Are Here"

## What's Included

The map features:
- **Main Street**: The primary road running through the location
- **Side Streets**: Connecting roads for context
- **5 Waypoints**:
  1. Coffee Shop - Your favorite morning spot
  2. City Park - Beautiful green space
  3. Public Library - Open 9am - 8pm
  4. The Bistro - Fine dining experience
  5. You Are Here - Current location marker
- **Decorative Elements**: Trees and natural features

## Getting Started

### Quick Start

Simply open `index.html` in your web browser:

```bash
# On macOS
open index.html

# On Linux
xdg-open index.html

# On Windows
start index.html
```

Or use a local development server:

```bash
# Using Python 3
python -m http.server 8000

# Using Python 2
python -m SimpleHTTPServer 8000

# Using Node.js (if you have http-server installed)
npx http-server
```

Then navigate to `http://localhost:8000` in your browser.

## How to Use

### Interacting with Waypoints

- **Click** on any waypoint marker to view its details in the info panel
- **Hover** over waypoints to see a preview animation
- Use **Arrow Keys** (← →) to navigate between waypoints
- **Double-click** the map to zoom in/out

### Understanding the Legend

- **Blue marker**: Your current location
- **Red markers**: Points of interest

## File Structure

```
fikeo/
├── index.html      # Main HTML structure
├── style.css       # Hand-drawn styling and animations
├── script.js       # Interactive functionality
└── README.md       # This file
```

## Customization

### Adding New Waypoints

To add a new waypoint, edit `index.html` and add a new `<g>` element in the waypoints group:

```html
<g class="waypoint" data-name="Your Place" data-info="Description here">
    <circle cx="300" cy="200" r="15" class="waypoint-marker" />
    <text x="300" y="175" class="waypoint-label">Your Place</text>
</g>
```

Or use the JavaScript helper function:

```javascript
addWaypoint(300, 200, "Your Place", "Description here");
```

### Modifying the Street Layout

Edit the `<path>` elements in the `main-street` and `side-streets` groups in `index.html`. Use SVG path commands:
- `M` = Move to
- `L` = Line to
- `Q` = Quadratic curve
- `T` = Smooth quadratic curve

### Changing Colors

Modify the CSS variables in `style.css`:
- Waypoint colors: `.waypoint-marker` fill and stroke
- Street colors: `.street` and `.side-street` stroke
- Background: `body` background gradient

## Browser Support

Works in all modern browsers:
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Opera 76+

## Technical Details

- **Pure Vanilla JavaScript**: No dependencies required
- **SVG Graphics**: Scalable and crisp at any resolution
- **CSS3 Animations**: Smooth, hardware-accelerated effects
- **Responsive**: Uses viewport units and media queries
- **Accessible**: Keyboard navigation support

## Future Enhancements

Potential features to add:
- [ ] Multiple map views
- [ ] Search functionality for waypoints
- [ ] Distance calculations between points
- [ ] Custom waypoint icons
- [ ] Export map as image
- [ ] Print-friendly view
- [ ] Dark mode theme
- [ ] Directions/routes between waypoints

## License

This project is open source and available for personal and commercial use.

## Contributing

Feel free to fork this project and add your own enhancements!

## Credits

Created with love for beautiful, interactive maps.

---

**Enjoy exploring your hand-drawn location map!** 🗺️
