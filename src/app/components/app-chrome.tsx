import Link from "next/link";

export function BrandMark() {
  return (
    <span aria-hidden="true" className="brand-mark">
      <span className="brand-ray" />
    </span>
  );
}

export function BrandLockup() {
  return (
    <Link className="brand-lockup" href="/">
      <BrandMark />
      <span>Outreach Studio</span>
    </Link>
  );
}

export function AppNav({
  action,
  status,
}: {
  action?: React.ReactNode;
  status?: React.ReactNode;
}) {
  return (
    <header className="app-nav">
      <BrandLockup />
      <nav aria-label="Primary navigation" className="nav-links">
        <Link className="nav-link" href="/">
          Home
        </Link>
        <Link className="nav-link" href="/flows">
          Flows
        </Link>
        <Link className="nav-link" href="/history">
          History
        </Link>
      </nav>
      <div className="nav-actions">
        {status}
        {action}
      </div>
    </header>
  );
}

