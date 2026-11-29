export function randomRgbColor() {
  return `rgba(${Math.floor(Math.random() * 255)},${Math.floor(
    Math.random() * 255,
  )},${Math.floor(255)},${Math.random()})`;
}

export function randomItemFromArray(array) {
  return array[Math.floor(Math.random() * array.length)];
}

export function randomIntFromRange(min, max) {
  return Math.floor(Math.random() * (max - min + 1) + min);
}

export function project3DTo2D(
  x,
  y,
  z,
  width,
  height,
  focalLength = 200,
  cameraDistance = 5,
) {
  const scale = focalLength / (z + cameraDistance);

  return {
    x: x * scale,
    y: y * scale,
  };
}

export function rotate([x, y, z], angle) {
  // Rotate around the Y axis
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return [x * cos - z * sin, y, x * sin + z * cos];
}
