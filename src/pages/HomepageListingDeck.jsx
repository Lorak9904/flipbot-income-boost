import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Pause, Play } from 'lucide-react';
import './homepage-listing-deck.css';

export function HomepageListingDeck({ examples, labels, renderListing }) {
  const exampleCount = examples.length;
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [{ index, incoming }, setPosition] = useState({ index: 0, incoming: null });
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(false);
  const [previouslyShown, setPreviouslyShown] = useState([]);
  const [dividerUsed, setDividerUsed] = useState(false);
  const displayed = incoming ?? index;
  const queued = (displayed + 1) % exampleCount;

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setReducedMotion(preference.matches);
      if (preference.matches) setPosition(current => ({ index: current.index, incoming: null }));
    };
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  function selectExample(position) {
    if (incoming !== null) return;
    setPaused(true);
    if (reducedMotion || position === index) finish(position);
    else setPosition({ index, incoming: position });
  }

  function finish(position) {
    if (position !== index && !previouslyShown.includes(index)) {
      setPreviouslyShown(previous => [...previous, index]);
    }
    setPosition({ index: position, incoming: null });
  }

  return (
    <div className="listing-deck-frame">
      <div
        className="listing-deck relative grid items-start pt-7 sm:mx-2"
        onFocus={() => setFocused(true)}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      >
        {examples.map((item, position) => {
          const active = position === index;
          let state = 'hidden';
          if (position === incoming) state = 'incoming';
          else if (active) state = incoming === null ? 'front' : 'outgoing';
          else if (position === queued) state = 'back';
          return (
            <div
              key={item.itemName}
              className="listing-deck-card"
              data-state={state}
              aria-hidden={!active}
              ref={element => { if (element) element.inert = !active; }}
              onAnimationEnd={event => {
                if (state === 'incoming' && event.target === event.currentTarget) {
                  // Make the landed card interactive before the browser paints this frame.
                  flushSync(() => finish(position));
                }
              }}
            >
              {renderListing(item, {
                firstExample: position === 0,
                showHint: state === 'front' && !reducedMotion && !dividerUsed && !previouslyShown.includes(position),
                onComparisonUse: () => setDividerUsed(true),
                onComparisonHold: setFocused,
              })}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-1">
        {!reducedMotion && (
          <button type="button" className="grid size-11 place-items-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" aria-label={paused ? labels.play : labels.pause} onClick={() => setPaused(!paused)}>
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          </button>
        )}
        {examples.map((item, position) => (
          <button key={item.itemName} type="button" aria-label={item.itemName} aria-pressed={index === position} aria-disabled={incoming !== null} className="grid size-11 place-items-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" onClick={() => selectExample(position)}>
            {displayed === position && !reducedMotion ? (
              <span
                aria-hidden="true"
                className="listing-deck-progress size-2.5 rounded-full border border-current text-clay"
                style={{ animationPlayState: paused || focused ? 'paused' : 'running' }}
                onAnimationEnd={() => setPosition({ index: position, incoming: (position + 1) % exampleCount })}
              />
            ) : (
              <span aria-hidden="true" className={displayed === position ? 'size-2.5 rounded-full bg-clay' : 'size-2.5 rounded-full border border-control'} />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
