import { useCallback, useEffect, useRef, useState } from 'react';

/** Scroll distances this small count as "already there". */
const TOLERANCE_PX = 8;
/** For browsers without the scrollend event: how long scrolling must pause. */
const SETTLE_MS = 160;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function nearestPage(scrollLeft, stops) {
  let nearest = 0;
  stops.forEach((stop, page) => {
    if (Math.abs(stop - scrollLeft) < Math.abs(stops[nearest] - scrollLeft)) nearest = page;
  });
  return nearest;
}

/** The scroll position of every "page" of slides that fits in the track. */
function measureStops(track) {
  const maxScroll = track.scrollWidth - track.clientWidth;
  const firstSlide = track.children[0];
  if (!firstSlide || maxScroll <= TOLERANCE_PX) return [0];

  const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
  const slideWidth = Math.max(1, firstSlide.getBoundingClientRect().width + gap);
  const pageWidth = slideWidth * Math.max(1, Math.floor((track.clientWidth + gap) / slideWidth));

  const stops = [0];
  for (let left = pageWidth; left < maxScroll - TOLERANCE_PX; left += pageWidth) stops.push(Math.round(left));
  if (maxScroll - stops.at(-1) > TOLERANCE_PX) stops.push(Math.round(maxScroll));
  return stops;
}

/**
 * Pages through a horizontally scrolling track that uses CSS scroll snap.
 * Give `trackRef` to the scrolling element. `onSettle(page, pageCount)` runs
 * when scrolling stops on a different page.
 */
export function useCarousel({ itemCount, onSettle }) {
  const trackRef = useRef(null);
  const targetPage = useRef(null);
  const settledPage = useRef(0);
  const [stops, setStops] = useState([0]);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    let timer;

    function handleSettled() {
      const currentStops = measureStops(track);
      const nearest = nearestPage(track.scrollLeft, currentStops);
      targetPage.current = null;
      setPage(nearest);
      if (nearest !== settledPage.current) {
        settledPage.current = nearest;
        onSettle?.(nearest, currentStops.length);
      }
    }

    function handleScroll() {
      // While an arrow or dot is scrolling, keep showing the page it asked for.
      if (targetPage.current === null) setPage(nearestPage(track.scrollLeft, measureStops(track)));
      if (!('onscrollend' in window)) {
        clearTimeout(timer);
        timer = setTimeout(handleSettled, SETTLE_MS);
      }
    }

    // Also measures once straight away.
    const resizeObserver = new ResizeObserver(() => {
      const currentStops = measureStops(track);
      setStops((previous) => (String(previous) === String(currentStops) ? previous : currentStops));
      setPage(nearestPage(track.scrollLeft, currentStops));
    });

    resizeObserver.observe(track);
    track.addEventListener('scroll', handleScroll, { passive: true });
    track.addEventListener('scrollend', handleSettled, { passive: true });
    return () => {
      clearTimeout(timer);
      resizeObserver.disconnect();
      track.removeEventListener('scroll', handleScroll);
      track.removeEventListener('scrollend', handleSettled);
    };
  }, [itemCount, onSettle]);

  const goToPage = useCallback(
    (requested) => {
      const next = Math.max(0, Math.min(stops.length - 1, requested));
      const track = trackRef.current;
      if (!track || Math.abs(stops[next] - track.scrollLeft) <= 2) return;
      targetPage.current = next;
      setPage(next);
      track.scrollTo({ left: stops[next], behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    },
    [stops],
  );

  return { trackRef, page, pageCount: stops.length, goToPage };
}
