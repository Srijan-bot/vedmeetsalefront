const showPhoto = ({ currentTarget }) => {
  currentTarget.dataset.loaded = '';
};

/**
 * A photo that is downloaded when it comes near the screen, and fades in over its tile.
 * `isMain` is for the first large photo of a page: that one is fetched before everything else.
 */
export default function Photo({ isMain = false, className = '', alt = '', ...props }) {
  if (isMain) return <img alt={alt} fetchPriority="high" className={className} {...props} />;
  return (
    <img
      alt={alt}
      loading="lazy"
      decoding="async"
      onLoad={showPhoto}
      onError={showPhoto}
      className={`photo ${className}`}
      {...props}
    />
  );
}
