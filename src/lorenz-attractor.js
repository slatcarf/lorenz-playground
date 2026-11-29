export const POINT_BUFFER_CAPACITY = 10000;

const MAX_COORDINATE_PER_STEP = 64;
const INTEGRATION_STEP = 0.01;

export class LorenzAttractor {
  constructor(x, y, z, color, { sigma, rho, beta }) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.color = color;
    this.sigma = sigma;
    this.rho = rho;
    this.beta = beta;
    this.points = [];
    this.pointAccumulator = 0;
    this.pointStartIndex = 0;
  }

  precomputePoints(numPoints) {
    for (let i = 0; i < numPoints; i++) {
      this.addPoint();
    }
  }

  addPoint() {
    this.update();
    const point = { x: this.x, y: this.y, z: this.z };
    if (this.points.length < POINT_BUFFER_CAPACITY) {
      this.points.push(point);
      return;
    }

    this.points[this.pointStartIndex] = point;
    this.pointStartIndex = (this.pointStartIndex + 1) % POINT_BUFFER_CAPACITY;
  }

  getPoint(index) {
    return this.points[(this.pointStartIndex + index) % this.points.length];
  }

  update() {
    const largestCoordinate = Math.max(
      Math.abs(this.x),
      Math.abs(this.y),
      Math.abs(this.z),
    );
    const substeps = Math.max(
      1,
      Math.ceil(largestCoordinate / MAX_COORDINATE_PER_STEP),
    );
    const stepSize = INTEGRATION_STEP / substeps;

    for (let step = 0; step < substeps; step++) {
      const dx = this.sigma * (this.y - this.x);
      const dy = this.x * (this.rho - this.z) - this.y;
      const dz = this.x * this.y - this.beta * this.z;

      this.x += dx * stepSize;
      this.y += dy * stepSize;
      this.z += dz * stepSize;
    }
  }
}
