const svg = document.getElementById("board");

const turnLabel = document.getElementById("turnLabel");
const hunterMovesLabel = document.getElementById("hunterMoves");
const roundLabel = document.getElementById("roundLabel");
const scoreRound1Label = document.getElementById("scoreRound1");
const scoreRound2Label = document.getElementById("scoreRound2");
const winnerLabel = document.getElementById("winnerLabel");
const messageLabel = document.getElementById("message");
const subtitleLabel = document.querySelector(".subtitle");

const gameModeSelect = document.getElementById("gameModeSelect");
const botLevelSelect = document.getElementById("botLevelSelect");
const botLevelWrap = document.getElementById("botLevelWrap");
const rotateBoardBtn = document.getElementById("rotateBoardBtn");

const resetRoundBtn = document.getElementById("resetRoundBtn");
const swapRolesBtn = document.getElementById("swapRolesBtn");
const newMatchBtn = document.getElementById("newMatchBtn");

const players = {
  p1: "Speler 1",
  p2: "Speler 2"
};

const roundRoles = {
  1: { hunter: "p1", prey: "p2" },
  2: { hunter: "p2", prey: "p1" }
};

const rawNodes = {
  A: { x: 70, y: 70 },
  B: { x: 260, y: 70 },
  C: { x: 500, y: 70 },
  D: { x: 740, y: 70 },
  E: { x: 930, y: 70 },
  F: { x: 70, y: 280 },
  G: { x: 930, y: 280 },
  H: { x: 70, y: 460 },
  I: { x: 930, y: 460 },
  J: { x: 70, y: 650 },
  K: { x: 260, y: 650 },
  L: { x: 500, y: 650 },
  M: { x: 740, y: 650 },
  N: { x: 930, y: 650 }
};

const nodes = Object.fromEntries(
  Object.entries(rawNodes).map(([id, point]) => [id, { x: point.y, y: 1000 - point.x }])
);

const edges = [
  ["A", "B"], ["B", "C"], ["C", "D"], ["D", "E"],
  ["J", "K"], ["K", "L"], ["L", "M"], ["M", "N"],
  ["A", "F"], ["F", "H"], ["H", "J"],
  ["E", "G"], ["G", "I"], ["I", "N"],
  ["C", "L"],
  ["F", "B"], ["H", "K"], ["D", "G"], ["I", "M"]
];

const adjacency = {
  A: ["B", "F"],
  B: ["A", "C", "F"],
  C: ["B", "D", "L"],
  D: ["C", "E", "G"],
  E: ["D", "G"],
  F: ["A", "B", "H"],
  G: ["D", "E", "I"],
  H: ["F", "J", "K"],
  I: ["G", "N", "M"],
  J: ["H", "K"],
  K: ["J", "L", "H"],
  L: ["K", "M", "C"],
  M: ["L", "N", "I"],
  N: ["M", "I"]
};

const startPositions = {
  hunter: ["E", "G", "I", "N"],
  prey: ["A", "J"]
};

const pieceIds = {
  hunter: ["H0", "H1", "H2", "H3"],
  prey: ["P0", "P1"]
};

const distanceMap = buildDistanceMap();
const pieceElements = new Map();
let audioContext = null;

let game = {
  currentRound: 1,
  roundScores: { 1: null, 2: null },
  turnRole: "hunter",
  hunterMoves: 0,
  pieces: {
    hunter: [],
    prey: []
  },
  selectedPieceId: null,
  roundOver: false,
  botThinking: false,
  botTimer: null,
  settings: {
    mode: "human",
    level: "medium"
  },
  boardFlipped: false,
  botStateVisits: new Map()
};

function createSvg(tag, attrs) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, String(value)));
  return el;
}

