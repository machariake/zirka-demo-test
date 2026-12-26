/** Shown on the admin login screen. */
export default function Logo() {
  return (
    <div className="zirka-admin-logo">
      <span className="zirka-admin-logo__pill">Admin Studio &middot; Atlanta, GA</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo.png" alt="Zirka Digital Solutions" />
      <span className="zirka-admin-logo__tag">Where Ideas Become Impact</span>
    </div>
  );
}
