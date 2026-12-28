import logo from '@/assets/logo-full.svg';

/** A whole screen that is still on its way. index.html shows the same before the app has started. */
export default function PageLoader({ text = 'Loading…' }) {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center">
      <img src={logo} alt="" className="h-10 w-auto animate-pulse" />
      <span className="sr-only">{text}</span>
    </div>
  );
}
