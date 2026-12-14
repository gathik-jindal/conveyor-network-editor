/*
 * Conveyor Network Editor — app.js
 * ---------------------------------
 * All client-side logic for the dashboard. No build step, no backend.
 *
 * Data model (what gets saved to localStorage and exported as JSON):
 *   state = {
 *     nodes: [{ id, name, x, y,
 *               inputs:  [{ id, item, qty }],    // recipe: items consumed
 *               outputs: [{ id, item, qty }] }], // recipe: items produced
 *     belts: [{ id, sourceId, targetId, speed, item }]  // speed in units/min; item may be null
 *   }
 *
 * File layout (top to bottom):
 *   1. constants + example networks   4. DOM helper
 *   2. canvas persistence (autosave)  5. D3 rendering + canvas interactions
 *   3. configuration library + modal  6. inspector panel, 7. boot()
 *
 * Depends on the global `d3` (v7) loaded from a CDN in index.html.
 */

// ---- 1. constants ----
// Node geometry (px). A station's height is computed from these plus its
// number of input/output rows — see buildNodeContent().
var STORAGE_KEY = 'conveyor-dashboard-v1';
var HEADER_H = 32, PAD = 10, LABEL_H = 14, ROW_H = 18, GAP_SECTIONS = 10, PAD_BOTTOM = 10, NODE_W = 190;

// Short random id, e.g. 'n_k3j9x2a'. Not cryptographically unique; fine for a single-user editor.
function uid(prefix) {
  return prefix + '_' + Math.random().toString(36).slice(2, 9);
}

// The small 'Starter chain' example: two raw sources feeding one assembly station.
function defaultState() {
  var n1 = { id: uid('n'), name: 'Quarry', x: 200, y: 200, inputs: [], outputs: [{ id: uid('io'), item: 'Stone', qty: 1 }] };
  var n2 = { id: uid('n'), name: 'Sawmill', x: 200, y: 420, inputs: [], outputs: [{ id: uid('io'), item: 'Stick', qty: 1 }] };
  var n3 = { id: uid('n'), name: 'Tool bench', x: 560, y: 310, inputs: [{ id: uid('io'), item: 'Stone', qty: 2 }, { id: uid('io'), item: 'Stick', qty: 1 }], outputs: [{ id: uid('io'), item: 'Pickaxe', qty: 1 }] };
  return {
    nodes: [n1, n2, n3],
    belts: [
      { id: uid('b'), sourceId: n1.id, targetId: n3.id, speed: 12, item: 'Stone' },
      { id: uid('b'), sourceId: n2.id, targetId: n3.id, speed: 8, item: 'Stick' }
    ]
  };
}

