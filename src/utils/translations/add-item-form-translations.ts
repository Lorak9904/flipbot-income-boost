export const addItemFormTranslations = {
  en: {
    // Toast Messages
    toast: {
      noImagesTitle: "No images",
      noImagesDesc: "Please add at least one image of your item",
      uploadInProgressTitle: "Upload in progress",
      uploadInProgressDesc: "Please wait until all images finish uploading",
      retryUploadDesc: "Remove the failed photo and upload it again before continuing.",
      errorTitle: "Error",
      errorDesc: "We couldn't analyze this image right now. Please try again later or contact support if the problem continues.",
      contactSupport: "Contact support",
    },
    
    // Section Headers
    sections: {
      uploadImages: "Add photos",
      optionalDetails: "Item details",
      helperText: "Leave these blank for AI to suggest a title and description from your photos.",
    },
    
    // Form Labels (simplified - only title and expected_price)
    labels: {
      title: "Title",
      expectedPrice: "Expected Price",
      currency: "Currency",
      optional: "optional",
    },
    
    // Placeholders
    placeholders: {
      title: "Leave empty for AI to generate",
      expectedPrice: "Your price expectation in {currency} (e.g., 50.00)",
    },
    
    // Buttons
    buttons: {
      generating: "Analyzing images with AI...",
      preparingTitle: "Preparing your draft",
      preparingDescription: "Reading item details. Your original photos are kept.",
      continue: "Prepare draft",
      addAnother: "Add another item",
      noImageCredits: "No image credits",
    },

    imageEnhancement: {
      label: "Create an AI-enhanced product photo",
      description: "Create a separate version with improved background and lighting. Your original photo stays unchanged.",
      oneCredit: "1 credit",
      unavailableTitle: "No AI image credits left",
      unavailableDescription: (remaining: number) =>
        `You have ${remaining} AI image enhancements left. Compare plans or buy an image-credit add-on in Settings to continue.`,
    },
  },
  
  pl: {
    // Powiadomienia Toast
    toast: {
      noImagesTitle: "Brak zdjęć",
      noImagesDesc: "Dodaj co najmniej jedno zdjęcie przedmiotu",
      uploadInProgressTitle: "Trwa przesyłanie",
      uploadInProgressDesc: "Poczekaj, aż wszystkie zdjęcia zostaną przesłane",
      retryUploadDesc: "Usuń zdjęcie, którego nie udało się przesłać, i dodaj je ponownie.",
      errorTitle: "Błąd",
      errorDesc: "Nie udało się teraz przeanalizować tego zdjęcia. Spróbuj ponownie później lub skontaktuj się ze wsparciem, jeśli problem będzie się powtarzał.",
      contactSupport: "Kontakt ze wsparciem",
    },
    
    // Nagłówki sekcji
    sections: {
      uploadImages: "Dodaj zdjęcia",
      optionalDetails: "Szczegóły przedmiotu",
      helperText: "Pozostaw pola puste, aby AI zaproponowało tytuł i opis na podstawie zdjęć.",
    },
    
    // Etykiety formularza (uproszczone - tylko tytuł i oczekiwana cena)
    labels: {
      title: "Tytuł",
      expectedPrice: "Oczekiwana cena",
      currency: "Waluta",
      optional: "opcjonalnie",
    },
    
    // Placeholdery
    placeholders: {
      title: "Zostaw puste, aby AI wygenerowało tytuł",
      expectedPrice: "Podaj cenę w {currency} (np. 50,00)",
    },
    
    // Przyciski
    buttons: {
      generating: "Analiza zdjęć przez AI...",
      preparingTitle: "Przygotowujemy szkic",
      preparingDescription: "Odczytujemy dane przedmiotu. Zachowujemy oryginalne zdjęcia.",
      continue: "Przygotuj szkic",
      addAnother: "Dodaj kolejny przedmiot",
      noImageCredits: "Brak kredytów na zdjęcia",
    },

    imageEnhancement: {
      label: "Utwórz ulepszoną wersję zdjęcia przez AI",
      description: "Utwórz osobną wersję z poprawionym tłem i oświetleniem. Oryginalne zdjęcie pozostanie bez zmian.",
      oneCredit: "1 kredyt",
      unavailableTitle: "Brak kredytów na ulepszenie zdjęcia",
      unavailableDescription: (remaining: number) =>
        `Pozostało Ci ${remaining} ulepszeń zdjęć przez AI. Porównaj plany lub kup dodatkowe kredyty na zdjęcia w Ustawieniach, aby kontynuować.`,
    },
  },
};

export type AddItemFormTranslations = typeof addItemFormTranslations.en;
