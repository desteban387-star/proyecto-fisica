const canvas = document.getElementById('bridgeCanvas');
const ctx = canvas.getContext('2d');

const btnAddNode = document.getElementById('btnAddNode');
const btnAddBar = document.getElementById('btnAddBar');
const btnMove = document.getElementById('btnMove');
const btnTest = document.getElementById('btnTest');
const modeLabel = document.getElementById('modeLabel');
const materialOptions = document.getElementById('materialOptions');
const angleInput = document.getElementById('angleInput');
const lengthInput = document.getElementById('lengthInput');
const statWeight = document.getElementById('statWeight');
const statLength = document.getElementById('statLength');
const statCost = document.getElementById('statCost');
const statCOM = document.getElementById('statCOM');
const statResistance = document.getElementById('statResistance');
const statSafety = document.getElementById('statSafety');
const statDeformation = document.getElementById('statDeformation');
const statConnected = document.getElementById('statConnected');
const statBars = document.getElementById('statBars');
const statNodes = document.getElementById('statNodes');
const comLabel = document.getElementById('comLabel');
const stabilityLabel = document.getElementById('stabilityLabel');
const toggleTheme = document.getElementById('toggleTheme');

const materials = {
  madera: {
    name: 'Madera',
    color: '#d18f58',
    weight: 0.8,
    strength: 8,
    flexibility: 0.9,
    cost: 18,
  },
  acero: {
    name: 'Acero',
    color: '#64c6ff',
    weight: 1.4,
    strength: 16,
    flexibility: 0.55,
    cost: 42,
  },
  concreto: {
    name: 'Concreto',
    color: '#a5a6b6',
    weight: 1.2,
    strength: 12,
    flexibility: 0.3,
    cost: 34,
  },
  aluminio: {
    name: 'Aluminio',
    color: '#c0c0c0',
    weight: 0.7,
    strength: 10,
    flexibility: 0.8,
    cost: 25,
  },
  titanio: {
    name: 'Titanio',
    color: '#e6e6fa',
    weight: 1.0,
    strength: 20,
    flexibility: 0.4,
    cost: 60,
  },
};

const state = {
  nodes: [],
  bars: [],
  brokenBars: [],
  currentMaterial: 'madera',
  mode: 'node',
  selectedBar: null,
  connectFirst: null,
  hoverNode: null,
  draggingNode: null,
  vehicleX: 0,
  vehicleY: 110,
  vehicleVY: 0,
  testMode: false,
};

const config = {
  nodeRadius: 10,
  gridSize: 32,
  gravity: 0.3,
  vehicleSpeed: 0.9,
  maxLoadFactor: 1.25,
  vehicleMass: 1.3,
};

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  ensureSupportNodes();
}

window.addEventListener('resize', debounce(resizeCanvas, 80));

function isSupportNode(node) {
  return Boolean(node && node.isSupport);
}

function ensureSupportNodes() {
  const floorY = canvas.height - 50;
  if (!state.nodes.some((node) => node.isSupport && node.id === 'support-left')) {
    state.nodes.push({ x: 80, y: floorY, id: 'support-left', fixed: true, isSupport: true });
  }
  if (!state.nodes.some((node) => node.isSupport && node.id === 'support-right')) {
    state.nodes.push({ x: canvas.width - 80, y: floorY, id: 'support-right', fixed: true, isSupport: true });
  }
  state.nodes.forEach((node) => {
    if (isSupportNode(node)) {
      node.y = floorY;
    }
  });
  refreshBarGeometry();
}

function normalizeNodePosition(node) {
  const floorY = canvas.height - 50;
  if (node.y > floorY - 20) {
    node.y = floorY;
    node.fixed = true;
  }
}

function refreshBarGeometry() {
  state.bars.forEach((bar) => {
    bar.length = distance(bar.a, bar.b);
    bar.angle = computeAngle(bar.a, bar.b);
  });
}


function debounce(fn, delay = 80) {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
}

function createMaterialOptions() {
  Object.entries(materials).forEach(([key, material]) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'material-card';
    card.innerHTML = `<div>
        <span class="material-name">${material.name}</span>
        <span class="material-stats">Peso ${material.weight} | Res ${material.strength}</span>
      </div>
      <span class="material-chip" style="background:${material.color}"></span>`;
    card.addEventListener('click', () => selectMaterial(key));
    materialOptions.appendChild(card);
  });
  selectMaterial(state.currentMaterial);
}