function complexExampleState() {
  // A larger, realistic production chain: raw extraction -> smelting/refining ->
  // components -> final assembly -> packaging. Used to seed an example configuration
  // so people can see what a non-trivial network looks like.
  function mk(name, x, y, inputs, outputs) {
    return { id: uid('n'), name: name, x: x, y: y, inputs: inputs, outputs: outputs };
  }
  function io(item, qty) { return { id: uid('io'), item: item, qty: qty }; }

  var ironMine = mk('Iron Mine', 100, 80, [], [io('Iron Ore', 1)]);
  var copperMine = mk('Copper Mine', 100, 280, [], [io('Copper Ore', 1)]);
  var coalMine = mk('Coal Mine', 100, 480, [], [io('Coal', 1)]);
  var limestoneQuarry = mk('Limestone Quarry', 100, 680, [], [io('Limestone', 1)]);
  var oilPump = mk('Oil Pump', 100, 880, [], [io('Crude Oil', 1)]);
  var sandPit = mk('Sand Pit', 100, 1080, [], [io('Sand', 1)]);

  var ironSmelter = mk('Iron Smelter', 480, 180, [io('Iron Ore', 2), io('Coal', 1)], [io('Iron Plate', 1)]);
  var copperSmelter = mk('Copper Smelter', 480, 380, [io('Copper Ore', 2), io('Coal', 1)], [io('Copper Plate', 1)]);
  var steelFurnace = mk('Steel Furnace', 480, 580, [io('Iron Plate', 5), io('Coal', 3)], [io('Steel Beam', 1)]);
  var oilRefinery = mk('Oil Refinery', 480, 780, [io('Crude Oil', 3)], [io('Plastic', 1), io('Fuel', 1)]);
  var glassKiln = mk('Glass Kiln', 480, 980, [io('Sand', 3), io('Limestone', 1)], [io('Glass Sheet', 1)]);

  var wireDrawer = mk('Wire Drawer', 860, 280, [io('Copper Plate', 1)], [io('Copper Wire', 2)]);
  var circuitAssembly = mk('Circuit Assembly', 860, 480, [io('Copper Wire', 3), io('Plastic', 2)], [io('Circuit Board', 1)]);
  var frameFabrication = mk('Frame Fabrication', 860, 680, [io('Steel Beam', 2), io('Iron Plate', 2)], [io('Machine Frame', 1)]);
  var screenAssembly = mk('Screen Assembly', 860, 880, [io('Glass Sheet', 1), io('Circuit Board', 1)], [io('Display Panel', 1)]);

  var roboticsAssembly = mk('Robotics Assembly Line', 1240, 480,
    [io('Machine Frame', 1), io('Circuit Board', 2), io('Display Panel', 1), io('Fuel', 1)],
    [io('Assembly Robot', 1)]);
  var qualityControl = mk('Quality Control & Packaging', 1600, 480, [io('Assembly Robot', 1)], [io('Packaged Robot', 1)]);

  function belt(src, tgt, item, speed) { return { id: uid('b'), sourceId: src.id, targetId: tgt.id, speed: speed, item: item }; }

  return {
    nodes: [
      ironMine, copperMine, coalMine, limestoneQuarry, oilPump, sandPit,
      ironSmelter, copperSmelter, steelFurnace, oilRefinery, glassKiln,
      wireDrawer, circuitAssembly, frameFabrication, screenAssembly,
      roboticsAssembly, qualityControl
    ],
    belts: [
      belt(ironMine, ironSmelter, 'Iron Ore', 12),
      belt(coalMine, ironSmelter, 'Coal', 6),
      belt(copperMine, copperSmelter, 'Copper Ore', 12),
      belt(coalMine, copperSmelter, 'Coal', 6),
      belt(ironSmelter, steelFurnace, 'Iron Plate', 10),
      belt(coalMine, steelFurnace, 'Coal', 8),
      belt(oilPump, oilRefinery, 'Crude Oil', 15),
      belt(sandPit, glassKiln, 'Sand', 9),
      belt(limestoneQuarry, glassKiln, 'Limestone', 4),
      belt(copperSmelter, wireDrawer, 'Copper Plate', 8),
      belt(wireDrawer, circuitAssembly, 'Copper Wire', 10),
      belt(oilRefinery, circuitAssembly, 'Plastic', 6),
      belt(steelFurnace, frameFabrication, 'Steel Beam', 5),
      belt(ironSmelter, frameFabrication, 'Iron Plate', 6),
      belt(glassKiln, screenAssembly, 'Glass Sheet', 4),
      belt(circuitAssembly, screenAssembly, 'Circuit Board', 5),
      belt(frameFabrication, roboticsAssembly, 'Machine Frame', 3),
      belt(circuitAssembly, roboticsAssembly, 'Circuit Board', 5),
      belt(screenAssembly, roboticsAssembly, 'Display Panel', 3),
      belt(oilRefinery, roboticsAssembly, 'Fuel', 4),
      belt(roboticsAssembly, qualityControl, 'Assembly Robot', 3)
    ]
  };
}

// ---- 2. canvas persistence ----
// The canvas autosaves to a single localStorage key. If nothing valid is stored,
// the starter example is used.
function loadState() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.belts)) return parsed;
    }
  } catch (e) { console.error('Load failed', e); }
  return defaultState();
}

var state = loadState();
var selection = { type: null, id: null };
var connectMode = false, connectSource = null;
var saveTimer = null, savedFlashTimer = null;
var dragMoved = false;

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    flashSaved();
  } catch (e) { console.error('Save failed', e); }
}
// Debounced save used while typing in the inspector (avoids a write per keystroke).
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveState, 400);
}
function flashSaved() {
  var ind = document.getElementById('save-indicator');
  if (!ind) return;
  ind.textContent = 'Saved';
  ind.classList.add('flash');
  clearTimeout(savedFlashTimer);
  savedFlashTimer = setTimeout(function () {
    ind.textContent = 'Autosaves to this browser';
    ind.classList.remove('flash');
  }, 1200);
}

// ---- 3. configuration library ----
// Separate from the single autosaved canvas above: this is a shelf of named,
// full network snapshots (each its own nodes+belts) that can be opened, duplicated,
// exported/imported, or deleted independently of what's currently on the canvas.
var CONFIGS_KEY = 'conveyor-configs-v1';
var CURRENT_CONFIG_KEY = 'conveyor-current-config-id-v1';

function deepCopy(x) { return JSON.parse(JSON.stringify(x)); }

