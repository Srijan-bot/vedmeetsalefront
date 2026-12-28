import { useState } from 'react';

/** Shows the image behind a URL field. Hidden while the URL is empty or not a working image. */
export default function ImagePreview({ src, className }) {
  const [brokenSrc, setBrokenSrc] = useState(null);
  if (!src || src === brokenSrc) return null;
  return <img src={src} alt="Preview" className={className} onError={() => setBrokenSrc(src)} />;
}
