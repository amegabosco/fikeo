// Screen: locate the destination, fetch the streets, draw the napkin.
const $ = id => document.getElementById(id);
const canvas = $('napkin');
const INK = '#1f2a44', RED = '#c0392b', PAPER = '#fbf7ea';
let destination = null, data = null, choice = 0, request = 0;

function status(text) {
    $('status').textContent = text;
    $('status').hidden = !text;
}

function setButtons() {
    const ready = Boolean(data && data.starts.length);
    $('other').disabled = !ready || data.starts.length < 2;
    $('share').disabled = !ready;
}

async function show(place) {
    const mine = ++request;
    destination = place;
    data = null;
    choice = 0;
    setButtons();
    draw();
    status('Je regarde les rues autour…');
    const around = `(around:1200,${place.lat},${place.lon})`;
    const query = `[out:json][timeout:25];
        way["highway"]["highway"!~"motorway|motorway_link|trunk|trunk_link|construction|proposed"]["foot"!="no"]["access"!~"private|no"]${around};
        out body geom;
        (node["railway"~"^(station|halt|tram_stop|subway_entrance)$"]${around};
         node["highway"="bus_stop"]${around};);
        out body;`;
    try {
        const response = await fetch('https://overpass-api.de/api/interpreter', {
            method: 'POST',
            body: new URLSearchParams({ data: query })
        });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const json = await response.json();
        if (mine !== request) return; // a newer place was asked for
        data = Plan.prepare(json.elements, place);
        status(data.starts.length ? '' : 'Pas assez de rues connues ici pour dessiner un trajet.');
    } catch (error) {
        if (mine !== request) return;
        console.error(error);
        status('La carte ne répond pas. Touchez « Ma position » pour réessayer.');
    }
    setButtons();
    draw();
}

function locate() {
    if (!navigator.geolocation) return status('Pas de géolocalisation : collez un lieu ci-dessus.');
    const mine = ++request;
    status('Je cherche votre position…');
    navigator.geolocation.getCurrentPosition(
        p => { if (mine === request) show({ lat: p.coords.latitude, lon: p.coords.longitude }); },
        () => { if (mine === request) status('Position indisponible : collez un lieu ci-dessus.'); },
        { enableHighAccuracy: true, timeout: 15000 }
    );
}

// Seeded noise, so the lines stay still between redraws.
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;

function stroke(ctx, a, b, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        ctx.moveTo(a.x + rnd() * 3, a.y + rnd() * 3);
        ctx.quadraticCurveTo((a.x + b.x) / 2 + rnd() * 7, (a.y + b.y) / 2 + rnd() * 7, b.x + rnd() * 3, b.y + rnd() * 3);
        ctx.stroke();
    }
}

function arrow(ctx, tip, angle, size, color) {
    for (const side of [-1, 1]) {
        const a = angle + side * 0.5;
        stroke(ctx, { x: tip.x - Math.cos(a) * size, y: tip.y - Math.sin(a) * size }, tip, 2.5, color);
    }
}

function label(ctx, text, x, y, size, color, turn = 0) {
    ctx.save();
    ctx.font = `${size}px Caveat, "Comic Sans MS", cursive`;
    const half = ctx.measureText(text).width / 2 + 6;
    const w = canvas.clientWidth;
    ctx.translate(turn ? x : Math.min(Math.max(x, half), Math.max(half, w - half)), y);
    ctx.rotate(turn);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = PAPER;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
}

