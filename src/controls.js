const MIN_ATTRACTORS = 1;
export const MAX_ATTRACTORS = 50;
const ATTRACTOR_COUNT_CURVE = 2.45;

export function createControls({ view, onRestart, onTogglePause, getPaused }) {
  const attractorCountInput = document.getElementById(
    "attractor-count-control",
  );
  const attractorCountValue = document.getElementById("attractor-count-value");
  const speedInput = document.getElementById("speed-control");
  const speedValue = document.getElementById("speed-value");
  const startXInput = document.getElementById("start-x");
  const startYInput = document.getElementById("start-y");
  const startZInput = document.getElementById("start-z");
  const spreadInput = document.getElementById("spread-control");
  const spreadValue = document.getElementById("spread-value");
  const sigmaInput = document.getElementById("sigma-control");
  const rhoInput = document.getElementById("rho-control");
  const betaInput = document.getElementById("beta-control");
  const parameterInputs = [sigmaInput, rhoInput, betaInput];
  const precomputeInput = document.getElementById("precompute-control");
  const autoRotateInput = document.getElementById("auto-rotate-control");
  const restartButton = document.getElementById("restart-control");
  const copyLinkButton = document.getElementById("copy-link-control");
  const shareLinkStatus = document.getElementById("share-link-status");
  const helpDialog = document.getElementById("controls-help");
  const helpOpenButton = document.getElementById("controls-help-open");
  const simulationStatus = document.querySelector(".field__status");
  const controlSurface = document.querySelector(".field");
  let appliedControlState = "";
  let wheelRestartTimer;

  function getAttractorCount() {
    const sliderPosition = Number(attractorCountInput.value) / 100;
    return Math.round(
      MIN_ATTRACTORS +
        (MAX_ATTRACTORS - MIN_ATTRACTORS) *
          sliderPosition ** ATTRACTOR_COUNT_CURVE,
    );
  }

  function updateAttractorCountValue() {
    const count = getAttractorCount();
    attractorCountValue.value = String(count);
    attractorCountValue.textContent = String(count);
    attractorCountInput.setAttribute("aria-valuetext", `${count} attractors`);
  }

  function updateSpeedValue() {
    const speed = Number(speedInput.value);
    speedValue.value = `${speed.toFixed(2)}x`;
    speedValue.textContent = speedValue.value;
  }

  function updateSpreadValue() {
    spreadValue.value = spreadInput.value;
    spreadValue.textContent = spreadInput.value;
  }

  function readParameter(input) {
    const parsedValue =
      input.value.trim() === ""
        ? Number(input.defaultValue)
        : Number(input.value);
    const value = Math.max(
      Number(input.min),
      Math.min(Number(input.max), parsedValue),
    );
    input.value = String(value);
    return value;
  }

  function getSettings() {
    return {
      attractorCount: getAttractorCount(),
      speed: Number(speedInput.value),
      startX: Number(startXInput.value),
      startY: Number(startYInput.value),
      startZ: Number(startZInput.value),
      spread: Number(spreadInput.value),
      sigma: readParameter(sigmaInput),
      rho: readParameter(rhoInput),
      beta: readParameter(betaInput),
      precompute: precomputeInput.checked,
      autoRotate: autoRotateInput.checked,
    };
  }

  function getControlState() {
    return [
      attractorCountInput.value,
      speedInput.value,
      startXInput.value,
      startYInput.value,
      startZInput.value,
      spreadInput.value,
      sigmaInput.value,
      rhoInput.value,
      betaInput.value,
      precomputeInput.checked,
    ].join("|");
  }

  function restart() {
    onRestart(getSettings());
    appliedControlState = getControlState();
  }

  function setAttractorCount(count) {
    let closestSliderValue = 0;
    let closestCountDifference = Infinity;

    for (let sliderValue = 0; sliderValue <= 100; sliderValue++) {
      const sliderPosition = sliderValue / 100;
      const mappedCount = Math.round(
        MIN_ATTRACTORS +
          (MAX_ATTRACTORS - MIN_ATTRACTORS) *
            sliderPosition ** ATTRACTOR_COUNT_CURVE,
      );
      const difference = Math.abs(mappedCount - count);
      if (difference < closestCountDifference) {
        closestSliderValue = sliderValue;
        closestCountDifference = difference;
      }
    }

    attractorCountInput.value = String(closestSliderValue);
    updateAttractorCountValue();
    appliedControlState = getControlState();
  }

  function updateStatus(paused = getPaused()) {
    simulationStatus.lastChild.textContent = paused
      ? " PAUSED"
      : " LIVE TRAJECTORY";
    simulationStatus.classList.toggle("is-paused", paused);
  }

  function loadSettingsFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const count = Number(params.get("count"));
    if (params.has("count") && Number.isFinite(count)) {
      const clampedCount = Math.max(
        MIN_ATTRACTORS,
        Math.min(MAX_ATTRACTORS, Math.round(count)),
      );
      const sliderPosition =
        ((clampedCount - MIN_ATTRACTORS) / (MAX_ATTRACTORS - MIN_ATTRACTORS)) **
        (1 / ATTRACTOR_COUNT_CURVE);
      attractorCountInput.value = String(Math.round(sliderPosition * 100));
    }

    const numericControls = [
      ["speed", speedInput],
      ["x", startXInput],
      ["y", startYInput],
      ["z", startZInput],
      ["spread", spreadInput],
      ["sigma", sigmaInput],
      ["rho", rhoInput],
      ["beta", betaInput],
    ];
    for (const [key, input] of numericControls) {
      if (!params.has(key)) {
        continue;
      }
      const value = Number(params.get(key));
      if (Number.isFinite(value)) {
        const minimum = input.min === "" ? -Infinity : Number(input.min);
        const maximum = input.max === "" ? Infinity : Number(input.max);
        input.value = String(Math.max(minimum, Math.min(maximum, value)));
      }
    }

    if (params.has("precompute")) {
      precomputeInput.checked = params.get("precompute") === "1";
    }
    if (params.has("autorotate")) {
      autoRotateInput.checked = params.get("autorotate") === "1";
    }

    const cameraState = view.getCameraState();
    for (const [key, minimum, maximum] of [
      ["zoom", 0.4, 30],
      ["panX", -100000, 100000],
      ["panY", -100000, 100000],
      ["yaw", -Infinity, Infinity],
      ["pitch", -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05],
    ]) {
      if (!params.has(key)) {
        continue;
      }
      const value = Number(params.get(key));
      if (Number.isFinite(value)) {
        cameraState[key] = Math.max(minimum, Math.min(maximum, value));
      }
    }
    view.setCameraState(cameraState);
  }

  async function copyShareLink() {
    const settings = getSettings();
    const url = new URL(window.location.href);
    const querySettings = {
      count: settings.attractorCount,
      speed: speedInput.value,
      x: startXInput.value,
      y: startYInput.value,
      z: startZInput.value,
      spread: spreadInput.value,
      sigma: sigmaInput.value,
      rho: rhoInput.value,
      beta: betaInput.value,
      precompute: precomputeInput.checked ? "1" : "0",
      autorotate: autoRotateInput.checked ? "1" : "0",
      ...Object.fromEntries(
        Object.entries(view.getCameraState()).map(([key, value]) => [
          key,
          value.toFixed(key === "panX" || key === "panY" ? 2 : 4),
        ]),
      ),
    };

    for (const [key, value] of Object.entries(querySettings)) {
      url.searchParams.set(key, value);
    }
    window.history.replaceState(null, "", url);

    try {
      await navigator.clipboard.writeText(url.href);
      shareLinkStatus.textContent = "Link copied";
    } catch {
      shareLinkStatus.textContent = "Link ready in address bar";
    }
  }

  function changeAttractorCountByWheel(direction) {
    const currentCount = getAttractorCount();
    const nextCount = Math.max(
      MIN_ATTRACTORS,
      Math.min(MAX_ATTRACTORS, currentCount + direction),
    );
    if (nextCount === currentCount) {
      return false;
    }

    const sliderPosition =
      ((nextCount - MIN_ATTRACTORS) / (MAX_ATTRACTORS - MIN_ATTRACTORS)) **
      (1 / ATTRACTOR_COUNT_CURVE);
    attractorCountInput.value = String(Math.round(sliderPosition * 100));
    return true;
  }

  function changeControlByWheel(control, direction) {
    if (control.type === "checkbox") {
      const nextValue = direction > 0;
      if (control.checked !== nextValue) {
        control.checked = nextValue;
        control.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return false;
    }

    if (control.type !== "range" && control.type !== "number") {
      return false;
    }

    if (control === attractorCountInput) {
      const changed = changeAttractorCountByWheel(direction);
      if (changed) {
        control.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return changed;
    }

    const step = Number(control.step) || 1;
    const minimum = control.min === "" ? -Infinity : Number(control.min);
    const maximum = control.max === "" ? Infinity : Number(control.max);
    const currentValue = Number(control.value);
    const nextValue = Math.max(
      minimum,
      Math.min(maximum, currentValue + direction * step),
    );
    if (nextValue === currentValue) {
      return false;
    }

    control.value = String(nextValue);
    control.dispatchEvent(new Event("input", { bubbles: true }));
    return parameterInputs.includes(control);
  }

  attractorCountInput.addEventListener("input", updateAttractorCountValue);
  attractorCountInput.addEventListener("change", restart);
  speedInput.addEventListener("input", updateSpeedValue);
  spreadInput.addEventListener("input", updateSpreadValue);
  parameterInputs.forEach((input) => {
    input.addEventListener("change", restart);
  });
  restartButton.addEventListener("click", restart);
  copyLinkButton.addEventListener("click", copyShareLink);
  helpOpenButton.addEventListener("click", () => helpDialog.showModal());
  helpDialog.addEventListener("click", (event) => {
    if (event.target === helpDialog) {
      helpDialog.close();
    }
  });

  controlSurface.addEventListener(
    "wheel",
    (event) => {
      if (event.deltaY === 0) {
        return;
      }

      const label = event.target.closest("label");
      const control =
        event.target.closest("input") ||
        label?.querySelector("input") ||
        (label?.htmlFor ? document.getElementById(label.htmlFor) : null);
      if (!control) {
        return;
      }

      event.preventDefault();
      const direction = event.deltaY < 0 ? 1 : -1;
      const shouldRestart = changeControlByWheel(control, direction);
      if (shouldRestart) {
        window.clearTimeout(wheelRestartTimer);
        wheelRestartTimer = window.setTimeout(restart, 150);
      }
    },
    { passive: false },
  );

  window.addEventListener("keydown", (event) => {
    const isEditingControl =
      event.target instanceof Element &&
      event.target.closest(
        'input, textarea, select, button, [contenteditable="true"]',
      );

    if (event.code === "Space" && !event.repeat && !isEditingControl) {
      event.preventDefault();
      updateStatus(onTogglePause());
      return;
    }
    if (event.ctrlKey && event.key === "Enter" && !event.repeat) {
      event.preventDefault();
      restart();
    }
  });

  loadSettingsFromUrl();
  updateAttractorCountValue();
  updateSpeedValue();
  updateSpreadValue();
  updateStatus(getPaused());

  window.addEventListener("pageshow", () => {
    const previousControlState = appliedControlState;
    updateAttractorCountValue();
    updateSpeedValue();
    updateSpreadValue();
    updateStatus(getPaused());
    if (getControlState() !== previousControlState) {
      restart();
    }
  });

  return {
    getSettings,
    getSpeed: () => Number(speedInput.value),
    isAutoRotateEnabled: () => autoRotateInput.checked,
    restart,
    setAttractorCount,
  };
}
