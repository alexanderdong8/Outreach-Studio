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
  accountLabel,
}: {
  accountLabel: string;
}) {
  return (
    <header className="app-nav">
      <BrandLockup />
      <div className="nav-actions">
        <Link className="primary-button" href="/outreach">
          Start Outreach
        </Link>
        <span className="account-pill" title={accountLabel}>
          {accountLabel}
        </span>
      </div>
    </header>
  );
}