function selectMaterial(key) {
  state.currentMaterial = key;
  Array.from(materialOptions.children).forEach((button, index) => {
    const materialKey = Object.keys(materials)[index];
    button.classList.toggle('active', materialKey === key);
  });
  render();
}

function setMode(mode) {
  state.mode = mode;
  btnAddNode.classList.toggle('active', mode === 'node');
  btnAddBar.classList.toggle('active', mode === 'bar');
  btnMove.classList.toggle('active', mode === 'move');
  btnTest.classList.toggle('active', mode === 'test');
  modeLabel.textContent =
    mode === 'node'
      ? 'Añadir nodos'
      : mode === 'bar'
      ? 'Añadir barras'
      : mode === 'move'
      ? 'Mover nodos'
      : 'Modo prueba';
  state.connectFirst = null;
  state.testMode = mode === 'test';
  if (!state.testMode) {
    state.vehicleX = 0;
    state.vehicleY = 110;
    state.vehicleVY = 0;
    state.brokenBars = []; // Limpiar barras rotas
  }
  render();
}

btnAddNode.addEventListener('click', () => setMode('node'));
btnAddBar.addEventListener('click', () => setMode('bar'));
btnMove.addEventListener('click', () => setMode('move'));
btnTest.addEventListener('click', () => setMode('test'));

