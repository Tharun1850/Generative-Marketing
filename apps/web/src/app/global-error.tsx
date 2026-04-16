"use client";

type GlobalErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function GlobalErrorPage({ error, reset }: GlobalErrorPageProps) {
  return (
    <html lang="en">
      <body>
        <div className="error-shell">
          <div className="error-panel">
            <p className="brand-kicker">Application error</p>
            <h1>The app hit a blocking error.</h1>
            <p className="error-copy">
              {error.message || "A global rendering error interrupted the app."}
            </p>
            <div className="button-row">
              <button type="button" className="action-button" onClick={() => reset()}>
                Retry
              </button>
              <a href="/" className="action-button secondary">
                Open home
              </a>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