function loadConfigs() {
  try {
    var raw = localStorage.getItem(CONFIGS_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) { console.error('Load configs failed', e); }
  return null;
}
function saveConfigs(configs) {
  try { localStorage.setItem(CONFIGS_KEY, JSON.stringify(configs)); }
  catch (e) { console.error('Save configs failed', e); }
}
function seedDefaultConfigs() {
  var now = Date.now();
  return [
    { id: uid('cfg'), name: 'Starter chain', updatedAt: now, state: defaultState() },
    { id: uid('cfg'), name: 'Automated manufacturing complex', updatedAt: now, state: complexExampleState() }
  ];
}

var configs = loadConfigs();
if (!configs) { configs = seedDefaultConfigs(); saveConfigs(configs); }

var currentConfigId = null;
try { currentConfigId = localStorage.getItem(CURRENT_CONFIG_KEY) || null; } catch (e) { currentConfigId = null; }
function setCurrentConfigId(id) {
  currentConfigId = id;
  try {
    if (id) localStorage.setItem(CURRENT_CONFIG_KEY, id);
    else localStorage.removeItem(CURRENT_CONFIG_KEY);
  } catch (e) { console.error('Save current config id failed', e); }
  updateActiveConfigLabel();
}
function findConfig(id) {
  var matches = configs.filter(function (c) { return c.id === id; });
  return matches[0] || null;
}
function updateActiveConfigLabel() {
  var label = document.getElementById('active-config-label');
  if (!label) return;
  var cfg = currentConfigId ? findConfig(currentConfigId) : null;
  label.textContent = cfg ? ('\u00b7 ' + cfg.name) : '';
}

function saveCurrentAsConfig(name) {
  name = (name || '').trim() || ('Untitled configuration ' + (configs.length + 1));
  var cfg = { id: uid('cfg'), name: name, updatedAt: Date.now(), state: deepCopy(state) };
  configs.push(cfg);
  saveConfigs(configs);
  setCurrentConfigId(cfg.id);
  renderConfigsList();
}
function updateConfigFromCurrent(id) {
  var cfg = findConfig(id);
  if (!cfg) return;
  cfg.state = deepCopy(state);
  cfg.updatedAt = Date.now();
  saveConfigs(configs);
  renderConfigsList();
}
function openConfig(id) {
  var cfg = findConfig(id);
  if (!cfg) return;
  if (!confirm('Open "' + cfg.name + '"? This replaces the network currently on the canvas (your current canvas keeps autosaving separately, so nothing already saved as a configuration is lost).')) return;
  state = deepCopy(cfg.state);
  selection = { type: null, id: null };
  exitConnectMode();
  setCurrentConfigId(cfg.id);
  render(); renderInspector(); saveState();
  closeConfigsModal();
}
function duplicateConfig(id) {
  var cfg = findConfig(id);
  if (!cfg) return;
  var copy = { id: uid('cfg'), name: cfg.name + ' (copy)', updatedAt: Date.now(), state: deepCopy(cfg.state) };
  configs.push(copy);
  saveConfigs(configs);
  renderConfigsList();
}
function renameConfig(id) {
  var cfg = findConfig(id);
  if (!cfg) return;
  var next = prompt('Rename configuration', cfg.name);
  if (next === null) return;
  next = next.trim();
  if (!next) return;
  cfg.name = next;
  saveConfigs(configs);
  renderConfigsList();
  updateActiveConfigLabel();
}
function deleteConfig(id) {
  var cfg = findConfig(id);
  if (!cfg) return;
  if (!confirm('Delete configuration "' + cfg.name + '"? This cannot be undone.')) return;
  configs = configs.filter(function (c) { return c.id !== id; });
  saveConfigs(configs);
  if (currentConfigId === id) setCurrentConfigId(null);
  renderConfigsList();
}
function exportConfig(id) {
  var cfg = findConfig(id);
  if (!cfg) return;
  var payload = { name: cfg.name, nodes: cfg.state.nodes, belts: cfg.state.belts };
  var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = cfg.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
// Accepts either the export format { name, nodes, belts } or a raw config
// record { name, state: { nodes, belts } }. Only the presence of the two arrays
// is checked; individual node/belt fields are not validated.
function importConfigFromFile(file) {
  var reader = new FileReader();
  reader.onload = function () {
    var parsed;
    try { parsed = JSON.parse(reader.result); }
    catch (e) { alert('That file is not valid JSON.'); return; }
    var net = (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.belts)) ? parsed
      : (parsed && parsed.state && Array.isArray(parsed.state.nodes) && Array.isArray(parsed.state.belts)) ? parsed.state
      : null;
    if (!net) { alert('That file doesn\'t look like a configuration exported from here (expected "nodes" and "belts" arrays).'); return; }
    var name = (parsed.name && String(parsed.name).trim()) || file.name.replace(/\.json$/i, '') || 'Imported configuration';
    var cfg = { id: uid('cfg'), name: name, updatedAt: Date.now(), state: { nodes: net.nodes, belts: net.belts } };
    configs.push(cfg);
    saveConfigs(configs);
    renderConfigsList();
  };
  reader.onerror = function () { alert('Could not read that file.'); };
  reader.readAsText(file);
}

// ---- configurations modal UI ----
function openConfigsModal() {
  renderConfigsList();
  document.getElementById('configs-save-name').value = '';
  document.getElementById('configs-overlay').classList.add('visible');
}
function closeConfigsModal() {
  document.getElementById('configs-overlay').classList.remove('visible');
}
function renderConfigsList() {
  var currentRow = document.getElementById('configs-current-row');
  currentRow.innerHTML = '';
  var activeCfg = currentConfigId ? findConfig(currentConfigId) : null;
  if (activeCfg) {
    var box = el('div', { class: 'configs-current-box' });
    box.appendChild(el('span', {}, [document.createTextNode('Currently open: '), el('span', { class: 'mono', text: activeCfg.name })]));
    var updateBtn = el('button', { class: 'tool-btn', type: 'button', text: 'Update with current canvas' });
    updateBtn.addEventListener('click', function () { updateConfigFromCurrent(activeCfg.id); });
    box.appendChild(updateBtn);
    currentRow.appendChild(box);
  }

  var list = document.getElementById('configs-list');
  list.innerHTML = '';
  if (configs.length === 0) {
    list.appendChild(el('div', { class: 'configs-empty', text: 'No saved configurations yet.' }));
    return;
  }
  var sorted = configs.slice().sort(function (a, b) { return b.updatedAt - a.updatedAt; });
  sorted.forEach(function (cfg) {
    var row = el('div', { class: 'config-row' + (cfg.id === currentConfigId ? ' active' : '') });
    var main = el('div', { class: 'config-row-main' });
    main.appendChild(el('div', { class: 'config-row-name', text: cfg.name }));
    var meta = cfg.state.nodes.length + ' station' + (cfg.state.nodes.length === 1 ? '' : 's') + ', ' +
      cfg.state.belts.length + ' belt' + (cfg.state.belts.length === 1 ? '' : 's') +
      ' \u00b7 saved ' + new Date(cfg.updatedAt).toLocaleString();
    main.appendChild(el('div', { class: 'config-row-meta', text: meta }));
    row.appendChild(main);

    var actions = el('div', { class: 'config-row-actions' });
    var openBtn = el('button', { class: 'tool-btn', type: 'button', text: 'Open' });
    openBtn.addEventListener('click', function () { openConfig(cfg.id); });
    var dupBtn = el('button', { class: 'tool-btn', type: 'button', text: 'Duplicate' });
    dupBtn.addEventListener('click', function () { duplicateConfig(cfg.id); });
    var renameBtn = el('button', { class: 'tool-btn', type: 'button', text: 'Rename' });
    renameBtn.addEventListener('click', function () { renameConfig(cfg.id); });
    var exportBtn = el('button', { class: 'tool-btn', type: 'button', text: 'Export' });
    exportBtn.addEventListener('click', function () { exportConfig(cfg.id); });
    var delBtn = el('button', { class: 'tool-btn danger-outline', type: 'button', text: 'Delete' });
    delBtn.addEventListener('click', function () { deleteConfig(cfg.id); });
    actions.appendChild(openBtn);
    actions.appendChild(dupBtn);
    actions.appendChild(renameBtn);
    actions.appendChild(exportBtn);
    actions.appendChild(delBtn);
    row.appendChild(actions);

    list.appendChild(row);
  });
}

// ---- 4. dom helper ----
// el('div', { class: 'x', text: 'hi', onclick: fn }, [children]) -> HTMLElement
function el(tag, props, children) {
  props = props || {}; children = children || [];
  var e = document.createElement(tag);
  Object.keys(props).forEach(function (k) {
    var v = props[k];
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.indexOf('on') === 0 && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  });
  children.forEach(function (c) { e.appendChild(c); });
  return e;
}

// ---- 5. D3 rendering + canvas interactions ----
// Selections are assigned in boot(), once the DOM exists.
var svg, svgEl, viewport, edgesLayer, nodesLayer, drag, zoom;

// Where a ray from the node's centre in direction (dx, dy) leaves its rectangle.
// Used so belts start/end at the station's edge instead of its centre.
// Relies on _w/_h, which buildNodeContent() caches on the node object.
function boundaryPoint(node, dx, dy) {
  var hw = node._w / 2, hh = node._h / 2;
  if (!dx && !dy) return { x: node.x, y: node.y };
  var scale = Math.min(hw / Math.max(Math.abs(dx), 1e-6), hh / Math.max(Math.abs(dy), 1e-6));
  return { x: node.x + dx * scale, y: node.y + dy * scale };
}

// Redraws one station card from scratch. Height grows with the number of
// recipe rows; an empty list still reserves one row (for the 'raw input' / 'sink' hint).
function buildNodeContent(sel, d) {
  var rowsIn = d.inputs.length || 1;
  var rowsOut = d.outputs.length || 1;
  var h = HEADER_H + PAD + LABEL_H + rowsIn * ROW_H + GAP_SECTIONS + LABEL_H + rowsOut * ROW_H + PAD_BOTTOM;
  d._w = NODE_W; d._h = h;
  var w = d._w;

  sel.selectAll('*').remove();
  sel.append('title').text(d.name || 'Untitled');
  sel.append('rect').attr('class', 'node-plate').attr('x', -w / 2).attr('y', -h / 2).attr('width', w).attr('height', h).attr('rx', 8);
  sel.append('text').attr('class', 'node-title').attr('x', -w / 2 + 12).attr('y', -h / 2 + 21).text(d.name || 'Untitled');

  var delG = sel.append('g').attr('class', 'node-del').attr('transform', 'translate(' + (w / 2 - 14) + ',' + (-h / 2 + 14) + ')');
  delG.append('circle').attr('r', 9);
  delG.append('text').attr('class', 'node-del-x').attr('y', 4).attr('text-anchor', 'middle').text('\u00d7');
  delG.on('click', function (event) { event.stopPropagation(); deleteNode(d.id); });

  sel.append('line').attr('class', 'node-divider').attr('x1', -w / 2).attr('x2', w / 2).attr('y1', -h / 2 + HEADER_H).attr('y2', -h / 2 + HEADER_H);

  var cy = -h / 2 + HEADER_H + PAD + LABEL_H;
  sel.append('text').attr('class', 'io-section-label').attr('x', -w / 2 + 12).attr('y', cy).text('IN');
  if (d.inputs.length === 0) {
    cy += ROW_H;
    sel.append('text').attr('class', 'io-empty').attr('x', -w / 2 + 14).attr('y', cy - 4).text('\u2014 raw input \u2014');
  } else {
    d.inputs.forEach(function (row) {
      cy += ROW_H;
      var g = sel.append('g');
      g.append('circle').attr('class', 'io-dot io-dot-in').attr('cx', -w / 2 + 16).attr('cy', cy - 8).attr('r', 3);
      g.append('text').attr('class', 'io-row').attr('x', -w / 2 + 24).attr('y', cy - 4).text(row.qty + '\u00d7 ' + (row.item || '(unnamed)'));
    });
  }
  cy += GAP_SECTIONS;
  sel.append('text').attr('class', 'io-section-label').attr('x', -w / 2 + 12).attr('y', cy).text('OUT');
  if (d.outputs.length === 0) {
    cy += ROW_H;
    sel.append('text').attr('class', 'io-empty').attr('x', -w / 2 + 14).attr('y', cy - 4).text('\u2014 sink \u2014');
  } else {
    d.outputs.forEach(function (row) {
      cy += ROW_H;
      var g = sel.append('g');
      g.append('circle').attr('class', 'io-dot io-dot-out').attr('cx', -w / 2 + 16).attr('cy', cy - 8).attr('r', 3);
      g.append('text').attr('class', 'io-row').attr('x', -w / 2 + 24).attr('y', cy - 4).text(row.qty + '\u00d7 ' + (row.item || '(unnamed)'));
    });
  }
}

// Places a belt's line, speed label and (optional) carried-item chip.
// Labels are offset 13px along the line's normal so they don't sit on the arrow.
function positionBelt(sel, d) {
  var s = d._src, t = d._tgt;
  if (!s || !t) return;
  var dx = t.x - s.x, dy = t.y - s.y;
  var p1 = boundaryPoint(s, dx, dy);
  var p2 = boundaryPoint(t, -dx, -dy);
  sel.select('line.belt-line').attr('x1', p1.x).attr('y1', p1.y).attr('x2', p2.x).attr('y2', p2.y);

  var len = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
  var nx = -(p2.y - p1.y) / len, ny = (p2.x - p1.x) / len;
  var mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
  var lx = mx + nx * 13, ly = my + ny * 13;

  var text = sel.select('text.belt-label');
  text.attr('x', lx).attr('y', ly).text(d.speed + '/min');
  var bbox = text.node().getBBox();
  sel.select('rect.belt-label-bg').attr('x', bbox.x - 4).attr('y', bbox.y - 2).attr('width', bbox.width + 8).attr('height', bbox.height + 4).attr('rx', 4);

  sel.selectAll('g.item-chip').remove();
  if (d.item) {
    var clx = mx + nx * 13, cly = my + ny * 13 - 16;
    var chip = sel.append('g').attr('class', 'item-chip');
    var chipText = chip.append('text').attr('class', 'belt-item-label').attr('x', clx).attr('y', cly).text(d.item);
    var cb = chipText.node().getBBox();
    chip.insert('rect', 'text').attr('class', 'belt-item-bg').attr('x', cb.x - 5).attr('y', cb.y - 2).attr('width', cb.width + 10).attr('height', cb.height + 4).attr('rx', 8);
  }
}

function updateEdgesTouching(nodeId) {
  edgesLayer.selectAll('g.belt').filter(function (d) { return d.sourceId === nodeId || d.targetId === nodeId; })
    .each(function (d) { positionBelt(d3.select(this), d); });
}

// In connect mode: 1st click picks the source, 2nd click (different station)
// creates the belt, clicking the source again cancels. Otherwise: select it.
function handleNodeClick(d) {
  if (connectMode) {
    if (!connectSource) {
      connectSource = d.id;
      render();
    } else if (connectSource === d.id) {
      exitConnectMode();
    } else {
      var belt = { id: uid('b'), sourceId: connectSource, targetId: d.id, speed: 10, item: null };
      state.belts.push(belt);
      exitConnectMode();
      selection = { type: 'belt', id: belt.id };
      render(); renderInspector(); saveState();
    }
    return;
  }
  selection = { type: 'node', id: d.id };
  render(); renderInspector();
}

// D3 data-join keyed by id: keeps SVG in sync with `state`.
// Belts are drawn from shallow copies carrying _src/_tgt node references, so
// the saved belt objects never hold circular references. Belts whose endpoints
// no longer exist are skipped.
function render() {
  var nodeSel = nodesLayer.selectAll('g.node').data(state.nodes, function (d) { return d.id; });
  nodeSel.exit().remove();
  var nodeEnter = nodeSel.enter().append('g').attr('class', 'node');
  nodeEnter.call(drag);
  nodeEnter.on('click', function (event, d) {
    event.stopPropagation();
    if (dragMoved) return;
    handleNodeClick(d);
  });
  var nodeMerge = nodeEnter.merge(nodeSel);
  nodeMerge.each(function (d) { buildNodeContent(d3.select(this), d); });
  nodeMerge.attr('transform', function (d) { return 'translate(' + d.x + ',' + d.y + ')'; });
  nodeMerge.classed('selected', function (d) { return selection.type === 'node' && selection.id === d.id; });
  nodeMerge.classed('connect-pending', function (d) { return connectMode && connectSource === d.id; });

  var edgeData = state.belts.map(function (b) {
    var src = state.nodes.filter(function (n) { return n.id === b.sourceId; })[0];
    var tgt = state.nodes.filter(function (n) { return n.id === b.targetId; })[0];
    var copy = {};
    Object.keys(b).forEach(function (k) { copy[k] = b[k]; });
    copy._src = src; copy._tgt = tgt;
    return copy;
  }).filter(function (e) { return e._src && e._tgt; });

  var edgeSel = edgesLayer.selectAll('g.belt').data(edgeData, function (d) { return d.id; });
  edgeSel.exit().remove();
  var edgeEnter = edgeSel.enter().append('g').attr('class', 'belt');
  edgeEnter.append('line').attr('class', 'belt-line').attr('marker-end', 'url(#arrow)');
  edgeEnter.append('rect').attr('class', 'belt-label-bg');
  edgeEnter.append('text').attr('class', 'belt-label');
  edgeEnter.on('click', function (event, d) {
    event.stopPropagation();
    selection = { type: 'belt', id: d.id };
    render(); renderInspector();
  });
  var edgeMerge = edgeEnter.merge(edgeSel);
  edgeMerge.classed('selected', function (d) { return selection.type === 'belt' && selection.id === d.id; });
  edgeMerge.each(function (d) { positionBelt(d3.select(this), d); });
}

function addNode() {
  var rect = svgEl.getBoundingClientRect();
  var cx = (rect.width || 900) / 2 + (Math.random() * 80 - 40);
  var cy = (rect.height || 600) / 2 + (Math.random() * 80 - 40);
  var n = { id: uid('n'), name: 'New station', x: cx, y: cy, inputs: [], outputs: [] };
  state.nodes.push(n);
  selection = { type: 'node', id: n.id };
  render(); renderInspector(); saveState();
}

function deleteNode(id) {
  var n = state.nodes.filter(function (x) { return x.id === id; })[0];
  if (!n) return;
  var connected = state.belts.filter(function (b) { return b.sourceId === id || b.targetId === id; }).length;
  var msg = connected > 0
    ? 'Delete "' + n.name + '" and its ' + connected + ' connected belt' + (connected > 1 ? 's' : '') + '?'
    : 'Delete "' + n.name + '"?';
  if (!confirm(msg)) return;
  state.belts = state.belts.filter(function (b) { return b.sourceId !== id && b.targetId !== id; });
  state.nodes = state.nodes.filter(function (x) { return x.id !== id; });
  if (selection.id === id) selection = { type: null, id: null };
  render(); renderInspector(); saveState();
}

function deleteBelt(id) {
  state.belts = state.belts.filter(function (b) { return b.id !== id; });
  if (selection.id === id) selection = { type: null, id: null };
  render(); renderInspector(); saveState();
}

function toggleConnectMode() {
  connectMode = !connectMode;
  connectSource = null;
  document.getElementById('connect-banner').classList.toggle('visible', connectMode);
  document.getElementById('btn-connect').classList.toggle('active', connectMode);
  svgEl.classList.toggle('connecting', connectMode);
  render();
}
function exitConnectMode() {
  connectMode = false; connectSource = null;
  document.getElementById('connect-banner').classList.remove('visible');
  document.getElementById('btn-connect').classList.remove('active');
  svgEl.classList.remove('connecting');
  render();
}

// One-shot force-directed layout: runs the simulation synchronously (320 ticks)
// and writes the resulting x/y straight into the node objects, then saves.
function runAutoLayout() {
  if (state.nodes.length === 0) return;
  var rect = svgEl.getBoundingClientRect();
  var w = rect.width || 900, h = rect.height || 600;
  var links = state.belts.map(function (b) { return { source: b.sourceId, target: b.targetId }; });
  var sim = d3.forceSimulation(state.nodes)
    .force('link', d3.forceLink(links).id(function (d) { return d.id; }).distance(180).strength(0.6))
    .force('charge', d3.forceManyBody().strength(-500))
    .force('center', d3.forceCenter(w / 2, h / 2))
    .force('collide', d3.forceCollide().radius(95))
    .stop();
  for (var i = 0; i < 320; i++) sim.tick();
  render();
  saveState();
}

// ---- 6. inspector (right-hand edit panel) ----
function renderInspector() {
  var root = document.getElementById('inspector-content');
  root.innerHTML = '';
  if (selection.type === 'node') {
    var n = state.nodes.filter(function (x) { return x.id === selection.id; })[0];
    if (!n) { selection = { type: null, id: null }; renderInspector(); return; }
    root.appendChild(buildNodeInspector(n));
  } else if (selection.type === 'belt') {
    var b = state.belts.filter(function (x) { return x.id === selection.id; })[0];
    if (!b) { selection = { type: null, id: null }; renderInspector(); return; }
    root.appendChild(buildBeltInspector(b));
  } else {
    root.appendChild(buildEmptyInspector());
  }
}

function buildEmptyInspector() {
  var wrap = el('div', { class: 'insp-empty' });
  wrap.appendChild(el('div', { class: 'insp-section-label', text: 'Inspector' }));
  wrap.appendChild(el('p', { class: 'insp-help', text: 'Select a station or belt on the canvas to edit it.' }));
  wrap.appendChild(el('p', { class: 'insp-help', text: 'Use "+ Station" to add a new one, or "Connect belt" to wire two stations together.' }));
  wrap.appendChild(el('p', { class: 'insp-stat', text: state.nodes.length + ' station(s), ' + state.belts.length + ' belt(s) in this network.' }));
  return wrap;
}

function buildIORow(n, listKey, row) {
  var itemInput = el('input', { type: 'text', class: 'field-input mono', value: row.item, placeholder: 'item name' });
  itemInput.addEventListener('input', function (e) { row.item = e.target.value; render(); scheduleSave(); });
  var qtyInput = el('input', { type: 'number', class: 'field-input mono qty', value: row.qty, min: '0', step: '1' });
  qtyInput.addEventListener('input', function (e) { row.qty = Number(e.target.value) || 0; render(); scheduleSave(); });
  var removeBtn = el('button', { class: 'row-remove', text: '\u00d7', title: 'Remove', type: 'button' });
  removeBtn.addEventListener('click', function () {
    n[listKey] = n[listKey].filter(function (r) { return r.id !== row.id; });
    render(); renderInspector(); saveState();
  });
  return el('div', { class: 'io-row-field' }, [itemInput, qtyInput, removeBtn]);
}

function buildNodeInspector(n) {
  var wrap = el('div', { class: 'insp-node' });
  wrap.appendChild(el('div', { class: 'insp-section-label', text: 'Station' }));

  var nameLabel = el('label', { class: 'field-label', text: 'Name' });
  var nameInput = el('input', { type: 'text', class: 'field-input', value: n.name });
  nameInput.addEventListener('input', function (e) { n.name = e.target.value; render(); scheduleSave(); });
  wrap.appendChild(el('div', { class: 'field-row' }, [nameLabel, nameInput]));

  wrap.appendChild(el('div', { class: 'insp-divider' }));
  wrap.appendChild(el('div', { class: 'insp-section-label small', text: 'Inputs' }));
  var inList = el('div', { class: 'io-list' });
  n.inputs.forEach(function (row) { inList.appendChild(buildIORow(n, 'inputs', row)); });
  wrap.appendChild(inList);
  var addIn = el('button', { class: 'add-row-btn', text: '+ Add input', type: 'button' });
  addIn.addEventListener('click', function () {
    n.inputs.push({ id: uid('io'), item: '', qty: 1 });
    render(); renderInspector(); saveState();
  });
  wrap.appendChild(addIn);

  wrap.appendChild(el('div', { class: 'insp-divider' }));
  wrap.appendChild(el('div', { class: 'insp-section-label small', text: 'Outputs' }));
  var outList = el('div', { class: 'io-list' });
  n.outputs.forEach(function (row) { outList.appendChild(buildIORow(n, 'outputs', row)); });
  wrap.appendChild(outList);
  var addOut = el('button', { class: 'add-row-btn', text: '+ Add output', type: 'button' });
  addOut.addEventListener('click', function () {
    n.outputs.push({ id: uid('io'), item: '', qty: 1 });
    render(); renderInspector(); saveState();
  });
  wrap.appendChild(addOut);

  wrap.appendChild(el('div', { class: 'insp-divider' }));
  var delBtn = el('button', { class: 'danger-btn', text: 'Delete station', type: 'button' });
  delBtn.addEventListener('click', function () { deleteNode(n.id); });
  wrap.appendChild(delBtn);

  return wrap;
}

// The 'Carries' dropdown only offers items listed in the SOURCE station's outputs.
// Nothing checks that the target station actually consumes that item.
function buildBeltInspector(b) {
  var src = state.nodes.filter(function (x) { return x.id === b.sourceId; })[0];
  var tgt = state.nodes.filter(function (x) { return x.id === b.targetId; })[0];
  var wrap = el('div', { class: 'insp-belt' });
  wrap.appendChild(el('div', { class: 'insp-section-label', text: 'Belt' }));
  wrap.appendChild(el('div', { class: 'belt-route mono', text: (src ? src.name : '?') + '  \u2192  ' + (tgt ? tgt.name : '?') }));

  var speedLabel = el('label', { class: 'field-label', text: 'Speed (units / min)' });
  var speedInput = el('input', { type: 'number', class: 'field-input mono', value: b.speed, min: '0', step: '1' });
  speedInput.addEventListener('input', function (e) { b.speed = Number(e.target.value) || 0; render(); scheduleSave(); });
  wrap.appendChild(el('div', { class: 'field-row' }, [speedLabel, speedInput]));

  var carriesLabel = el('label', { class: 'field-label', text: 'Carries' });
  var select = el('select', { class: 'field-input' });
  select.appendChild(el('option', { value: '', text: 'Unspecified' }));
  if (src) {
    src.outputs.filter(function (o) { return o.item; }).forEach(function (o) {
      var opt = el('option', { value: o.item, text: o.item });
      if (b.item === o.item) opt.setAttribute('selected', 'selected');
      select.appendChild(opt);
    });
  }
  select.addEventListener('change', function (e) { b.item = e.target.value || null; render(); saveState(); });
  wrap.appendChild(el('div', { class: 'field-row' }, [carriesLabel, select]));

  wrap.appendChild(el('div', { class: 'insp-divider' }));
  var delBtn = el('button', { class: 'danger-btn', text: 'Delete belt', type: 'button' });
  delBtn.addEventListener('click', function () { deleteBelt(b.id); });
  wrap.appendChild(delBtn);

  return wrap;
}

// ---- 7. boot ----
// Wires up D3 behaviours, toolbar buttons, the configurations modal and keyboard shortcuts.
function boot() {
  svg = d3.select('#canvas');
  svgEl = document.getElementById('canvas');
  viewport = svg.select('#viewport');
  edgesLayer = viewport.select('#edges-layer');
  nodesLayer = viewport.select('#nodes-layer');

  // `dragMoved` lets the node click handler ignore the click that ends a real drag.
  var dragStartX = 0, dragStartY = 0;
  drag = d3.drag()
    .clickDistance(4)
    .on('start', function (event) {
      dragMoved = false;
      dragStartX = event.x; dragStartY = event.y;
      d3.select(this).raise();
    })
    .on('drag', function (event, d) {
      if (!dragMoved && Math.hypot(event.x - dragStartX, event.y - dragStartY) > 3) dragMoved = true;
      d.x = event.x; d.y = event.y;
      d3.select(this).attr('transform', 'translate(' + d.x + ',' + d.y + ')');
      updateEdgesTouching(d.id);
    })
    .on('end', function () { saveState(); });

  zoom = d3.zoom().scaleExtent([0.3, 2.5]).on('zoom', function (event) { viewport.attr('transform', event.transform); });
  svg.call(zoom).on('dblclick.zoom', null);

  svg.on('click', function () {
    if (connectMode) { exitConnectMode(); return; }
    selection = { type: null, id: null };
    render(); renderInspector();
  });

  document.getElementById('btn-add-node').addEventListener('click', addNode);
  document.getElementById('btn-connect').addEventListener('click', toggleConnectMode);
  document.getElementById('btn-auto-layout').addEventListener('click', runAutoLayout);

  updateActiveConfigLabel();
  document.getElementById('btn-configs').addEventListener('click', openConfigsModal);
  document.getElementById('configs-close').addEventListener('click', closeConfigsModal);
  document.getElementById('configs-overlay').addEventListener('click', function (event) {
    if (event.target.id === 'configs-overlay') closeConfigsModal();
  });
  document.getElementById('configs-save-new').addEventListener('click', function () {
    var input = document.getElementById('configs-save-name');
    saveCurrentAsConfig(input.value);
    input.value = '';
  });
  document.getElementById('configs-save-name').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') document.getElementById('configs-save-new').click();
  });
  document.getElementById('configs-import-btn').addEventListener('click', function () {
    document.getElementById('configs-import-file').click();
  });
  document.getElementById('configs-import-file').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (file) importConfigFromFile(file);
    e.target.value = '';
  });

  document.getElementById('btn-clear').addEventListener('click', function () {
    if (!confirm('Clear the entire network? This cannot be undone.')) return;
    state = { nodes: [], belts: [] };
    selection = { type: null, id: null };
    exitConnectMode();
    render(); renderInspector(); saveState();
  });

  // Esc: close modal > leave connect mode > clear selection.
  // Delete/Backspace: remove the selection (stations ask to confirm; belts do not).
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'select' || tag === 'textarea';
    if (e.key === 'Escape') {
      if (document.getElementById('configs-overlay').classList.contains('visible')) closeConfigsModal();
      else if (connectMode) exitConnectMode();
      else { selection = { type: null, id: null }; render(); renderInspector(); }
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && selection.id) {
      if (selection.type === 'node') deleteNode(selection.id);
      else if (selection.type === 'belt') deleteBelt(selection.id);
    }
  });

  render();
  renderInspector();
}

document.addEventListener('DOMContentLoaded', boot);
