// Pure logic: from street data + a destination to a napkin sketch (no DOM).
(function (root) {
    const R = 6371000;

    // Local flat projection in metres around the destination (x east, y north).
    function project(p, o) {
        const rad = Math.PI / 180;
        return { x: (p.lon - o.lon) * rad * R * Math.cos(o.lat * rad), y: (p.lat - o.lat) * rad * R };
    }
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    // Accepts "lat, lon" or a full Google Maps link. Short links hold no coordinates.
    function parsePlace(text) {
        let s = String(text).trim();
        try { s = decodeURIComponent(s); } catch (e) { /* keep as typed */ }
        const num = '(-?\\d{1,3}(?:\\.\\d+)?)';
        const patterns = [
            new RegExp('!3d' + num + '!4d' + num),              // the pin itself
            new RegExp('[?&](?:q|query|ll|destination)=' + num + ',\\s*' + num),
            new RegExp('@' + num + ',' + num),                  // the map centre
            new RegExp('^' + num + '\\s*[,; ]\\s*' + num + '$')
        ];
        for (const re of patterns) {
            const m = s.match(re);
            if (!m) continue;
            const lat = Number(m[1]), lon = Number(m[2]);
            if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon };
        }
        return null;
    }

    function buildGraph(elements, origin) {
        const nodes = new Map();
        const add = (id, g) => {
            if (!nodes.has(id)) nodes.set(id, { id, ...project(g, origin), edges: [] });
            return nodes.get(id);
        };
        for (const el of elements) {
            if (el.type !== 'way' || !el.geometry || !el.nodes) continue;
            const name = (el.tags && el.tags.name) || '';
            for (let i = 0; i + 1 < el.nodes.length; i++) {
                const a = add(el.nodes[i], el.geometry[i]);
                const b = add(el.nodes[i + 1], el.geometry[i + 1]);
                const len = dist(a, b);
                // Walking: one-way restrictions do not apply.
                a.edges.push({ to: b.id, len, name });
                b.edges.push({ to: a.id, len, name });
            }
        }
        return nodes;
    }

    function nearest(nodes, p) {
        let best = null, d = Infinity;
        for (const n of nodes.values()) {
            const dn = dist(n, p);
            if (dn < d) { d = dn; best = n; }
        }
        return best;
    }

    // Dijkstra from the destination, giving the walking distance to every node.
    function distancesFrom(nodes, startId) {
        const best = new Map([[startId, 0]]), prev = new Map();
        const heap = [[0, startId]];
        const push = item => {
            heap.push(item);
            for (let i = heap.length - 1; i > 0;) {
                const p = (i - 1) >> 1;
                if (heap[p][0] <= heap[i][0]) break;
                [heap[p], heap[i]] = [heap[i], heap[p]];
                i = p;
            }
        };
        const pop = () => {
            const top = heap[0], last = heap.pop();
            if (heap.length) {
                heap[0] = last;
                for (let i = 0;;) {
                    let m = i;
                    for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c;
                    if (m === i) break;
                    [heap[m], heap[i]] = [heap[i], heap[m]];
                    i = m;
                }
            }
            return top;
        };
        while (heap.length) {
            const [d, id] = pop();
            if (d > best.get(id)) continue;
            for (const e of nodes.get(id).edges) {
                const nd = d + e.len;
                if (nd < (best.has(e.to) ? best.get(e.to) : Infinity)) {
                    best.set(e.to, nd);
                    prev.set(e.to, id);
                    push([nd, e.to]);
                }
            }
        }
        return { best, prev };
    }

    const KINDS = [
        { rank: 0, icon: 'M', test: t => t.station === 'subway' || t.railway === 'subway_entrance', label: 'Métro' },
        { rank: 1, icon: 'G', test: t => t.railway === 'station' || t.railway === 'halt', label: 'Gare' },
        { rank: 2, icon: 'T', test: t => t.railway === 'tram_stop', label: 'Tram' },
        { rank: 3, icon: 'B', test: t => t.highway === 'bus_stop', label: 'Bus' },
        { rank: 3.5, icon: '★', test: t => Boolean(t.amenity), label: '' }
    ];

    // Well-known places someone could start from, best first.
    function findStarts(elements, origin, nodes, walk) {
        const found = [];
        const consider = (node, rank, icon, label) => {
            if (!node || !walk.best.has(node.id)) return;
            const d = walk.best.get(node.id);
            if (d < 80 || d > 1500) return;
            found.push({ id: node.id, rank, icon, label, d });
        };
        for (const el of elements) {
            if (el.type !== 'node' || !el.tags) continue;
            const kind = KINDS.find(k => k.test(el.tags));
            if (!kind) continue;
            const p = project(el, origin);
            const node = nearest(nodes, p);
            if (node && dist(node, p) < 60) {
                consider(node, kind.rank, kind.icon, [kind.label, el.tags.name].filter(Boolean).join(' '));
            }
        }
        // Fallback: crossings of two named streets.
        for (const node of nodes.values()) {
            const names = [...new Set(node.edges.map(e => e.name).filter(Boolean))];
            if (names.length >= 2) consider(node, 4, '✚', names.slice(0, 2).join(' / '));
        }
        // Prefer a good kind of landmark, then a walk of about 350 m.
        found.sort((a, b) => a.rank - b.rank || Math.abs(a.d - 350) - Math.abs(b.d - 350));
        const seen = new Set();
        return found.filter(s => !seen.has(s.label) && seen.add(s.label)).slice(0, 6);
    }

    // Douglas-Peucker: indices of the points worth keeping.
    function simplify(pts, tol, lo = 0, hi = pts.length - 1) {
        const a = pts[lo], b = pts[hi], len = dist(a, b);
        let worst = 0, at = -1;
        for (let i = lo + 1; i < hi; i++) {
            const p = pts[i];
            const d = len ? Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len : dist(a, p);
            if (d > worst) { worst = d; at = i; }
        }
        if (worst <= tol) return [lo, hi];
        return simplify(pts, tol, lo, at).concat(simplify(pts, tol, at, hi).slice(1));
    }

    const snap = a => Math.round(a / (Math.PI / 4)) * (Math.PI / 4);

    // Schematic route: straight legs at multiples of 45°, start at bottom, arrival on top.
    function buildSketch(nodes, walk, start) {
        const path = [];
        for (let id = start.id; id !== undefined; id = walk.prev.get(id)) path.push(nodes.get(id));
        const turn = Math.PI / 2 - Math.atan2(path[path.length - 1].y - path[0].y, path[path.length - 1].x - path[0].x);
        const nameOf = i => (path[i].edges.find(e => e.to === path[i + 1].id) || {}).name || '';

        // Cut where the street name changes, then simplify each piece.
        const cuts = [0];
        for (let i = 1; i + 1 < path.length; i++) if (nameOf(i) !== nameOf(i - 1)) cuts.push(i);
        cuts.push(path.length - 1);
        const keep = [0];
        for (let c = 0; c + 1 < cuts.length; c++) keep.push(...simplify(path, 18, cuts[c], cuts[c + 1]).slice(1));

        const points = [{ x: 0, y: 0 }], legs = [], branches = [];
        for (let k = 0; k + 1 < keep.length; k++) {
            const i = keep[k], j = keep[k + 1], a = path[i], b = path[j];
            const angle = snap(Math.atan2(b.y - a.y, b.x - a.x) + turn);
            let total = 0;
            for (let m = i; m < j; m++) total += dist(path[m], path[m + 1]);
            const len = Math.max(total, 45); // short legs stay readable
            const from = points[points.length - 1];
            const to = { x: from.x + Math.cos(angle) * len, y: from.y + Math.sin(angle) * len };
            points.push(to);
            const name = nameOf(i);
            const last = legs[legs.length - 1];
            if (last && last.name === name && last.angle === angle) { last.to = to; last.len += len; }
            else legs.push({ from, to, name, angle, len });

            // Side streets met along this leg, as short stubs.
            let done = 0;
            for (let m = i; m < j; m++) {
                const n = path[m];
                if (m > 0) {
                    for (const e of n.edges) {
                        if (!e.name || e.name === nameOf(m) || e.name === nameOf(m - 1)) continue;
                        const o = nodes.get(e.to), t = total ? done / total : 0;
                        branches.push({
                            x: from.x + (to.x - from.x) * t,
                            y: from.y + (to.y - from.y) * t,
                            angle: snap(Math.atan2(o.y - n.y, o.x - n.x) + turn),
                            name: e.name
                        });
                    }
                }
                done += dist(n, path[m + 1]);
            }
        }
        // At most one stub per street, six in all.
        const names = new Set(legs.map(l => l.name));
        const stubs = branches.filter(s => !names.has(s.name) && names.add(s.name)).slice(0, 6);
        return { points, legs, branches: stubs, north: Math.PI / 2 + turn, metres: Math.round(start.d / 10) * 10 };
    }

    function prepare(elements, destination) {
        const nodes = buildGraph(elements, destination);
        const end = nearest(nodes, { x: 0, y: 0 });
        if (!end || Math.hypot(end.x, end.y) > 200) return { nodes, walk: null, starts: [] };
        const walk = distancesFrom(nodes, end.id);
        return { nodes, walk, starts: findStarts(elements, destination, nodes, walk) };
    }

    const api = { parsePlace, project, prepare, buildSketch, simplify };
    if (typeof module !== 'undefined') module.exports = api;
    else root.Plan = api;
})(this);
