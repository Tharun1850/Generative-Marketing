export default function Loading() {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand-block">
          <p className="brand-kicker">GenMarketing OSS</p>
          <div className="skeleton-block skeleton-title" />
          <div className="skeleton-line" />
          <div className="skeleton-line skeleton-line-short" />
        </div>
        <div className="skeleton-stack">
          <div className="skeleton-nav" />
          <div className="skeleton-nav" />
          <div className="skeleton-nav" />
          <div className="skeleton-nav" />
        </div>
      </aside>
      <main className="content">
        <div className="page-header">
          <div className="skeleton-line skeleton-line-short" />
          <div className="skeleton-block skeleton-hero" />
        </div>
        <div className="grid-2">
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
        <div className="grid-2" style={{ marginTop: "1rem" }}>
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
      </main>
    </div>
  );
}
