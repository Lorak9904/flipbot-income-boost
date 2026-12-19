import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

export default function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const previous = useRef(pathname + hash);
  useEffect(() => {
    // The browser may already have restored scroll, or the visitor may be reading.
    const changed = previous.current !== pathname + hash;
    previous.current = pathname + hash;
    if (!changed && !hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView();
      return;
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}
