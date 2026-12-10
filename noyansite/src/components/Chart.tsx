const PALETTE = ['#ff8a65', '#9b8ce8', '#f5b82e', '#4fb3f0', '#6cc48b', '#f07aa8', '#14a098'];
export type ChartType = 'bar' | 'line' | 'pie' | 'donut';
const color = (i: number) => PALETTE[i % PALETTE.length];

export function Chart({ type, labels, values, unit }: { type: ChartType; labels: string[]; values: number[]; unit: string }) {
  if (type === 'pie' || type === 'donut') {
    const total = values.reduce((a, b) => a + b, 0) || 1, cx = 150, cy = 150, r = 110;
    let angle = -Math.PI / 2;
    const at = (a: number) => `${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)}`;
    return (
      <div className="chartbox"><svg viewBox={`0 0 520 ${Math.max(300, values.length * 26 + 40)}`} width="100%" role="img">
        {values.map((v, i) => {
          const start = angle;
          angle += v / total * 2 * Math.PI;
          return (
            <g key={i}>
              {v === total ? <circle cx={cx} cy={cy} r={r} fill={color(i)} /> : <path d={`M${cx} ${cy}L${at(start)}A${r} ${r} 0 ${angle - start > Math.PI ? 1 : 0} 1 ${at(angle)}Z`} fill={color(i)} />}
              <rect x={290} y={30 + i * 26} width={14} height={14} rx={3} fill={color(i)} />
              <text x={312} y={42 + i * 26}>{`${labels[i]}: ${v} ${unit} (%${Math.round(v / total * 100)})`}</text>
            </g>
          );
        })}
        {type === 'donut' && <circle cx={cx} cy={cy} r={55} fill="var(--surf)" />}
      </svg></div>
    );
  }
  const W = 520, H = 300, L = 40, B = 250, T = 20, step = (W - L - 10) / values.length;
  const max = unit === 'kişi' ? Math.max(4, ...values) : Math.max(...values, 1);
  const points = values.map((v, i) => [L + i * step + step / 2, B - (B - T) * v / max]);
  return (
    <div className="chartbox"><svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img">
      {[0, 1, 2, 3, 4].map(i => {
        const y = B - (B - T) * i / 4;
        return <g key={i}><line x1={L} x2={W - 10} y1={y} y2={y} stroke="var(--line)" /><text x={L - 6} y={y + 4} textAnchor="end">{Math.round(max * i / 4 * 10) / 10}</text></g>;
      })}
      {points.map(([x, y], i) => (
        <g key={i}>
          {type === 'bar' && <rect x={x - step * .35} y={y} width={step * .7} height={B - y} rx={6} fill={color(i)} />}
          <text x={x} y={B + 16} textAnchor="middle">{labels[i].length > 14 ? labels[i].slice(0, 13) + '…' : labels[i]}<title>{labels[i]}</title></text>
          <text x={x} y={y - 6} textAnchor="middle">{values[i]}</text>
        </g>
      ))}
      {type === 'line' && <polyline points={points.map(p => p.join(',')).join(' ')} fill="none" stroke={PALETTE[0]} strokeWidth={3} />}
      {type === 'line' && points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5} fill={PALETTE[6]} />)}
    </svg></div>
  );
}
