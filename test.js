const assert = require('assert');
const Plan = require('./plan.js');

assert.deepStrictEqual(Plan.parsePlace('48.8566, 2.3522'), { lat: 48.8566, lon: 2.3522 });
assert.deepStrictEqual(Plan.parsePlace('https://www.google.com/maps/place/X/@1,2,17z/data=!3d48.5!4d2.5'), { lat: 48.5, lon: 2.5 });
assert.deepStrictEqual(Plan.parsePlace('https://maps.google.com/?q=-33.9,151.2'), { lat: -33.9, lon: 151.2 });
assert.strictEqual(Plan.parsePlace('https://maps.app.goo.gl/abc'), null);
assert.strictEqual(Plan.parsePlace('200, 10'), null);

// Invented neighbourhood: walk 300 m north from a metro, then 200 m east.
const dest = { lat: 48, lon: 2 };
const at = (x, y) => ({ lat: 48 + y / 111195, lon: 2 + x / (111195 * Math.cos(48 * Math.PI / 180)) });
const way = (name, ids, pts) => ({ type: 'way', nodes: ids, geometry: pts.map(p => at(...p)), tags: { name } });
const elements = [
    way('Rue A', [1, 2, 3], [[-200, -300], [-200, -150], [-200, 0]]),
    way('Rue B', [3, 4], [[-200, 0], [0, 0]]),
    way('Rue C', [2, 5], [[-200, -150], [-80, -150]]),
    { type: 'node', ...at(-200, -300), tags: { railway: 'subway_entrance', name: 'Test' } }
];
const data = Plan.prepare(elements, dest);
assert.strictEqual(data.starts[0].label, 'Métro Test');
const sketch = Plan.buildSketch(data.nodes, data.walk, data.starts[0]);
assert.deepStrictEqual(sketch.legs.map(l => l.name), ['Rue A', 'Rue B']);
assert.deepStrictEqual(sketch.branches.map(b => b.name), ['Rue C']);
assert.strictEqual(sketch.metres, 500);
for (const l of sketch.legs) assert.ok(Math.abs(l.angle / (Math.PI / 4) - Math.round(l.angle / (Math.PI / 4))) < 1e-9);
assert.ok(sketch.points[sketch.points.length - 1].y > 0, 'arrival is above the start');
assert.strictEqual(Plan.prepare(elements, { lat: 10, lon: 10 }).starts.length, 0);
console.log('OK');

// Tiles: a side road ending in the middle of another one must be connected to it.
const Provider = require('./provider.js');
const line = (cls, pts) => ({ type: 2, tags: { class: cls }, parts: [pts] });
const tile = Provider.toElements([{ x: 8248, y: 7910, layers: {
    transportation: [line('minor', [[0, 100], [1000, 100]]), line('minor', [[500, 101], [500, 900]])],
    transportation_name: [{ type: 2, tags: { name: 'Rue A' }, parts: [[[0, 100], [1000, 100]]] }]
} }]);
assert.strictEqual(tile.length, 3);
assert.strictEqual(tile.filter(w => w.tags.name === 'Rue A').length, 2);
assert.strictEqual(tile[0].nodes[1], tile[2].nodes[0]);
console.log('tiles OK');
