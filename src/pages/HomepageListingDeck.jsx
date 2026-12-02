import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';

export function HomepageListingDeck({ examples, labels, renderListing }) {
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [turning, setTurning] = useState(false);
  const autoplay = !paused && !reducedMotion;
  const next = (index + 1) % examples.length;

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setReducedMotion(preference.matches);
      if (preference.matches) setTurning(false);
    };
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!autoplay || interacting || turning) return;
    const timeout = window.setTimeout(() => setTurning(true), 5500);
    return () => window.clearTimeout(timeout);
  }, [autoplay, index, interacting, turning]);

  return (
    <div>
      <div
        className="relative isolate pt-7 sm:mx-2"
        onPointerEnter={event => { if (event.pointerType === 'mouse') setInteracting(true); }}
        onPointerLeave={() => setInteracting(false)}
        onFocus={() => setInteracting(true)}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false); }}
      >
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-5 top-6 -z-10 origin-top-left -translate-x-1 rounded-[1.5rem] border border-border bg-card shadow-lg shadow-primary/10 sm:-translate-x-3"
          initial={false}
          animate={{ y: turning ? -19 : 0, rotate: turning ? -1.6 : -0.75 }}
          transition={{ duration: turning ? 0.39 : 0 }}
        >
          <p className="px-8 pt-2.5 text-center text-xs font-medium text-muted-foreground">{examples[next].itemName}</p>
        </motion.div>
        <motion.div
          animate={turning ? { y: [0, 27, 24], rotate: [0, 0.7, 0.4], opacity: [1, 1, 0] } : { y: 0, rotate: 0, opacity: 1 }}
          transition={{ duration: turning ? 0.92 : 0, times: [0, 0.66, 1], ease: 'easeInOut' }}
        >
          {renderListing(examples[index])}
        </motion.div>
        {turning && (
          <motion.div
            aria-hidden="true"
            ref={element => { if (element) element.inert = true; }}
            className="pointer-events-none absolute inset-x-0 top-7 origin-top-left"
            initial={{ clipPath: 'polygon(0 0, 0 0, 0 0, 0 0, 0 0)', x: -18, y: -16, rotate: -1.6 }}
            animate={{
              clipPath: [
                'polygon(0 0, 0 0, 0 0, 0 0, 0 0)',
                'polygon(0 0, 100% 0, 100% 0, 0 100%, 0 100%)',
                'polygon(0 0, 100% 0, 100% 100%, 100% 100%, 0 100%)',
              ],
              x: [-18, -8, 0], y: [-16, -24, 0], rotate: [-1.6, -0.8, 0],
            }}
            transition={{ duration: 0.92, times: [0, 0.45, 1], ease: 'easeInOut' }}
            onAnimationComplete={() => {
              setIndex(next);
              setTurning(false);
            }}
          >
            {renderListing(examples[next])}
          </motion.div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-1">
        {!reducedMotion && (
          <button type="button" className="grid size-11 place-items-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" aria-label={paused ? labels.play : labels.pause} onClick={() => setPaused(!paused)}>
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          </button>
        )}
        {examples.map((item, position) => (
          <button key={item.itemName} type="button" aria-label={item.itemName} aria-pressed={index === position} className="grid size-11 place-items-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" onClick={() => { setPaused(true); setTurning(false); setIndex(position); }}>
            <span className={index === position ? 'size-2.5 rounded-full bg-clay' : 'size-2.5 rounded-full border border-control'} />
          </button>
        ))}
      </div>
    </div>
  );
}
