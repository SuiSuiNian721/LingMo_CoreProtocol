import type { IntegralCell, IntegralFrame, IntegralInput, IntegralSlice } from '../domain/integral';
import { pointsAttribute, projectPoint, type Viewport } from '../render/projection';

type Props = { frame: IntegralFrame | null; domain: IntegralInput };

const view: Viewport = { originX: 360, originY: 165, scaleX: 235, scaleY: 88, scaleZ: 130 };

function normalize(value: number, low: number, high: number): number {
  return (value - low) / (high - low);
}

function Column({ cell, domain, heightScale }: { cell: IntegralCell; domain: IntegralInput; heightScale: number }) {
  const x0 = normalize(cell.x - cell.width / 2, domain.xMin, domain.xMax);
  const x1 = normalize(cell.x + cell.width / 2, domain.xMin, domain.xMax);
  const y0 = normalize(cell.y - cell.depth / 2, domain.yMin, domain.yMax);
  const y1 = normalize(cell.y + cell.depth / 2, domain.yMin, domain.yMax);
  const z = cell.height / heightScale;
  const base = [projectPoint(x0, y0, 0, view), projectPoint(x1, y0, 0, view), projectPoint(x1, y1, 0, view), projectPoint(x0, y1, 0, view)];
  const top = [projectPoint(x0, y0, z, view), projectPoint(x1, y0, z, view), projectPoint(x1, y1, z, view), projectPoint(x0, y1, z, view)];
  const sign = cell.height < 0 ? 'negative' : 'positive';
  return <g data-testid="integral-column" data-sign={sign} className={`integral-column ${sign}`}>
    <polygon points={pointsAttribute([base[0], base[1], top[1], top[0]])} />
    <polygon points={pointsAttribute([base[1], base[2], top[2], top[1]])} opacity=".75" />
    <polygon data-testid={`${sign}-column`} data-sign={sign} points={pointsAttribute(top)} opacity=".92" />
  </g>;
}

function SlicePath({ slice, domain }: { slice: IntegralSlice; domain: IntegralInput }) {
  const maximum = Math.max(1, ...slice.points.map((point) => Math.abs(point.value)));
  const points = slice.points.map((point) => {
    const x = slice.axis === 'y' ? normalize(point.u, domain.xMin, domain.xMax) : normalize(slice.position, domain.xMin, domain.xMax);
    const y = slice.axis === 'y' ? normalize(slice.position, domain.yMin, domain.yMax) : normalize(point.u, domain.yMin, domain.yMax);
    return projectPoint(x, y, point.value / maximum, view);
  });
  return <polyline data-testid="integral-slice" data-axis={slice.axis} className="integral-slice" points={pointsAttribute(points)} />;
}

export function IntegralAnimationStage({ frame, domain }: Props) {
  if (!frame) return <section className="panel integral-animation-panel"><div className="empty-stage">生成后将在这里显示积分动画</div></section>;
  const cells = frame.cells ?? [];
  const heightScale = Math.max(1, ...cells.map((cell) => Math.abs(cell.height)));
  const plane = [projectPoint(0, 0, 0, view), projectPoint(1, 0, 0, view), projectPoint(1, 1, 0, view), projectPoint(0, 1, 0, view)];
  return <section className="panel integral-animation-panel">
    <div className="panel-heading"><div><span className="panel-kicker">INTEGRAL TRACE</span><h2>{frame.label}</h2></div><span className="step-chip">STEP {frame.step}</span></div>
    <figure className="integral-stage">
      <svg role="img" aria-label="二重积分黎曼和动画" viewBox="0 0 720 480">
        <polygon className="integral-zero-plane" points={pointsAttribute(plane)} />
        {frame.kind === 'riemann' && cells.map((cell, index) => <Column key={`${frame.step}-${index}`} cell={cell} domain={domain} heightScale={heightScale} />)}
        {frame.kind === 'slice' && frame.slice && <SlicePath slice={frame.slice} domain={domain} />}
      </svg>
      <figcaption>近似值 {frame.approximation.toFixed(4)}</figcaption>
    </figure>
  </section>;
}
