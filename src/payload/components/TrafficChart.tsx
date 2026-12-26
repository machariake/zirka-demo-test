type Day = { date: string; label: string; views: number };

const W = 720;
const H = 216;
const PAD = { top: 18, right: 16, bottom: 28, left: 42 };

/** Nice round ceiling so the axis labels name values the chart actually reaches. */
const niceMax = (v: number) => {
  if (v <= 4) return 4;
  const mag = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / mag) * mag;
};

export default function TrafficChart({ days }: { days: Day[] }) {
  const total = days.reduce((a, d) => a + d.views, 0);

  if (total === 0) {
    return (
      <div className="zk-card">
        <div className="zk-card__head">
          <h3>Page views</h3>
          <span className="zk-card__note">Last 30 days</span>
        </div>
        <p className="zk-empty">
          No visits recorded yet. Data appears here once people start browsing the site.
        </p>
      </div>
    );
  }

  const max = niceMax(Math.max(...days.map((d) => d.views)));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (plotW * i) / Math.max(1, days.length - 1);
  const y = (v: number) => PAD.top + plotH - (plotH * v) / max;

  const line = days.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(d.views).toFixed(1)}`).join(" ");
  const area = `${line} L${x(days.length - 1).toFixed(1)},${PAD.top + plotH} L${PAD.left},${PAD.top + plotH} Z`;

  const ticks = [0, max / 2, max];
  const peak = days.reduce((b, d, i) => (d.views > days[b].views ? i : b), 0);
  const last = days.length - 1;
  const labelled = new Set([0, last, peak]);
  const showDate = (i: number) => i === 0 || i === last || (i >= 5 && i <= last - 5);
  const anchor = (i: number) => (i === 0 ? "start" : i === last ? "end" : "middle");

  const todayViews = days[last]?.views ?? 0;
  const avgPerDay = Math.round(total / Math.max(1, days.length));
  const recent7 = days.slice(-7).reduce((s, d) => s + d.views, 0);
  const prev7 = days.slice(-14, -7).reduce((s, d) => s + d.views, 0);
  const deltaPct = prev7 > 0 ? Math.round(((recent7 - prev7) / prev7) * 100) : null;

  return (
    <div className="zk-card">
      <div className="zk-card__head">
        <div>
          <h3>Page views</h3>
          <span className="zk-card__note">
            {total.toLocaleString()} total · ~{avgPerDay.toLocaleString()}/day · {todayViews.toLocaleString()} today
          </span>
        </div>
        {deltaPct !== null && (
          <span
            className={`zk-trend${deltaPct > 0 ? " zk-trend--up" : deltaPct < 0 ? " zk-trend--down" : ""}`}
            title={`Last 7 days (${recent7}) vs prior 7 days (${prev7})`}
          >
            {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`} vs prior 7d
          </span>
        )}
      </div>

      <svg
        className="zk-chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Page views per day over the last 30 days, ${total} in total`}
      >
        <defs>
          <linearGradient id="zk-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--viz-series)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--viz-series)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(t)}
              y2={y(t)}
              className="zk-grid"
              shapeRendering="crispEdges"
            />
            <text x={PAD.left - 8} y={y(t) + 4} className="zk-axis" textAnchor="end">
              {Math.round(t)}
            </text>
          </g>
        ))}

        <path d={area} fill="url(#zk-area-grad)" />
        <path d={line} className="zk-line" />

        {days.map((d, i) =>
          labelled.has(i) ? (
            <g key={d.date}>
              <circle cx={x(i)} cy={y(d.views)} r={4.5} className="zk-dot" />
              {showDate(i) && (
                <text x={x(i)} y={H - 8} className="zk-axis" textAnchor={anchor(i)}>
                  {d.label}
                </text>
              )}
            </g>
          ) : null
        )}

        {days.map((d, i) => (
          <rect
            key={`hit-${d.date}`}
            x={x(i) - plotW / days.length / 2}
            y={PAD.top}
            width={plotW / days.length}
            height={plotH}
            fill="transparent"
          >
            <title>{`${d.label}: ${d.views} view${d.views === 1 ? "" : "s"}`}</title>
          </rect>
        ))}
      </svg>
    </div>
  );
}
