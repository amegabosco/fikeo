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
    try {
        const elements = await Provider.load(place);
        if (mine !== request) return; // a newer place was asked for
        data = Plan.prepare(elements, place);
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

// Circles already covered by ink, so the doodles stay in the blank areas.
let taken = [];
function occupy(a, b, r) {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8));
    for (let i = 0; i <= steps; i++) {
        taken.push({ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps, r });
    }
}

function lines(ctx, pts) {
    for (let i = 0; i + 1 < pts.length; i++) {
        stroke(ctx, { x: pts[i][0], y: pts[i][1] }, { x: pts[i + 1][0], y: pts[i + 1][1] }, 1, '#8a8f9c');
    }
}

function house(ctx, x, y) {
    lines(ctx, [[x - 11, y + 11], [x - 11, y - 2], [x, y - 13], [x + 11, y - 2], [x + 11, y + 11], [x - 11, y + 11]]);
    lines(ctx, [[x - 11, y - 2], [x + 11, y - 2]]);
    lines(ctx, [[x - 3, y + 11], [x - 3, y + 3], [x + 3, y + 3], [x + 3, y + 11]]);
}

function building(ctx, x, y) {
    lines(ctx, [[x - 11, y + 17], [x - 11, y - 17], [x + 11, y - 17], [x + 11, y + 17], [x - 11, y + 17]]);
    for (const dy of [-10, -1, 8]) {
        for (const dx of [-5, 5]) lines(ctx, [[x + dx - 2, y + dy], [x + dx + 2, y + dy]]);
    }
}

// Decoration only (not real buildings): a few, alongside the route, never on top of anything.
function doodles(ctx, legs, w, h) {
    let count = 0;
    for (const offset of [46, 80]) {
        for (const t of [0.3, 0.72, 0.5, 0.1, 0.9]) {
            legs.forEach(({ a, b }, i) => {
                const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
                for (const side of [i % 2 ? -1 : 1, i % 2 ? 1 : -1]) {
                    const x = a.x + (b.x - a.x) * t - (b.y - a.y) / length * offset * side;
                    const y = a.y + (b.y - a.y) * t + (b.x - a.x) / length * offset * side;
                    const inside = x > 22 && x < w - 22 && y > 26 && y < h - 70;
                    const free = taken.every(c => Math.hypot(c.x - x, c.y - y) > c.r + 24);
                    if (count >= 7 || !inside || !free) continue;
                    (count % 3 === 1 ? building : house)(ctx, x, y);
                    taken.push({ x, y, r: 34 }); // breathing room between doodles
                    count++;
                    break;
                }
            });
        }
    }
}

function label(ctx, text, x, y, size, color, turn = 0) {
    ctx.save();
    ctx.font = `${size}px Caveat, "Comic Sans MS", cursive`;
    const half = ctx.measureText(text).width / 2 + 6;
    const w = canvas.clientWidth;
    const cx = turn ? x : Math.min(Math.max(x, half), Math.max(half, w - half));
    const dx = Math.cos(turn) * (half - 6), dy = Math.sin(turn) * (half - 6);
    occupy({ x: cx - dx, y: y - dy }, { x: cx + dx, y: y + dy }, size * 0.5);
    ctx.translate(cx, y);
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
    taken = [];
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

    const arrival = at(sketch.points[sketch.points.length - 1]);
    for (const b of sketch.branches) {
        const a = at(b);
        if (Math.hypot(a.x - arrival.x, a.y - arrival.y) < 70) continue; // would sit on the cross
        const end = { x: a.x + Math.cos(b.angle) * 55, y: a.y - Math.sin(b.angle) * 55 };
        stroke(ctx, a, end, 1.2, '#8a8f9c');
        occupy(a, end, 5);
        label(ctx, b.name, end.x, end.y - 10, 17, '#6b7080');
    }

    const drawn = [];
    // A street cut in several legs is named once, on its longest one.
    const longest = {};
    for (const leg of sketch.legs) if (!longest[leg.name] || leg.len > longest[leg.name].len) longest[leg.name] = leg;
    sketch.legs.forEach(leg => {
        const a = at(leg.from), b = at(leg.to);
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        stroke(ctx, a, b, 3, INK);
        occupy(a, b, 8);
        drawn.push({ a, b });
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (length > 60) arrow(ctx, { x: mid.x + Math.cos(angle) * 7, y: mid.y + Math.sin(angle) * 7 }, angle, 14, INK);
        if (leg.name && longest[leg.name] === leg && length > 50) {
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
    // Put the landmark's name below it, or above if a street name is already there.
    ctx.font = '22px Caveat, "Comic Sans MS", cursive';
    const half = ctx.measureText(start.label).width / 2;
    const cx = Math.min(Math.max(s.x, half + 6), w - half - 6);
    const below = taken.every(c => Math.abs(c.y - (s.y + 32)) > c.r + 9 || Math.abs(c.x - cx) > half + c.r);
    label(ctx, start.label, s.x, s.y + (below ? 32 : -30), 22, INK);

    // Arrival: a red cross and an arrow pointing at it.
    const e = at(sketch.points[sketch.points.length - 1]);
    stroke(ctx, { x: e.x - 11, y: e.y - 11 }, { x: e.x + 11, y: e.y + 11 }, 4, RED);
    stroke(ctx, { x: e.x + 11, y: e.y - 11 }, { x: e.x - 11, y: e.y + 11 }, 4, RED);
    const side = e.x > w / 2 ? -1 : 1;
    const tail = { x: e.x + side * 60, y: e.y - 32 }, tip = { x: e.x + side * 18, y: e.y - 10 };
    stroke(ctx, tail, tip, 2.5, RED);
    arrow(ctx, tip, Math.atan2(tip.y - tail.y, tip.x - tail.x), 12, RED);
    label(ctx, "C'est ici !", tail.x, tail.y - 14, 28, RED);
    taken.push({ x: s.x, y: s.y, r: 18 }, { x: e.x, y: e.y, r: 18 });
    occupy(tail, tip, 8);

    // North arrow and walking time.
    const n = { x: 36, y: 48 }, na = sketch.north;
    const top = { x: n.x + Math.cos(na) * 18, y: n.y - Math.sin(na) * 18 };
    stroke(ctx, { x: n.x - Math.cos(na) * 14, y: n.y + Math.sin(na) * 14 }, top, 2, INK);
    arrow(ctx, top, -na, 9, INK);
    label(ctx, 'N', n.x + Math.cos(na) * 30, n.y - Math.sin(na) * 30, 20, INK);
    const minutes = Math.max(1, Math.round(sketch.metres / 75));
    label(ctx, `≈ ${sketch.metres} m · ${minutes} min à pied`, w / 2, h - 34, 22, INK);
    label(ctx, 'OpenFreeMap © OpenMapTiles · données OpenStreetMap', w / 2, h - 11, 14, '#6b7080');
    occupy({ x: n.x, y: 0 }, n, 30);
    doodles(ctx, drawn, w, h);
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
