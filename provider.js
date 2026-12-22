// Map data from OpenFreeMap vector tiles (no key), converted to the street/landmark list used by plan.js.
(function (root) {
    const Z = 14, EXTENT = 4096, RADIUS = 1200;
    const WALKABLE = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service', 'path', 'track', 'busway']);

    // Minimal reader for the protobuf encoding used by Mapbox Vector Tiles.
    function fields(buf) {
        let i = 0;
        const out = [];
        const varint = () => {
            let value = 0, factor = 1, byte;
            do { byte = buf[i++]; value += (byte & 127) * factor; factor *= 128; } while (byte & 128);
            return value;
        };
        while (i < buf.length) {
            const tag = varint(), type = tag & 7;
            let value = null;
            if (type === 0) value = varint();
            else if (type === 2) { const n = varint(); value = buf.subarray(i, i += n); }
            else if (type === 1) i += 8;
            else if (type === 5) i += 4;
            else throw new Error('Unreadable tile');
            out.push([tag >> 3, value]);
        }
        return out;
    }

    function packed(buf) {
        const out = [];
        let value = 0, factor = 1;
        for (const byte of buf) {
            value += (byte & 127) * factor;
            if (byte & 128) factor *= 128;
            else { out.push(value); value = 0; factor = 1; }
        }
        return out;
    }

    function geometry(commands) {
        const parts = [];
        let x = 0, y = 0, i = 0;
        const zig = n => (n % 2 ? -(n + 1) / 2 : n / 2);
        while (i < commands.length) {
            const id = commands[i] & 7, count = commands[i++] >> 3;
            if (id === 7) continue;
            for (let c = 0; c < count; c++) {
                x += zig(commands[i++]);
                y += zig(commands[i++]);
                if (id === 1) parts.push([[x, y]]);
                else parts[parts.length - 1].push([x, y]);
            }
        }
        return parts;
    }

    function decode(buf) {
        const layers = {}, text = new TextDecoder();
        for (const [no, layer] of fields(buf)) {
            if (no !== 3) continue;
            const list = fields(layer);
            const name = text.decode(list.find(f => f[0] === 1)[1]);
            const keys = list.filter(f => f[0] === 3).map(f => text.decode(f[1]));
            const values = list.filter(f => f[0] === 4).map(f => {
                const [kind, v] = fields(f[1])[0] || [];
                return kind === 1 ? text.decode(v) : v;
            });
            layers[name] = list.filter(f => f[0] === 2).map(([, feature]) => {
                const parts = Object.fromEntries(fields(feature));
                const tags = {}, pairs = parts[2] ? packed(parts[2]) : [];
                for (let i = 0; i < pairs.length; i += 2) tags[keys[pairs[i]]] = values[pairs[i + 1]];
                return { type: parts[3], tags, parts: geometry(packed(parts[4] || [])) };
            });
        }
        return layers;
    }

    // Keep the part of a segment that lies inside its own tile, so neighbours join exactly.
    function clip([x0, y0], [x1, y1]) {
        let t0 = 0, t1 = 1;
        const dx = x1 - x0, dy = y1 - y0;
        for (const [p, q] of [[-dx, x0], [dx, EXTENT - x0], [-dy, y0], [dy, EXTENT - y0]]) {
            if (p === 0) { if (q < 0) return null; continue; }
            const t = q / p;
            if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
        }
        if (t0 > t1) return null;
        return [[x0 + t0 * dx, y0 + t0 * dy], [x0 + t1 * dx, y0 + t1 * dy]];
    }

    // Distance from p to segment ab, and the position of the closest point along it.
    function near(p, a, b) {
        const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
        const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
        return { d: Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy), t };
    }

    // Spatial index of segments, in cells of 128 tile units.
    function index(segments) {
        const cells = new Map();
        for (const s of segments) {
            const [x0, x1] = [s.a[0], s.b[0]].sort((m, n) => m - n), [y0, y1] = [s.a[1], s.b[1]].sort((m, n) => m - n);
            for (let x = Math.floor((x0 - 24) / 128); x <= Math.floor((x1 + 24) / 128); x++) {
                for (let y = Math.floor((y0 - 24) / 128); y <= Math.floor((y1 + 24) / 128); y++) {
                    const key = x + ',' + y;
                    if (!cells.has(key)) cells.set(key, []);
                    cells.get(key).push(s);
                }
            }
        }
        return p => cells.get(Math.floor(p[0] / 128) + ',' + Math.floor(p[1] / 128)) || [];
    }

    const worldSize = EXTENT * 2 ** Z;
    const toWorld = (lat, lon) => {
        const s = Math.sin(lat * Math.PI / 180);
        return [(lon + 180) / 360 * worldSize, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * worldSize];
    };
    const toGeo = ([x, y]) => ({
        lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / worldSize))) * 180 / Math.PI,
        lon: x / worldSize * 360 - 180
    });

    function tilesAround(place) {
        const dLat = RADIUS / 111195, dLon = dLat / Math.cos(place.lat * Math.PI / 180);
        const [x0, y0] = toWorld(place.lat + dLat, place.lon - dLon), [x1, y1] = toWorld(place.lat - dLat, place.lon + dLon);
        const tiles = [];
        for (let x = Math.floor(x0 / EXTENT); x <= Math.floor(x1 / EXTENT); x++) {
            for (let y = Math.floor(y0 / EXTENT); y <= Math.floor(y1 / EXTENT); y++) tiles.push({ x, y });
        }
        return tiles;
    }

    function landmark(tags) {
        const { class: kind, subclass: sub } = tags;
        if (sub === 'subway' || sub === 'subway_entrance') return { station: 'subway' };
        if (sub === 'tram_stop') return { railway: 'tram_stop' };
        if (kind === 'railway' && (sub === 'station' || sub === 'halt')) return { railway: sub };
        if (sub === 'bus_stop') return { highway: 'bus_stop' };
        if (tags.name && ['fuel', 'school', 'college', 'hospital', 'pharmacy', 'bank', 'place_of_worship', 'police', 'post'].includes(kind)) {
            return { amenity: kind };
        }
        return null;
    }

    // decoded: [{x, y, layers}] → elements in the shape of an Overpass answer.
    function toElements(decoded) {
        const roads = [], named = [], points = [];
        for (const { x, y, layers } of decoded) {
            const world = ([px, py]) => [x * EXTENT + px, y * EXTENT + py];
            const segments = (feature, add) => {
                for (const part of feature.parts) {
                    for (let i = 0; i + 1 < part.length; i++) {
                        const s = clip(part[i], part[i + 1]);
                        if (s) add(world(s[0]).map(Math.round), world(s[1]).map(Math.round));
                    }
                }
            };
            for (const f of layers.transportation || []) {
                if (f.type === 2 && WALKABLE.has(f.tags.class) && f.tags.access !== 'no') segments(f, (a, b) => roads.push({ a, b, cuts: [] }));
            }
            for (const f of layers.transportation_name || []) {
                if (f.type === 2 && f.tags.name) segments(f, (a, b) => named.push({ a, b, name: f.tags.name }));
            }
            for (const f of layers.poi || []) {
                const tags = landmark(f.tags);
                const p = f.parts[0] && f.parts[0][0];
                if (tags && p && p.every(v => v >= 0 && v < EXTENT)) {
                    points.push({ type: 'node', ...toGeo(world(p)), tags: { ...tags, name: f.tags.name } });
                }
            }
        }

        // Join roads where an end touches another road whose vertex was simplified away.
        const roadsAt = index(roads);
        for (const road of roads) {
            for (const p of [road.a, road.b]) {
                for (const other of roadsAt(p)) {
                    const { d, t } = near(p, other.a, other.b);
                    if (other !== road && d <= 3 && t > 0 && t < 1) other.cuts.push({ t, p });
                }
            }
        }

        // Names live in their own layer: match each piece by its middle point.
        const namesAt = index(named);
        const elements = [];
        for (const road of roads) {
            const chain = [road.a, ...road.cuts.sort((m, n) => m.t - n.t).map(c => c.p), road.b];
            for (let i = 0; i + 1 < chain.length; i++) {
                const a = chain[i], b = chain[i + 1];
                if (a[0] === b[0] && a[1] === b[1]) continue;
                const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
                let best = null, d = 16;
                for (const s of namesAt(mid)) {
                    const dn = near(mid, s.a, s.b).d;
                    if (dn < d) { d = dn; best = s; }
                }
                elements.push({
                    type: 'way',
                    nodes: [a.join(), b.join()],
                    geometry: [toGeo(a), toGeo(b)],
                    tags: { name: best ? best.name : '' }
                });
            }
        }
        return elements.concat(points);
    }

    let template = null;
    async function load(place) {
        const get = async url => {
            const response = await fetch(url);
            if (!response.ok) throw new Error('HTTP ' + response.status);
            return response;
        };
        if (!template) template = (await (await get('https://tiles.openfreemap.org/planet')).json()).tiles[0];
        const decoded = await Promise.all(tilesAround(place).map(async ({ x, y }) => {
            const url = template.replace('{z}', Z).replace('{x}', x).replace('{y}', y);
            return { x, y, layers: decode(new Uint8Array(await (await get(url)).arrayBuffer())) };
        }));
        return toElements(decoded);
    }

    const api = { load, decode, toElements, tilesAround };
    if (typeof module !== 'undefined') module.exports = api;
    else root.Provider = api;
})(this);
