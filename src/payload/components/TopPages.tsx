type Row = { path: string; views: number };

export default function TopPages({ rows, totalViews }: { rows: Row[]; totalViews?: number }) {
  if (rows.length === 0) {
    return (
      <div className="zk-card">
        <div className="zk-card__head">
          <h3>Most visited pages</h3>
        </div>
        <p className="zk-empty">Nothing to rank yet.</p>
      </div>
    );
  }

  const max = Math.max(...rows.map((r) => r.views));
  const denom = totalViews && totalViews > 0 ? totalViews : rows.reduce((s, r) => s + r.views, 0);

  return (
    <div className="zk-card">
      <div className="zk-card__head">
        <h3>Most visited pages</h3>
        <span className="zk-card__note">Last 30 days</span>
      </div>
      <ul className="zk-bars">
        {rows.map((r) => {
          const share = denom > 0 ? Math.round((r.views / denom) * 100) : 0;
          const safeHref = r.path.startsWith("/") ? r.path : `/${r.path}`;
          return (
            <li key={r.path}>
              <a
                className="zk-bars__label"
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                title={`Open ${safeHref} on the live site`}
              >
                {r.path === "/" ? "/ (Home)" : r.path}
              </a>
              <span className="zk-bars__value">
                {r.views.toLocaleString()}
                <span className="zk-bars__pct"> ({share}%)</span>
              </span>
              <span className="zk-bars__track">
                <span
                  className="zk-bars__fill"
                  style={{ width: `${Math.max(3, (r.views / max) * 100)}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
