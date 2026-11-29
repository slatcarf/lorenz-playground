const FOCAL_LENGTH = 1000;
const CAMERA_DISTANCE = 400;
const MAX_ZOOM = 30;
const MIN_ZOOM = 0.4;
const MAX_RENDERED_POINTS = 20000;
const TRAJECTORY_AGE_BUCKETS = 8;
const MAX_SEED_COORDINATE = 512;

export function createCanvasView(canvas) {
  const context = canvas.getContext("2d");
  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let yaw = 0;
  let pitch = 0;
  let isDragging = false;
  let isPanning = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  function notifyViewChanged() {
    canvas.dispatchEvent(new Event("viewchange"));
  }

  window.addEventListener("resize", () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    notifyViewChanged();
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) {
      return;
    }

    isDragging = true;
    isPanning = event.ctrlKey;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    canvas.classList.toggle("is-dragging", !isPanning);
    canvas.classList.toggle("is-panning", isPanning);
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!isDragging) {
      return;
    }

    const deltaX = event.clientX - lastPointerX;
    const deltaY = event.clientY - lastPointerY;
    if (isPanning) {
      panX += deltaX;
      panY += deltaY;
    } else {
      yaw += deltaX * 0.008;
      pitch = Math.max(
        -Math.PI / 2 + 0.05,
        Math.min(Math.PI / 2 - 0.05, pitch + deltaY * 0.008),
      );
    }
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    notifyViewChanged();
  });

  function stopDragging(event) {
    isDragging = false;
    isPanning = false;
    canvas.classList.remove("is-dragging");
    canvas.classList.remove("is-panning");
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  }

  canvas.addEventListener("pointerup", stopDragging);
  canvas.addEventListener("pointercancel", stopDragging);
  canvas.addEventListener("lostpointercapture", () => {
    isDragging = false;
    isPanning = false;
    canvas.classList.remove("is-dragging");
    canvas.classList.remove("is-panning");
  });

  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const zoomingIn = event.deltaY < 0;
      let anchorX = 0;
      let anchorY = 0;
      if (zoomingIn) {
        const bounds = canvas.getBoundingClientRect();
        anchorX = event.clientX - bounds.left - width / 2;
        anchorY = event.clientY - bounds.top - height / 2;
      }
      const anchoredX = (anchorX - panX) / zoom;
      const anchoredY = (anchorY - panY) / zoom;
      const nextZoom = Math.max(
        MIN_ZOOM,
        Math.min(MAX_ZOOM, zoom * Math.exp(-event.deltaY * 0.001)),
      );

      if (zoomingIn) {
        panX = anchorX - anchoredX * nextZoom;
        panY = anchorY - anchoredY * nextZoom;
      } else {
        const zoomRatio = nextZoom / zoom;
        panX *= zoomRatio;
        panY *= zoomRatio;
        if (nextZoom <= 1) {
          panX = 0;
          panY = 0;
        }
      }
      zoom = nextZoom;
      notifyViewChanged();
    },
    { passive: false },
  );

  function getCameraState() {
    return { zoom, panX, panY, yaw, pitch };
  }

  function setCameraState(state) {
    zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, state.zoom ?? 1));
    panX = state.panX ?? 0;
    panY = state.panY ?? 0;
    yaw = state.yaw ?? 0;
    pitch = Math.max(
      -Math.PI / 2 + 0.05,
      Math.min(Math.PI / 2 - 0.05, state.pitch ?? 0),
    );
  }

  function getSeedPoint(clientX, clientY, rho) {
    const bounds = canvas.getBoundingClientRect();
    const screenX = clientX - bounds.left - width / 2 - panX;
    const screenY = clientY - bounds.top - height / 2 - panY;
    const cosineYaw = Math.cos(yaw);
    const sineYaw = Math.sin(yaw);
    const cosinePitch = Math.cos(pitch);
    const sinePitch = Math.sin(pitch);
    const scale = (FOCAL_LENGTH * zoom) / CAMERA_DISTANCE;
    const rotatedX = screenX / scale;
    const rotatedY = screenY / scale;
    const yawRotatedZ = -rotatedY * sinePitch;
    const clampCoordinate = (value) =>
      Math.max(-MAX_SEED_COORDINATE, Math.min(MAX_SEED_COORDINATE, value));

    return {
      x: clampCoordinate(rotatedX * cosineYaw + yawRotatedZ * sineYaw),
      y: clampCoordinate(rotatedY * cosinePitch),
      z: clampCoordinate(
        -rotatedX * sineYaw + yawRotatedZ * cosineYaw + (rho - 1),
      ),
    };
  }

  function render(attractors, rho, { paused, autoRotate }) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    context.setTransform(1, 0, 0, 1, width / 2, height / 2);
    context.globalCompositeOperation = "source-over";

    const cosineYaw = Math.cos(yaw);
    const sineYaw = Math.sin(yaw);
    const cosinePitch = Math.cos(pitch);
    const sinePitch = Math.sin(pitch);
    const zoomedFocalLength = FOCAL_LENGTH * zoom;
    const maxRenderedPointsPerAttractor = Math.max(
      1,
      Math.floor(MAX_RENDERED_POINTS / attractors.length),
    );

    for (const attractor of attractors) {
      const pointRenderStride = Math.max(
        1,
        Math.ceil(attractor.points.length / maxRenderedPointsPerAttractor),
      );
      const ageBucketCount = Math.min(
        TRAJECTORY_AGE_BUCKETS,
        attractor.points.length,
      );

      for (let ageBucket = 0; ageBucket < ageBucketCount; ageBucket++) {
        const startIndex = Math.floor(
          (attractor.points.length * ageBucket) / ageBucketCount,
        );
        const endIndex = Math.floor(
          (attractor.points.length * (ageBucket + 1)) / ageBucketCount,
        );
        const firstSampleIndex =
          Math.ceil(startIndex / pointRenderStride) * pointRenderStride;

        context.beginPath();
        context.fillStyle = attractor.color;
        const age = (ageBucket + 1) / ageBucketCount;
        context.globalAlpha = 0.015 + 0.705 * age ** 2.2;

        for (
          let pointIndex = firstSampleIndex;
          pointIndex < endIndex;
          pointIndex += pointRenderStride
        ) {
          const point = attractor.getPoint(pointIndex);
          const centeredZ = point.z - (rho - 1);
          const rotatedX = point.x * cosineYaw - centeredZ * sineYaw;
          const yawRotatedZ = point.x * sineYaw + centeredZ * cosineYaw;
          const rotatedY = point.y * cosinePitch - yawRotatedZ * sinePitch;
          const rotatedZ = point.y * sinePitch + yawRotatedZ * cosinePitch;
          const scale = zoomedFocalLength / (rotatedZ + CAMERA_DISTANCE);
          const pointX = rotatedX * scale + panX;
          const pointY = rotatedY * scale + panY;

          context.moveTo(pointX + 0.85, pointY);
          context.arc(pointX, pointY, 0.85, 0, Math.PI * 2);
        }

        context.fill();
      }

      context.globalAlpha = 1;

      if (attractor.points.length > 0) {
        const latestPoint = attractor.getPoint(attractor.points.length - 1);
        const centeredZ = latestPoint.z - (rho - 1);
        const rotatedX = latestPoint.x * cosineYaw - centeredZ * sineYaw;
        const yawRotatedZ = latestPoint.x * sineYaw + centeredZ * cosineYaw;
        const rotatedY = latestPoint.y * cosinePitch - yawRotatedZ * sinePitch;
        const rotatedZ = latestPoint.y * sinePitch + yawRotatedZ * cosinePitch;
        const scale = zoomedFocalLength / (rotatedZ + CAMERA_DISTANCE);
        const latestX = rotatedX * scale + panX;
        const latestY = rotatedY * scale + panY;

        context.save();
        context.shadowColor = attractor.color;
        context.shadowBlur = 16;
        context.fillStyle = attractor.color;
        context.beginPath();
        context.arc(latestX, latestY, 2, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
    }

    context.globalCompositeOperation = "source-over";
    if (!paused && autoRotate && !isDragging) {
      yaw += Math.PI / 300;
    }
  }

  return {
    getCameraState,
    getSeedPoint,
    render,
    setCameraState,
  };
}