function addBoardDefs(defs) {
  const hunterStone = createSvg("radialGradient", {
    id: "hunterStone",
    cx: "32%",
    cy: "30%",
    r: "78%"
  });
  hunterStone.append(
    createSvg("stop", { offset: "0%", "stop-color": "#8a7d70" }),
    createSvg("stop", { offset: "20%", "stop-color": "#5f5449" }),
    createSvg("stop", { offset: "48%", "stop-color": "#2d2722" }),
    createSvg("stop", { offset: "100%", "stop-color": "#11100f" })
  );

  const preyStone = createSvg("radialGradient", {
    id: "preyStone",
    cx: "30%",
    cy: "28%",
    r: "78%"
  });
  preyStone.append(
    createSvg("stop", { offset: "0%", "stop-color": "#ffffff" }),
    createSvg("stop", { offset: "16%", "stop-color": "#fdf7ee" }),
    createSvg("stop", { offset: "55%", "stop-color": "#dfd3c4" }),
    createSvg("stop", { offset: "100%", "stop-color": "#a99a89" })
  );

  const surfaceGrad = createSvg("radialGradient", {
    id: "surfaceGrad",
    cx: "30%",
    cy: "20%",
    r: "88%"
  });
  surfaceGrad.append(
    createSvg("stop", { offset: "0%", "stop-color": "#efdebe" }),
    createSvg("stop", { offset: "55%", "stop-color": "#dcc29d" }),
    createSvg("stop", { offset: "100%", "stop-color": "#c39f75" })
  );

  const frameGrad = createSvg("linearGradient", {
    id: "frameGrad",
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%"
  });
  frameGrad.append(
    createSvg("stop", { offset: "0%", "stop-color": "#9b764f" }),
    createSvg("stop", { offset: "50%", "stop-color": "#6e4d31" }),
    createSvg("stop", { offset: "100%", "stop-color": "#4f341f" })
  );

  const stoneNoise = createSvg("filter", { id: "stoneNoise" });
  stoneNoise.append(
    createSvg("feTurbulence", {
      type: "fractalNoise",
      baseFrequency: "0.9",
      numOctaves: "1",
      seed: "7",
      result: "noise"
    }),
    createSvg("feColorMatrix", {
      in: "noise",
      type: "saturate",
      values: "0"
    }),
    createSvg("feComponentTransfer", {}),
    createSvg("feBlend", { mode: "multiply", in2: "SourceGraphic" })
  );

  defs.append(hunterStone, preyStone, surfaceGrad, frameGrad, stoneNoise);
}

function drawStaticBoard() {
  svg.innerHTML = "";
  pieceElements.clear();

  const defs = createSvg("defs", {});
  addBoardDefs(defs);

  const outerFrame = createSvg("rect", {
    x: 10,
    y: 10,
    width: 700,
    height: 980,
    rx: 34,
    fill: "url(#frameGrad)",
    stroke: "#3e2614",
    "stroke-width": 3
  });

  const innerRim = createSvg("rect", {
    x: 24,
    y: 24,
    width: 672,
    height: 952,
    rx: 30,
    fill: "#c7b193",
    stroke: "#f1e3ce",
    "stroke-width": 2
  });

  const surface = createSvg("rect", {
    x: 42,
    y: 42,
    width: 636,
    height: 916,
    rx: 22,
    fill: "url(#surfaceGrad)",
    stroke: "#8d6843",
    "stroke-width": 2,
    filter: "url(#stoneNoise)"
  });

  const edgeLayer = createSvg("g", { id: "edges" });
  const nodeLayer = createSvg("g", { id: "nodes" });
  const targetLayer = createSvg("g", { id: "targets" });
  const pieceLayer = createSvg("g", { id: "pieces" });

  edges.forEach(([from, to]) => {
    edgeLayer.appendChild(
      createSvg("line", {
        x1: nodes[from].x,
        y1: nodes[from].y,
        x2: nodes[to].x,
        y2: nodes[to].y,
        class: "edge"
      })
    );
  });

  Object.values(nodes).forEach((point) => {
    nodeLayer.appendChild(
      createSvg("circle", {
        cx: point.x,
        cy: point.y,
        r: 12,
        class: "node"
      })
    );
  });

  svg.append(defs, outerFrame, innerRim, surface, edgeLayer, nodeLayer, targetLayer, pieceLayer);
}

