import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  COOKIE_CONSENT_CHOICE_EVENT,
  COOKIE_CONSENT_KEY,
  persistCookieConsentChoice,
} from "@/lib/cookie-consent";
import { getCurrentLanguage, getLocalizedPathForLanguage, type Language } from "./language-utils";

const bannerCopy: Record<
  Language,
  {
    text: string;
    learnMore: string;
    accept: string;
    necessary: string;
  }
> = {
  en: {
    text:
      "FlipIt uses essential browser data for sign-in, language, and security. Optional consent enables product analytics, masked session replay, and live chat.",
    learnMore: "Cookie policy",
    accept: "Allow optional",
    necessary: "Only necessary",
  },
  pl: {
    text:
      "FlipIt używa niezbędnych danych przeglądarki do logowania, wyboru języka i bezpieczeństwa. Opcjonalna zgoda włącza analitykę produktu, maskowane nagrania sesji i czat.",
    learnMore: "Polityka cookies",
    accept: "Zezwól na opcjonalne",
    necessary: "Tylko niezbędne",
  },
};

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const language = getCurrentLanguage();
  const copy = bannerCopy[language];
  const cookiesPath = getLocalizedPathForLanguage("/cookies", language);

  useEffect(() => {
    if (!localStorage.getItem(COOKIE_CONSENT_KEY)) {
      setVisible(true);
    }

    const hideAfterChoice = () => setVisible(false);
    window.addEventListener(COOKIE_CONSENT_CHOICE_EVENT, hideAfterChoice);
    return () => window.removeEventListener(COOKIE_CONSENT_CHOICE_EVENT, hideAfterChoice);
  }, []);

  const persistChoice = (choice: "accepted" | "essential") => {
    persistCookieConsentChoice(choice);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-3 left-1/2 z-[9999] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-lg border border-control bg-card p-4 text-foreground shadow-lg sm:bottom-4 sm:left-auto sm:right-4 sm:w-[26rem] sm:translate-x-0">
      <p className="text-sm leading-5 text-muted-foreground">
        {copy.text}{" "}
        <Link to={cookiesPath} className="font-medium text-clay underline underline-offset-4">
          {copy.learnMore}
        </Link>
      </p>
      <div className="mt-3 grid gap-2 min-[380px]:grid-cols-2">
        <Button
          type="button"
          onClick={() => persistChoice("accepted")}
          className="min-h-11 w-full px-3 py-2 text-xs"
        >
          {copy.accept}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => persistChoice("essential")}
          className="min-h-11 w-full px-3 py-2 text-xs"
        >
          {copy.necessary}
        </Button>
      </div>
    </div>
  );
}
