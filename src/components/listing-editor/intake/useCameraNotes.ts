import { useEffect, useRef, useState } from 'react';

interface Recognition {
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (event: { resultIndex: number; results: SpeechRecognitionResultList }) => void;
  onerror: () => void;
  onend: () => void;
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

export function useCameraNotes(language: string) {
  const browser = window as SpeechWindow;
  const Recognizer = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  const active = useRef<Recognition | null>(null);
  const [description, setDescription] = useState('');
  const [listening, setListening] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => () => {
    const session = active.current;
    active.current = null;
    session?.abort();
  }, []);

  function toggle() {
    if (!Recognizer) return;
    try {
      if (active.current) {
        // Wait for the final transcript before allowing the next item.
        active.current.stop();
        return;
      }
      const session = new Recognizer();
      active.current = session;
      session.lang = language === 'pl' ? 'pl-PL' : 'en-US';
      session.onresult = ({ resultIndex, results }) => {
        if (active.current !== session) return;
        const words = Array.from(results).slice(resultIndex)
          .filter(result => result.isFinal).map(result => result[0].transcript.trim()).join(' ');
        if (words) setDescription(text => [text, words].filter(Boolean).join(' ').slice(0, 10000));
      };
      session.onend = () => {
        if (active.current !== session) return;
        active.current = null;
        setListening(false);
      };
      session.onerror = () => {
        if (active.current !== session) return;
        setFailed(true);
        session.onend();
      };
      setFailed(false);
      setListening(true);
      session.start();
    } catch {
      const session = active.current;
      active.current = null;
      session?.abort();
      setListening(false);
      setFailed(true);
    }
  }

  return { description, setDescription, listening, failed, supported: !!Recognizer, toggle };
}
