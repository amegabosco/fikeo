const svg = document.getElementById('map');
const rc = rough.svg(svg);

const ink = '#2b1d10';
const roadInk = '#3a2818';
const pinFill = '#c0392b';

const sketch = {
    roughness: 2.2,
    bowing: 2,
    stroke: ink,
    strokeWidth: 1.6,
    seed: 42
};

// Main street — one wandering curve across the map
const streetPath = 'M 40 280 C 160 240, 260 320, 380 270 S 600 230, 760 280';
const street = rc.path(streetPath, {
    ...sketch,
    stroke: roadInk,
    strokeWidth: 18,
    roughness: 1.4
});
svg.appendChild(street);

// Inner stroke to give the street a paved look
const streetInner = rc.path(streetPath, {
    ...sketch,
    stroke: '#e8d9b8',
    strokeWidth: 12,
    roughness: 1.6,
    seed: 7
});
svg.appendChild(streetInner);

// Dashed center line, drawn as short rough segments
const centerSegments = [
    'M 70 273 L 110 263',
    'M 160 258 L 200 261',
    'M 250 281 L 290 285',
    'M 340 280 L 380 270',
    'M 430 257 L 470 252',
    'M 520 246 L 560 246',
    'M 610 252 L 650 260',
    'M 700 270 L 740 278'
];
centerSegments.forEach((d, i) => {
    svg.appendChild(rc.path(d, {
        stroke: '#a87b3f',
        strokeWidth: 1.4,
        roughness: 1.5,
        seed: 100 + i
    }));
});

// Street name, slightly tilted
const streetLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
streetLabel.setAttribute('x', 360);
streetLabel.setAttribute('y', 320);
streetLabel.setAttribute('class', 'street-label');
streetLabel.setAttribute('transform', 'rotate(-3 360 320)');
streetLabel.textContent = 'Main Street';
svg.appendChild(streetLabel);

// Waypoints — coordinates picked to sit just above/below the street
const waypoints = [
    { x: 130, y: 180, label: "Anna's Café",   seed: 11 },
    { x: 320, y: 380, label: 'The Old Library', seed: 22 },
    { x: 510, y: 160, label: 'Park',          seed: 33 },
    { x: 700, y: 380, label: "Joe's Diner",   seed: 44 }
];

function drawPin(x, y, seed) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'pin');

    // Teardrop pin: curved top, pointed bottom
    const pinPath = `
        M ${x} ${y}
        C ${x - 16} ${y - 8}, ${x - 16} ${y - 38}, ${x} ${y - 38}
        C ${x + 16} ${y - 38}, ${x + 16} ${y - 8}, ${x} ${y}
        Z`;
    const pin = rc.path(pinPath, {
        fill: pinFill,
        fillStyle: 'hachure',
        hachureGap: 3,
        hachureAngle: 60,
        stroke: '#7a1f15',
        strokeWidth: 1.8,
        roughness: 1.8,
        seed
    });
    g.appendChild(pin);

    // Inner circle of the pin
    const inner = rc.circle(x, y - 22, 10, {
        fill: '#f5ecd7',
        fillStyle: 'solid',
        stroke: '#7a1f15',
        strokeWidth: 1.4,
        roughness: 1.5,
        seed: seed + 1
    });
    g.appendChild(inner);

    return g;
}

waypoints.forEach(wp => {
    svg.appendChild(drawPin(wp.x, wp.y, wp.seed));

    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', wp.x);
    label.setAttribute('y', wp.y - 50);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('class', 'waypoint-label');
    label.textContent = wp.label;
    svg.appendChild(label);
});

// "You are here" arrow scribbled in the corner
const arrow = rc.path(
    'M 60 80 Q 110 60, 150 110 L 145 100 M 150 110 L 138 112',
    { stroke: ink, strokeWidth: 1.6, roughness: 2.5, seed: 55 }
);
svg.appendChild(arrow);

const youAreHere = document.createElementNS('http://www.w3.org/2000/svg', 'text');
youAreHere.setAttribute('x', 30);
youAreHere.setAttribute('y', 70);
youAreHere.setAttribute('class', 'waypoint-label');
youAreHere.setAttribute('transform', 'rotate(-6 30 70)');
youAreHere.textContent = 'you are here';
svg.appendChild(youAreHere);

// Tiny compass in the bottom-right
const cx = 740, cy = 440;
svg.appendChild(rc.circle(cx, cy, 36, { stroke: ink, strokeWidth: 1.4, roughness: 1.8, seed: 77 }));
svg.appendChild(rc.path(`M ${cx} ${cy - 18} L ${cx} ${cy + 18}`, { stroke: ink, strokeWidth: 1.2, roughness: 1.5, seed: 78 }));
const n = document.createElementNS('http://www.w3.org/2000/svg', 'text');
n.setAttribute('x', cx);
n.setAttribute('y', cy - 22);
n.setAttribute('text-anchor', 'middle');
n.setAttribute('class', 'waypoint-label');
n.textContent = 'N';
svg.appendChild(n);