function buildDistanceMap() {
  const map = {};
  Object.keys(adjacency).forEach((source) => {
    map[source] = bfsDistances(source);
  });
  return map;
}

function bfsDistances(start) {
  const dist = { [start]: 0 };
  const queue = [start];

  while (queue.length > 0) {
    const current = queue.shift();
    adjacency[current].forEach((next) => {
      if (dist[next] !== undefined) return;
      dist[next] = dist[current] + 1;
      queue.push(next);
    });
  }

  return dist;
}

function getPieceById(pieceId) {
  const pool = [...game.pieces.hunter, ...game.pieces.prey];
  return pool.find((piece) => piece.id === pieceId) || null;
}

function positionsForRole(role, state = game) {
  return state.pieces[role].map((piece) => piece.node);
}

function occupiedSet(state = game) {
  return new Set([...positionsForRole("hunter", state), ...positionsForRole("prey", state)]);
}

function legalMovesFrom(nodeId, state = game) {
  const occupied = occupiedSet(state);
  return (adjacency[nodeId] || []).filter((node) => !occupied.has(node));
}

function allLegalMovesForRole(role, state = game) {
  return state.pieces[role].flatMap((piece) =>
    legalMovesFrom(piece.node, state).map((targetNode) => ({
      pieceId: piece.id,
      targetNode
    }))
  );
}

function setMessage(text) {
  messageLabel.textContent = text;
}

function clearBotTimer() {
  if (game.botTimer) {
    window.clearTimeout(game.botTimer);
    game.botTimer = null;
  }
  game.botThinking = false;
}

function ensureAudioContext() {
  if (audioContext) return audioContext;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  audioContext = new Ctx();
  return audioContext;
}

