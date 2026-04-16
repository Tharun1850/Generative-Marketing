"use client";

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <div className="error-shell">
      <div className="error-panel">
        <p className="brand-kicker">Something went wrong</p>
        <h1>We couldn&apos;t load this view.</h1>
        <p className="error-copy">
          {error.message || "An unexpected application error occurred while rendering this page."}
        </p>
        <div className="button-row">
          <button type="button" className="action-button" onClick={() => reset()}>
            Try again
          </button>
          <a href="/" className="action-button secondary">
            Back to dashboard
          </a>
        </div>
      </div>
    </div>
  );
}
