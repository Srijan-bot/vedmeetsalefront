/** Message in place of content: nothing found, could not load, page missing. `children` are the ways out. */
export default function Notice({ title, text, as: Heading = 'h2', children }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center sm:py-24">
      <Heading className="section-title">{title}</Heading>
      {text && <p className="mt-3 text-base leading-relaxed text-stone-600">{text}</p>}
      {children && <div className="mt-7 flex flex-wrap items-center justify-center gap-3">{children}</div>}
    </div>
  );
}