function playSlideSound() {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }

  const duration = 0.22;
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.floor(sampleRate * duration);
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i += 1) {
    data[i] = (Math.random() * 2 - 1) * 0.8;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.2;

  const gain = ctx.createGain();
  const now = ctx.currentTime;

  filter.frequency.setValueAtTime(1400, now);
  filter.frequency.exponentialRampToValueAtTime(260, now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.14, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start(now);
  source.stop(now + duration + 0.02);
}

function animateBoardRotation(nextFlipped) {
  const fromDeg = game.boardFlipped ? 180 : 0;
  const toDeg = nextFlipped ? 180 : 0;

  svg.animate(
    [
      { transform: `rotate(${fromDeg}deg) scale(1)` },
      { transform: `rotate(${(fromDeg + toDeg) / 2}deg) scale(0.985)` },
      { transform: `rotate(${toDeg}deg) scale(1)` }
    ],
    {
      duration: 560,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      fill: "forwards"
    }
  );

  svg.style.transform = `rotate(${toDeg}deg)`;
}

function animatePieceMove(pieceElement, fromNode, toNode) {
  const from = nodes[fromNode];
  const to = nodes[toNode];
  if (!from || !to || !pieceElement) return;

  const dx = from.x - to.x;
  const dy = from.y - to.y;

  pieceElement.classList.add("moving");
  pieceElement.animate(
    [
      { transform: `translate(${dx}px, ${dy}px)` },
      { transform: "translate(0px, 0px)" }
    ],
    {
      duration: 300,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      fill: "none"
    }
  );

  window.setTimeout(() => {
    pieceElement.classList.remove("moving");
  }, 320);
}

function renderPieces() {
  const layer = document.getElementById("pieces");

  const allPieces = [...game.pieces.hunter, ...game.pieces.prey];
  const activeIds = new Set(allPieces.map((piece) => piece.id));

  pieceElements.forEach((element, pieceId) => {
    if (!activeIds.has(pieceId)) {
      element.remove();
      pieceElements.delete(pieceId);
    }
  });

  allPieces.forEach((piece) => {
    const point = nodes[piece.node];
    let circle = pieceElements.get(piece.id);

    if (!circle) {
      circle = createSvg("circle", {
        cx: point.x,
        cy: point.y,
        r: 29,
        class: `piece ${piece.role}`,
        "data-piece-id": piece.id
      });
      circle.addEventListener("click", () => onPieceClick(piece.id));
      pieceElements.set(piece.id, circle);
    }

    if (circle.parentNode !== layer) {
      layer.appendChild(circle);
    }

    circle.setAttribute("cx", String(point.x));
    circle.setAttribute("cy", String(point.y));
    circle.setAttribute(
      "class",
      `piece ${piece.role}${game.selectedPieceId === piece.id ? " selected" : ""}`
    );
  });
}

function renderTargets() {
  const layer = document.getElementById("targets");
  layer.innerHTML = "";

  if (!game.selectedPieceId || game.roundOver || game.botThinking) return;

  const selectedPiece = getPieceById(game.selectedPieceId);
  if (!selectedPiece) return;

  legalMovesFrom(selectedPiece.node).forEach((nodeId) => {
    const point = nodes[nodeId];
    const target = createSvg("circle", {
      cx: point.x,
      cy: point.y,
      r: 36,
      class: "target",
      "data-target": nodeId
    });
    target.addEventListener("click", () => onMoveTo(nodeId));
    layer.appendChild(target);
  });
}

function displayNameForPlayer(playerId) {
  if (playerId === "p2" && game.settings.mode === "bot") {
    return "Bot";
  }
  return players[playerId];
}

function playerForRole(role) {
  const roleKey = roundRoles[game.currentRound][role];
  return displayNameForPlayer(roleKey);
}

function ownerForRole(role) {
  return roundRoles[game.currentRound][role];
}

function isBotTurn() {
  if (game.settings.mode !== "bot") return false;
  return ownerForRole(game.turnRole) === "p2";
}

function updateSubtitle() {
  if (game.settings.mode === "bot") {
    const levelLabel = game.settings.level === "easy"
      ? "makkelijk"
      : game.settings.level === "hard"
        ? "moeilijk"
        : "normaal";
    subtitleLabel.textContent = `Jager vs Prooi - tegen bot (${levelLabel})`;
    botLevelWrap.hidden = false;
  } else {
    subtitleLabel.textContent = "Jager vs Prooi - lokaal 2 spelers";
    botLevelWrap.hidden = true;
  }
}

function updateStatus() {
  const roleName = game.turnRole === "hunter" ? "Jager" : "Prooi";
  turnLabel.textContent = `${playerForRole(game.turnRole)} (${roleName})`;
  hunterMovesLabel.textContent = String(game.hunterMoves);
  roundLabel.textContent = String(game.currentRound);
  scoreRound1Label.textContent = game.roundScores[1] ?? "-";
  scoreRound2Label.textContent = game.roundScores[2] ?? "-";
}

function updateWinnerLabel() {
  winnerLabel.classList.remove("win");

  const r1 = game.roundScores[1];
  const r2 = game.roundScores[2];

  if (r1 === null && r2 === null) {
    winnerLabel.textContent = "Nog geen winnaar";
    return;
  }

  if (r1 !== null && r2 === null) {
    winnerLabel.textContent = "Ronde 2 nog niet afgerond";
    return;
  }

  if (r1 === null && r2 !== null) {
    winnerLabel.textContent = "Ronde 1 nog niet afgerond";
    return;
  }

  winnerLabel.classList.add("win");
  if (r1 < r2) {
    winnerLabel.textContent = `${displayNameForPlayer("p1")} wint (${r1} vs ${r2} jager-zetten)`;
  } else if (r2 < r1) {
    winnerLabel.textContent = `${displayNameForPlayer("p2")} wint (${r2} vs ${r1} jager-zetten)`;
  } else {
    winnerLabel.textContent = `Gelijkspel (${r1} - ${r2}). Speel opnieuw.`;
  }
}

function checkPreyTrapped(state = game) {
  return state.pieces.prey.every((piece) => legalMovesFrom(piece.node, state).length === 0);
}

function switchTurn(state = game) {
  state.turnRole = state.turnRole === "hunter" ? "prey" : "hunter";
}

function onPieceClick(pieceId) {
  if (game.roundOver) {
    setMessage("Deze ronde is klaar. Start opnieuw of draai de rollen om.");
    return;
  }

  if (isBotTurn() || game.botThinking) {
    setMessage("Bot is aan zet. Even wachten.");
    return;
  }

  const piece = getPieceById(pieceId);
  if (!piece) return;

  if (piece.role !== game.turnRole) {
    const roleLabel = game.turnRole === "hunter" ? "jager" : "prooi";
    setMessage(`Nu is de ${roleLabel} aan de beurt.`);
    return;
  }

  if (game.selectedPieceId === pieceId) {
    game.selectedPieceId = null;
  } else {
    game.selectedPieceId = pieceId;
    if (legalMovesFrom(piece.node).length === 0) {
      setMessage("Deze pion kan niet bewegen. Kies een andere pion.");
    } else {
      setMessage("Kies nu een groene plek om te zetten.");
    }
  }

  renderPieces();
  renderTargets();
}

function onMoveTo(targetNodeId) {
  if (isBotTurn() || game.botThinking) {
    setMessage("Bot is aan zet. Even wachten.");
    return;
  }

  if (!game.selectedPieceId || game.roundOver) return;

  applyMove(game.selectedPieceId, targetNodeId);
}

function cloneState(state) {
  return {
    turnRole: state.turnRole,
    hunterMoves: state.hunterMoves,
    pieces: {
      hunter: state.pieces.hunter.map((piece) => ({ ...piece })),
      prey: state.pieces.prey.map((piece) => ({ ...piece }))
    }
  };
}

function stateSignature(state) {
  const hunters = positionsForRole("hunter", state).slice().sort().join("");
  const prey = positionsForRole("prey", state).slice().sort().join("");
  return `${hunters}|${prey}|${state.turnRole}`;
}

function rememberBotState(state = game) {
  if (game.settings.mode !== "bot") return;
  const key = stateSignature(state);
  const seen = game.botStateVisits.get(key) || 0;
  game.botStateVisits.set(key, seen + 1);
}

function visitPenaltyForState(state) {
  if (game.settings.mode !== "bot") return 0;
  const key = stateSignature(state);
  return (game.botStateVisits.get(key) || 0) * 90;
}

function applyMoveOnState(state, move) {
  const next = cloneState(state);
  const role = state.turnRole;
  const piece = next.pieces[role].find((entry) => entry.id === move.pieceId);
  if (!piece) return next;

  piece.node = move.targetNode;
  if (role === "hunter") {
    next.hunterMoves += 1;
  }

  if (!checkPreyTrapped(next)) {
    switchTurn(next);
  }

  return next;
}

function trappedPreyCount(state) {
  return state.pieces.prey.filter((piece) => legalMovesFrom(piece.node, state).length === 0).length;
}

function freePreyPieces(state) {
  return state.pieces.prey.filter((piece) => legalMovesFrom(piece.node, state).length > 0);
}

function preyMobility(state) {
  return state.pieces.prey.reduce((sum, piece) => sum + legalMovesFrom(piece.node, state).length, 0);
}

function averagePreyDistanceToHunters(state) {
  const hunters = state.pieces.hunter.map((piece) => piece.node);
  const prey = state.pieces.prey.map((piece) => piece.node);
  if (hunters.length === 0 || prey.length === 0) return 0;

  let total = 0;
  prey.forEach((preyNode) => {
    let best = Infinity;
    hunters.forEach((hunterNode) => {
      const d = distanceMap[preyNode][hunterNode] ?? 0;
      if (d < best) best = d;
    });
    total += best;
  });

  return total / prey.length;
}

function evaluateStateForBot(state) {
  const botRoleThisRound = ownerForRole("hunter") === "p2" ? "hunter" : "prey";

  if (checkPreyTrapped(state)) {
    if (botRoleThisRound === "hunter") {
      return 10000 - state.hunterMoves;
    }
    return -10000 + state.hunterMoves;
  }

  const trapped = trappedPreyCount(state);
  const mobility = preyMobility(state);
  const distance = averagePreyDistanceToHunters(state);
  const freePrey = freePreyPieces(state);
  const freeMobility = freePrey.reduce((sum, piece) => sum + legalMovesFrom(piece.node, state).length, 0);
  const hunters = state.pieces.hunter.map((piece) => piece.node);

  let pressureOnFreePrey = 0;
  freePrey.forEach((piece) => {
    let nearest = Infinity;
    hunters.forEach((hunterNode) => {
      const d = distanceMap[piece.node][hunterNode] ?? 0;
      if (d < nearest) nearest = d;
    });
    pressureOnFreePrey += nearest;
  });

  if (botRoleThisRound === "hunter") {
    // Push the hunter to keep hunting the still-free prey and avoid freezing into loops.
    return (
      trapped * 150
      - mobility * 24
      - freeMobility * 30
      - pressureOnFreePrey * 14
      - distance * 2.5
      - state.hunterMoves * 0.55
    );
  }

  return mobility * 26 + freeMobility * 20 + distance * 4 - trapped * 160;
}

function minimax(state, depth, alpha, beta) {
  if (depth === 0 || checkPreyTrapped(state)) {
    return evaluateStateForBot(state);
  }

  const role = state.turnRole;
  const moves = allLegalMovesForRole(role, state);

  if (moves.length === 0) {
    const skipped = cloneState(state);
    switchTurn(skipped);
    return minimax(skipped, depth - 1, alpha, beta);
  }

  const isMaximizing = ownerForRole(role) === "p2";

  if (isMaximizing) {
    let best = -Infinity;
    for (const move of moves) {
      const score = minimax(applyMoveOnState(state, move), depth - 1, alpha, beta);
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of moves) {
    const score = minimax(applyMoveOnState(state, move), depth - 1, alpha, beta);
    best = Math.min(best, score);
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function chooseBotMove() {
  const role = game.turnRole;
  const moves = allLegalMovesForRole(role);
  if (moves.length === 0) return null;

  const evaluated = moves.map((move) => {
    const nextState = applyMoveOnState(game, move);
    const penalty = visitPenaltyForState(nextState);
    return { move, nextState, penalty };
  });

  if (game.settings.level === "easy") {
    let bestScore = -Infinity;
    let bestMoves = [];
    evaluated.forEach(({ move, nextState, penalty }) => {
      const noise = Math.random() * 120 - 60;
      const score = evaluateStateForBot(nextState) - penalty + noise;
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [move];
      } else if (Math.abs(score - bestScore) < 0.001) {
        bestMoves.push(move);
      }
    });
    return pickRandom(bestMoves);
  }

  if (game.settings.level === "medium") {
    let bestScore = -Infinity;
    let bestMoves = [];

    evaluated.forEach(({ move, nextState, penalty }) => {
      const score = evaluateStateForBot(nextState) - penalty;
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [move];
      } else if (Math.abs(score - bestScore) < 0.001) {
        bestMoves.push(move);
      }
    });

    return pickRandom(bestMoves);
  }

  let bestScore = -Infinity;
  let bestMoves = [];

  evaluated.forEach(({ move, nextState, penalty }) => {
    const score = minimax(nextState, 4, -Infinity, Infinity) - penalty;
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (Math.abs(score - bestScore) < 0.001) {
      bestMoves.push(move);
    }
  });

  return pickRandom(bestMoves);
}

function scheduleBotTurn() {
  if (!isBotTurn() || game.roundOver) return;

  game.botThinking = true;
  game.selectedPieceId = null;
  renderPieces();
  renderTargets();

  setMessage("Bot denkt na over de beste zet...");

  game.botTimer = window.setTimeout(() => {
    game.botThinking = false;
    game.botTimer = null;

    const move = chooseBotMove();
    if (!move) {
      switchTurn();
      updateStatus();
      setMessage("Bot kon niet zetten. Jouw beurt.");
      return;
    }

    game.selectedPieceId = move.pieceId;
    renderPieces();
    renderTargets();

    game.botTimer = window.setTimeout(() => {
      game.botTimer = null;
      applyMove(move.pieceId, move.targetNode);
    }, 260);
  }, 420);
}

function applyMove(pieceId, targetNodeId) {
  const piece = getPieceById(pieceId);
  if (!piece) return;

  const allowed = legalMovesFrom(piece.node);
  if (!allowed.includes(targetNodeId)) {
    setMessage("Ongeldige zet.");
    return;
  }

  const fromNode = piece.node;
  piece.node = targetNodeId;

  const movedElement = pieceElements.get(piece.id);
  if (movedElement) {
    const targetPoint = nodes[targetNodeId];
    movedElement.setAttribute("cx", String(targetPoint.x));
    movedElement.setAttribute("cy", String(targetPoint.y));
    animatePieceMove(movedElement, fromNode, targetNodeId);
  }
  playSlideSound();

  if (piece.role === "hunter") {
    game.hunterMoves += 1;
  }

  game.selectedPieceId = null;

  if (checkPreyTrapped()) {
    game.roundOver = true;
    clearBotTimer();
    game.roundScores[game.currentRound] = game.hunterMoves;
    setMessage(`Ronde ${game.currentRound} klaar: prooi ingesloten in ${game.hunterMoves} jager-zetten.`);
  } else {
    switchTurn();
    setMessage("Zet gedaan. Kies een pion van de speler die nu aan de beurt is.");
  }

  renderPieces();
  renderTargets();
  updateStatus();
  updateWinnerLabel();
  rememberBotState(game);

  scheduleBotTurn();
}

function onRotateBoardClick() {
  const next = !game.boardFlipped;
  animateBoardRotation(next);
  game.boardFlipped = next;
}

function buildRoundPieces() {
  game.pieces.hunter = pieceIds.hunter.map((id, index) => ({
    id,
    role: "hunter",
    node: startPositions.hunter[index]
  }));

  game.pieces.prey = pieceIds.prey.map((id, index) => ({
    id,
    role: "prey",
    node: startPositions.prey[index]
  }));
}

function initRound() {
  clearBotTimer();

  game.turnRole = "hunter";
  game.hunterMoves = 0;
  game.selectedPieceId = null;
  game.roundOver = false;
  game.botStateVisits = new Map();

  buildRoundPieces();

  setMessage("Kies een pion van de jager om te starten.");
  drawStaticBoard();
  renderPieces();
  renderTargets();
  updateSubtitle();
  updateStatus();
  updateWinnerLabel();
  rememberBotState(game);

  scheduleBotTurn();
}

function resetCurrentRound() {
  game.roundScores[game.currentRound] = null;
  if (game.currentRound === 1) {
    game.roundScores[2] = null;
  }
  initRound();
}

function swapRolesRound() {
  game.currentRound = game.currentRound === 1 ? 2 : 1;
  initRound();
}

function newMatch() {
  game.currentRound = 1;
  game.roundScores = { 1: null, 2: null };
  initRound();
}

function onModeChange() {
  game.settings.mode = gameModeSelect.value;
  updateSubtitle();
  newMatch();
}

function onLevelChange() {
  game.settings.level = botLevelSelect.value;
  updateSubtitle();
}

resetRoundBtn.addEventListener("click", resetCurrentRound);
swapRolesBtn.addEventListener("click", swapRolesRound);
newMatchBtn.addEventListener("click", newMatch);
gameModeSelect.addEventListener("change", onModeChange);
botLevelSelect.addEventListener("change", onLevelChange);
rotateBoardBtn.addEventListener("click", onRotateBoardClick);
window.addEventListener("pointerdown", ensureAudioContext, { once: true });

updateSubtitle();
initRound();
