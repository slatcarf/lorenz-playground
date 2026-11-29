import { randomIntFromRange } from "./helper";
import { createControls, MAX_ATTRACTORS } from "./controls.js";
import { createCanvasView } from "./canvas-view.js";
import { LorenzAttractor, POINT_BUFFER_CAPACITY } from "./lorenz-attractor.js";

const canvas = document.getElementById("canvas");
const view = createCanvasView(canvas);
const colors = [
  "#ff6b6b",
  "#4dabf7",
  "#c7f464",
  "#9775fa",
  "#ffa94d",
  "#54ddc2",
  "#e64980",
  "#748ffc",
  "#ffd166",
  "#da77f2",
  "#20c997",
  "#ff8787",
  "#339af0",
  "#a9e34b",
  "#be4bdb",
  "#15aabf",
  "#f783ac",
  "#94d82d",
  "#845ef7",
  "#ff9f1c",
  "#66d9e8",
  "#f06595",
  "#63e6be",
  "#fcc419",
  "#5c7cfa",
  "#8ce99a",
  "#ff5e5b",
  "#b197fc",
  "#38d9c8",
  "#e599f7",
  "#91a7ff",
  "#ff8e72",
];

const POINTS_PER_FRAME = 1;

let attractors = [];
let lorenzParameters = { sigma: 10, rho: 28, beta: 8 / 3 };
let isPaused = false;
let animationFrameId = null;
let precomputeThisRun = false;
let controls;

function scheduleAnimation() {
  if (animationFrameId === null) {
    animationFrameId = requestAnimationFrame(animate);
  }
}

function restartSimulation(settings) {
  lorenzParameters = {
    sigma: settings.sigma,
    rho: settings.rho,
    beta: settings.beta,
  };
  precomputeThisRun = settings.precompute;
  attractors = [];

  for (let i = 0; i < settings.attractorCount; i++) {
    const attractor = new LorenzAttractor(
      settings.startX + randomIntFromRange(-settings.spread, settings.spread),
      settings.startY + randomIntFromRange(-settings.spread, settings.spread),
      settings.startZ + randomIntFromRange(-settings.spread, settings.spread),
      colors[i % colors.length],
      lorenzParameters,
    );
    if (precomputeThisRun) {
      attractor.precomputePoints(POINT_BUFFER_CAPACITY);
    }
    attractors.push(attractor);
  }

  if (isPaused) {
    scheduleAnimation();
  }
}

function addAttractorFromClick(clientX, clientY) {
  if (attractors.length >= MAX_ATTRACTORS) {
    return;
  }

  const seedPoint = view.getSeedPoint(clientX, clientY, lorenzParameters.rho);
  const attractor = new LorenzAttractor(
    seedPoint.x,
    seedPoint.y,
    seedPoint.z,
    colors[attractors.length % colors.length],
    lorenzParameters,
  );
  if (precomputeThisRun) {
    attractor.precomputePoints(POINT_BUFFER_CAPACITY);
  }
  attractors.push(attractor);
  controls.setAttractorCount(attractors.length);
  if (isPaused) {
    scheduleAnimation();
  }
}

function togglePause() {
  isPaused = !isPaused;
  scheduleAnimation();
  return isPaused;
}

controls = createControls({
  view,
  onRestart: restartSimulation,
  onTogglePause: togglePause,
  getPaused: () => isPaused,
});

controls.restart();
canvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
  addAttractorFromClick(event.clientX, event.clientY);
});
canvas.addEventListener("viewchange", () => {
  if (isPaused) {
    scheduleAnimation();
  }
});

function animate() {
  animationFrameId = null;
  if (!isPaused && !precomputeThisRun) {
    const pointsToAdd = POINTS_PER_FRAME * controls.getSpeed();
    for (const attractor of attractors) {
      attractor.pointAccumulator += pointsToAdd;
      const wholePointsToAdd = Math.floor(attractor.pointAccumulator);
      attractor.pointAccumulator -= wholePointsToAdd;
      for (let i = 0; i < wholePointsToAdd; i++) {
        attractor.addPoint();
      }
    }
  }

  view.render(attractors, lorenzParameters.rho, {
    paused: isPaused,
    autoRotate: controls.isAutoRotateEnabled(),
  });
  if (!isPaused) {
    scheduleAnimation();
  }
}

scheduleAnimation();
