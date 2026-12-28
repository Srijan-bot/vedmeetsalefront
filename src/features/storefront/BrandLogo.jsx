import { useState } from 'react';

/** A brand's logo. Shows `fallback` when there is none, or when its address no longer works. */
export default function BrandLogo({ logo, className, fallback = null }) {
  const [failed, setFailed] = useState(false);
  if (!logo || failed) return fallback;
  return <img src={logo} alt="" loading="lazy" onError={() => setFailed(true)} className={className} />;
}
