export type Viewport = {
  originX: number;
  originY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
};

export type Point = { x: number; y: number };

export function projectPoint(x: number, y: number, z: number, view: Viewport): Point {
  return {
    x: view.originX + (x - y) * view.scaleX,
    y: view.originY + (x + y) * view.scaleY - z * view.scaleZ
  };
}

export function pointsAttribute(points: Point[]): string {
  return points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
}