function draw() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';
    seed = 7;
    if (!data || !data.starts.length) return;

    const start = data.starts[choice];
    const sketch = Plan.buildSketch(data.nodes, data.walk, start);

    // Fit the schematic in the napkin, north of the sketch being up (y flipped).
    const xs = sketch.points.map(p => p.x), ys = sketch.points.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const scale = Math.min((w - 130) / Math.max(maxX - minX, 1), (h - 190) / Math.max(maxY - minY, 1), 2.5);
    const at = p => ({
        x: w / 2 + (p.x - (minX + maxX) / 2) * scale,
        y: h / 2 - (p.y - (minY + maxY) / 2) * scale + 5
    });

    for (const b of sketch.branches) {
        const a = at(b);
        const end = { x: a.x + Math.cos(b.angle) * 55, y: a.y - Math.sin(b.angle) * 55 };
        stroke(ctx, a, end, 1.2, '#8a8f9c');
        label(ctx, b.name, end.x, end.y - 10, 17, '#6b7080');
    }

    sketch.legs.forEach(leg => {
        const a = at(leg.from), b = at(leg.to);
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        stroke(ctx, a, b, 3, INK);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (length > 35) arrow(ctx, { x: mid.x + Math.cos(angle) * 7, y: mid.y + Math.sin(angle) * 7 }, angle, 14, INK);
        if (leg.name && length > 50) {
            let turn = angle;
            if (turn > Math.PI / 2 + 0.01) turn -= Math.PI;
            if (turn < -Math.PI / 2 + 0.01) turn += Math.PI;
            label(ctx, leg.name, mid.x - Math.sin(turn) * 18, mid.y + Math.cos(turn) * 18, 21, INK, turn);
        }
    });

    // Start: the landmark.
    const s = at(sketch.points[0]);
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    label(ctx, start.icon, s.x, s.y + 1, 22, INK);
    label(ctx, start.label, s.x, s.y + 32, 22, INK);

    // Arrival: a red cross and an arrow pointing at it.
    const e = at(sketch.points[sketch.points.length - 1]);
    stroke(ctx, { x: e.x - 11, y: e.y - 11 }, { x: e.x + 11, y: e.y + 11 }, 4, RED);
    stroke(ctx, { x: e.x + 11, y: e.y - 11 }, { x: e.x - 11, y: e.y + 11 }, 4, RED);
    const side = e.x > w / 2 ? -1 : 1;
    const tail = { x: e.x + side * 60, y: e.y - 32 }, tip = { x: e.x + side * 18, y: e.y - 10 };
    stroke(ctx, tail, tip, 2.5, RED);
    arrow(ctx, tip, Math.atan2(tip.y - tail.y, tip.x - tail.x), 12, RED);
    label(ctx, "C'est ici !", tail.x, tail.y - 14, 28, RED);

    // North arrow and walking time.
    const n = { x: 36, y: 48 }, na = sketch.north;
    const top = { x: n.x + Math.cos(na) * 18, y: n.y - Math.sin(na) * 18 };
    stroke(ctx, { x: n.x - Math.cos(na) * 14, y: n.y + Math.sin(na) * 14 }, top, 2, INK);
    arrow(ctx, top, -na, 9, INK);
    label(ctx, 'N', n.x + Math.cos(na) * 30, n.y - Math.sin(na) * 30, 20, INK);
    const minutes = Math.max(1, Math.round(sketch.metres / 75));
    label(ctx, `≈ ${sketch.metres} m · ${minutes} min à pied`, w / 2, h - 34, 22, INK);
    label(ctx, '© les contributeurs d’OpenStreetMap', w / 2, h - 11, 14, '#6b7080');
}

$('place').addEventListener('submit', event => {
    event.preventDefault();
    const place = Plan.parsePlace($('query').value);
    if (place) show(place);
    else status('Lien non reconnu. Collez « latitude, longitude » ou le lien long de Google Maps (pas maps.app.goo.gl).');
});
$('locate').addEventListener('click', locate);
$('other').addEventListener('click', () => {
    choice = (choice + 1) % data.starts.length;
    draw();
});
$('share').addEventListener('click', () => {
    canvas.toBlob(async blob => {
        const file = new File([blob], 'plan.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try { await navigator.share({ files: [file] }); } catch (e) { /* cancelled */ }
            return;
        }
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'plan.png';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
});
window.addEventListener('resize', draw);
document.fonts.load('20px Caveat').then(draw, () => {});
draw();
locate();