canvas.addEventListener('pointerdown', handlePointerDown);
canvas.addEventListener('pointermove', handlePointerMove);
canvas.addEventListener('pointerup', handlePointerUp);
canvas.addEventListener('pointerleave', () => {
  state.hoverNode = null;
  state.draggingNode = null;
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

angleInput.addEventListener('input', render);
lengthInput.addEventListener('input', render);

toggleTheme.addEventListener('click', () => {
  document.body.classList.toggle('light-mode');
  toggleTheme.textContent = document.body.classList.contains('light-mode') ? '🌙' : '☀️';
});

document.addEventListener('keydown', (event) => {
  switch (event.key.toLowerCase()) {
    case 'n':
      setMode('node');
      break;
    case 'b':
      setMode('bar');
      break;
    case 'm':
      setMode('move');
      break;
    case 't':
      setMode('test');
      break;
    case 'delete':
    case 'backspace':
      if (state.hoverNode && !state.testMode) {
        deleteNode(state.hoverNode);
      }
      break;
  }
});

function handlePointerDown(event) {
  event.preventDefault();
  if (state.testMode) return; // Disable placing/modifying in test mode

  const pos = getPointerPosition(event);
  const node = findNodeAt(pos);

  if (event.button === 2 && node) { // Right-click on node
    deleteNode(node);
    return;
  }

  if (state.mode === 'node' && !node) {
    addNode(pos.x, pos.y);
    return;
  }

  if (!node) {
    // No node at position, and not in node mode, do nothing
    return;
  }

  // Now there is a node
  if (state.mode === 'bar') {
    if (!state.connectFirst) {
      state.connectFirst = node;
    } else if (state.connectFirst !== node) {
      addBar(state.connectFirst, node);
      state.connectFirst = null;
    }
  } else if (state.mode === 'move' && !isSupportNode(node)) {
    state.draggingNode = node;
  }
}

function handlePointerMove(event) {
  const pos = getPointerPosition(event);
  if (state.draggingNode && state.mode === 'move' && !state.testMode) {
    state.draggingNode.x = Math.max(40, Math.min(pos.x, canvas.width - 40));
    state.draggingNode.y = Math.max(40, Math.min(pos.y, canvas.height - 40));
    normalizeNodePosition(state.draggingNode);
    refreshBarGeometry();
    updateStats();
    render();
    return;
  }
  state.hoverNode = findNodeAt(pos);
  render();
}

function handlePointerUp() {
  state.draggingNode = null;
}

function getPointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

function addNode(x, y) {
  const node = { x, y, id: crypto.randomUUID(), fixed: false };
  normalizeNodePosition(node);
  state.nodes.push(node);
  updateStats();
  render();
}

function deleteNode(node) {
  if (isSupportNode(node)) return; // No eliminar anclas de soporte

  // Remove all bars connected to this node
  state.bars = state.bars.filter(bar => bar.a !== node && bar.b !== node);
  // Remove the node
  state.nodes = state.nodes.filter(n => n !== node);
  // Reset selections
  state.connectFirst = null;
  state.draggingNode = null;
  state.hoverNode = null;
  updateStats();
  render();
}

function canConnectBar(fromNode, toNode) {
  if (fromNode === toNode) return false;
  if (state.bars.some((bar) => (bar.a === fromNode && bar.b === toNode) || (bar.a === toNode && bar.b === fromNode))) {
    return false;
  }
  if (distance(fromNode, toNode) < config.nodeRadius * 2) return false;
  return true;
}

function addBar(fromNode, toNode) {
  if (!canConnectBar(fromNode, toNode)) {
    state.connectFirst = null;
    return;
  }
  const length = distance(fromNode, toNode);
  state.bars.push({
    a: fromNode,
    b: toNode,
    material: state.currentMaterial,
    length,
    angle: computeAngle(fromNode, toNode),
    id: crypto.randomUUID(),
  });
  updateStats();
  render();
}

function createBrokenBar(bar) {
  return {
    material: bar.material,
    length: bar.length,
    angle: bar.angle,
    vy: 0,
    ax: bar.a.x,
    ay: bar.a.y,
    bx: bar.b.x,
    by: bar.b.y,
    id: bar.id,
  };
}

function findNodeAt(pos) {
  return state.nodes.find((node) => distance(node, pos) < config.nodeRadius * 1.0) || null;
}

function drawGrid() {
  const step = config.gridSize;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
  // Dibujar piso
  ctx.strokeStyle = 'rgba(92, 157, 255, 0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, canvas.height - 50);
  ctx.lineTo(canvas.width, canvas.height - 50);
  ctx.stroke();
  ctx.restore();
}

function drawBars() {
  // Dibujar barras activas
  state.bars.forEach((bar) => {
    const mat = materials[bar.material];
    const load = computeBarLoad(bar);
    const canHold = load <= mat.strength;
    const ratio = load / mat.strength;
    const deform = ratio > 0.8 ? (ratio - 0.8) * 20 : 0;

    ctx.save();
    ctx.strokeStyle = canHold ? mat.color : 'rgba(255, 107, 107, 0.95)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (deform > 0) {
      const midX = (bar.a.x + bar.b.x) / 2;
      const midY = (bar.a.y + bar.b.y) / 2 + deform;
      ctx.moveTo(bar.a.x, bar.a.y);
      ctx.quadraticCurveTo(midX, midY, bar.b.x, bar.b.y);
    } else {
      ctx.moveTo(bar.a.x, bar.a.y);
      ctx.lineTo(bar.b.x, bar.b.y);
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.font = '12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const mid = { x: (bar.a.x + bar.b.x) / 2, y: (bar.a.y + bar.b.y) / 2 };
    ctx.fillText(`${bar.length.toFixed(1)}m`, mid.x, mid.y - 18);
    ctx.fillText(`${bar.angle.toFixed(0)}°`, mid.x, mid.y + 8);
    ctx.restore();
  });

  // Dibujar barras rotas
  state.brokenBars.forEach((bar) => {
    const mat = materials[bar.material];
    ctx.save();
    ctx.strokeStyle = 'rgba(100, 100, 100, 0.6)';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bar.ax, bar.ay);
    ctx.lineTo(bar.bx, bar.by);
    ctx.stroke();
    ctx.restore();
  });
}

function drawNodes() {
  state.nodes.forEach((node) => {
    ctx.save();
    const active = node === state.hoverNode;
    const fillColor = isSupportNode(node)
      ? 'rgba(92, 157, 255, 0.95)'
      : active
      ? 'rgba(150, 211, 255, 0.95)'
      : 'rgba(255, 255, 255, 0.95)';
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = isSupportNode(node) ? 'rgba(92, 157, 255, 0.8)' : 'rgba(255,255,255,0.24)';
    ctx.lineWidth = isSupportNode(node) ? 3 : 2;
    ctx.beginPath();
    ctx.arc(node.x, node.y, config.nodeRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (isSupportNode(node)) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(node.x - 6, node.y + 8, 12, 6);
    }
    ctx.restore();
  });
}

function drawPreviewBar() {
  if (state.mode !== 'bar') return;
  const start = state.connectFirst;
  if (!start) return;
  const angle = (Math.PI / 180) * angleInput.value;
  const length = Number(lengthInput.value);
  const preview = {
    x2: start.x + Math.cos(angle) * length,
    y2: start.y + Math.sin(angle) * length,
  };

  ctx.save();
  ctx.strokeStyle = 'rgba(92, 157, 255, 0.55)';
  ctx.lineWidth = 6;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(preview.x2, preview.y2);
  ctx.stroke();
  ctx.restore();
}

function drawCenterOfMass() {
  const center = computeCenterOfMass();
  if (!center) return;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 125, 90, 0.95)';
  ctx.shadowColor = 'rgba(255, 125, 90, 0.35)';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(center.x, center.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function computeCenterOfMass() {
  if (state.bars.length === 0) return null;
  let totalMass = 0;
  let weightedX = 0;
  let weightedY = 0;
  state.bars.forEach((bar) => {
    const mat = materials[bar.material];
    const mass = bar.length * mat.weight;
    const midX = (bar.a.x + bar.b.x) / 2;
    const midY = (bar.a.y + bar.b.y) / 2;
    weightedX += midX * mass;
    weightedY += midY * mass;
    totalMass += mass;
  });
  if (totalMass === 0) return null;
  return { x: weightedX / totalMass, y: weightedY / totalMass };
}

function computeAngle(a, b) {
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

function isBridgeConnected() {
  if (state.nodes.length === 0) return true;
  const visited = new Set();
  const queue = [state.nodes[0]];
  visited.add(state.nodes[0].id);
  while (queue.length > 0) {
    const node = queue.shift();
    state.bars.forEach((bar) => {
      if (bar.a === node && !visited.has(bar.b.id)) {
        visited.add(bar.b.id);
        queue.push(bar.b);
      }
      if (bar.b === node && !visited.has(bar.a.id)) {
        visited.add(bar.a.id);
        queue.push(bar.a);
      }
    });
  }
  return visited.size === state.nodes.length;
}

function computeStats() {
  const relevantBars = state.bars;
  let totalWeight = 0;
  let totalCost = 0;
  let totalLength = 0;
  let worstRatio = 0;
  let deformation = 0;

  relevantBars.forEach((bar) => {
    const mat = materials[bar.material];
    totalWeight += bar.length * mat.weight;
    totalCost += bar.length * mat.cost;
    totalLength += bar.length;
    const load = computeBarLoad(bar);
    const ratio = load / mat.strength;
    worstRatio = Math.max(worstRatio, ratio);
    if (ratio > 0.8) deformation += (ratio - 0.8) * bar.length;
  });

  const connected = isBridgeConnected();

  return {
    totalWeight,
    totalCost,
    totalLength,
    stability: connected ? 1 - Math.min(worstRatio, 2) : 0,
    maxRatio: worstRatio,
    deformation,
    connected,
  };
}

function computeBarLoad(bar) {
  const mat = materials[bar.material];
  const selfWeight = bar.length * mat.weight * 0.03; // Carga menor del peso propio
  let load = selfWeight;

  if (state.testMode) {
    const centerX = (bar.a.x + bar.b.x) / 2;
    const vehiclePressure = Math.max(0, 1 - Math.abs(state.vehicleX - centerX) / 300);
    load += vehiclePressure * config.vehicleMass * 2.5; // Presión vehículo más suave
  }

  const supportCount = (bar.a.fixed ? 1 : 0) + (bar.b.fixed ? 1 : 0);
  if (supportCount > 0) {
    const supportFactor = 1 - supportCount * 0.12;
    load *= Math.max(0.7, supportFactor);
  }

  return load;
}

function updateStats() {
  const stats = computeStats();
  statWeight.textContent = `${stats.totalWeight.toFixed(1)} kg`;
  statLength.textContent = `${stats.totalLength.toFixed(1)} m`;
  statCost.textContent = `$${stats.totalCost.toFixed(0)}`;
  statDeformation.textContent = stats.deformation.toFixed(1);
  statConnected.textContent = stats.connected ? 'Sí' : 'No';
  statBars.textContent = `${state.bars.length}`;
  statNodes.textContent = `${state.nodes.length}`;
  if (stats.totalLength) {
    const center = computeCenterOfMass();
    statCOM.textContent = `${center.x.toFixed(0)}, ${center.y.toFixed(0)}`;
  } else {
    statCOM.textContent = '-';
  }
  let stabilityText = 'N/A';
  let labelColor = 'var(--text)';
  let safetyText = '-';
  let safetyClass = '';

  if (state.bars.length > 0) {
    if (!stats.connected) {
      stabilityText = 'Desconectado';
      labelColor = 'var(--warning)';
      safetyText = 'Inseguro';
      safetyClass = 'safety-danger';
    } else if (stats.maxRatio < 0.6) {
      stabilityText = 'Estable';
      labelColor = 'var(--success)';
      safetyText = 'Alta';
      safetyClass = 'safety-safe';
    } else if (stats.maxRatio < 0.9) {
      stabilityText = 'Advertencia';
      labelColor = 'var(--warning)';
      safetyText = 'Media';
      safetyClass = 'safety-warning';
    } else {
      stabilityText = 'Crítico';
      labelColor = 'var(--danger)';
      safetyText = 'Baja';
      safetyClass = 'safety-danger';
    }
    statResistance.textContent = `${(stats.maxRatio * 100).toFixed(0)}% carga`;
  } else {
    statResistance.textContent = '-';
    safetyText = '-';
    safetyClass = '';
  }

  stabilityLabel.textContent = stabilityText;
  stabilityLabel.style.color = labelColor;
  statSafety.textContent = safetyText;
  statSafety.className = safetyClass;
}

function updateSimulation() {
  if (!state.testMode) return;
  state.vehicleX += config.vehicleSpeed;
  if (state.vehicleX > canvas.clientWidth + 40) {
    state.vehicleX = -40;
  }
  // Aplicar gravedad al vehículo
  state.vehicleVY += config.gravity;
  state.vehicleY += state.vehicleVY;
  // Colisión con piso
  const floorY = canvas.clientHeight - 50;
  if (state.vehicleY > floorY - 32) {
    state.vehicleY = floorY - 32;
    state.vehicleVY = 0;
  }
  // Colisión con barras
  state.bars.forEach((bar) => {
    const barMinX = Math.min(bar.a.x, bar.b.x);
    const barMaxX = Math.max(bar.a.x, bar.b.x);
    const barY = (bar.a.y + bar.b.y) / 2;
    if (state.vehicleX > barMinX && state.vehicleX < barMaxX && state.vehicleY + 32 >= barY && state.vehicleVY > 0) {
      state.vehicleY = barY - 32;
      state.vehicleVY = 0;
    }
  });

  // Verificar colapso de barras
  state.bars = state.bars.filter((bar) => {
    const load = computeBarLoad(bar);
    const mat = materials[bar.material];
    const allowedLoad = mat.strength * config.maxLoadFactor;
    if (load > allowedLoad) {
      state.brokenBars.push(createBrokenBar(bar));
      return false;
    }
    return true;
  });

  // Actualizar barras rotas
  state.brokenBars.forEach((bar) => {
    bar.vy += config.gravity * 0.5; // Gravedad más lenta para barras
    const midY = (bar.ay + bar.by) / 2;
    bar.ay += bar.vy;
    bar.by += bar.vy;
    if (midY > floorY) {
      bar.ay = floorY;
      bar.by = floorY;
      bar.vy = 0;
    }
  });
}

function drawVehicle() {
  if (!state.testMode) return;
  ctx.save();
  ctx.fillStyle = 'rgba(92, 157, 255, 0.95)';
  ctx.fillRect(state.vehicleX - 24, state.vehicleY - 16, 52, 32);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  ctx.arc(state.vehicleX - 12, state.vehicleY + 20, 8, 0, Math.PI * 2);
  ctx.arc(state.vehicleX + 12, state.vehicleY + 20, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFailureZones() {
  state.bars.forEach((bar) => {
    const mat = materials[bar.material];
    const load = computeBarLoad(bar);
    if (load > mat.strength) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 107, 107, 0.8)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(bar.a.x, bar.a.y);
      ctx.lineTo(bar.b.x, bar.b.y);
      ctx.stroke();
      ctx.restore();
    }
  });
}

function drawMetrics() {
  if (!state.connectFirst) return;
  const start = state.connectFirst;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = '13px Inter, sans-serif';
  ctx.fillText('Selecciona segundo nodo o mueve la barra previa', 20, 34);
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  drawFailureZones();
  drawBars();
  drawPreviewBar();
  drawNodes();
  drawCenterOfMass();
  drawVehicle();
  drawMetrics();
  updateStats();
}

function loop() {
  updateSimulation();
  render();
  requestAnimationFrame(loop);
}

createMaterialOptions();
setMode('node');
resizeCanvas();
ensureSupportNodes();
loop();
