import { Translations } from '../components/language-utils';

export const connectCardTranslations: Translations = {
  en: {
    // Connection statuses
    statusVerificationRequired: 'Verification required',
    reviewVerificationButton: 'Review verification',
    statusConnected: 'Connected',
    statusConnecting: 'Connecting…',
    statusNotConnected: 'Not Connected',
    
    // Status tooltips (for compact card)
    statusTooltipConnected: 'Connected to {platform}',
    statusTooltipNotConnected: 'Not connected. Click to connect.',
    statusTooltipExpired: 'Session expired. Please reconnect.',
    statusTooltipInvalid: 'Connection error. Please reconnect.',
    
    // Compact card buttons
    connectButton: 'Connect',
    connectingButton: 'Connecting…',
    reconnectButton: 'Reconnect',
    actionsMenu: (platform: string) => `${platform} connection actions`,
    integrationPendingButton: 'In progress',
    integrationPendingTooltip: 'Etsy account connection is in progress. It will be available once setup is complete.',
    integrationPendingToast: 'Etsy integration is in progress. Account connection will be available once setup is complete.',
    
    // Connected state
    connectedTitle: 'Successfully Connected!',
    connectedDescription: 'You can now publish listings to {platform} from FlipIt (with your approval).',
    disconnectButton: 'Disconnect',
    settingsButton: 'Settings',
    connectOlxCountry: 'Connect another OLX country',
    disconnectAllOlxCountries: 'Disconnect all OLX countries',
    disconnectOlxAccess: 'Disconnect OLX access',
    disconnectOlxCountry: (country: string) => `Disconnect ${country}`,
    olxCountryDialogTitle: 'Choose an OLX country',
    olxCountryDialogDescription: 'Connect each country where you sell on OLX. Categories and listing sync are handled separately for every country.',
    olxCountryConnected: 'Connected',
    
    // Manual connection form
    manualConnectTitle: 'Connect your {platform} account',
    manualConnectDescription: 'Paste your cookies for {platform} below. Your user ID will be linked automatically.',
    manualConnectButton: 'Connect {platform}',
    manualConnectCancel: 'Cancel',
    
    // Cookie instructions
    cookieInstructionsToggle: 'How to get {platform} cookies?',
    cookieInstructionsTitle: 'Get {platform} Cookies in 4 Simple Steps',
    cookieStep1: 'Install the {extensionLink} in your browser.',
    cookieExtensionText: 'Cookie-Editor extension',
    cookieStep2: 'Go to {platform} and log in to your account.',
    cookieStep3: 'Click the Cookie-Editor extension icon, then click the {exportBtn} button (bottom right), choose {exportFormat}, and copy the result.',
    cookieStep3Export: 'Export',
    cookieStep3Format: 'Export → Header String',
    cookieStep4: 'Paste this string into the cookies field below.',
    
    // DTSG instructions (Facebook)
    dtsgInstructionsToggle: 'How to get dtsg token?',
    dtsgInstructionsTitle: 'Get dtsg Token in 5 Simple Steps',
    videoTutorialTitle: 'How to connect - video tutorial',
    dtsgStep1: 'Visit {fbLink} and log in to your account',
    dtsgStep2: 'Open Developer Tools:',
    dtsgStep2Keys: '{keys} or right-click → Inspect → Console',
    dtsgStep2Alternative: 'or right-click → Inspect → Console',
    dtsgStep3: 'Click on the {consoleTab} tab',
    dtsgStep3Console: 'Console',
    dtsgStep4: 'Type or paste this command:',
    dtsgStep5: 'Press {enterKey} and copy the value shown, then paste it below.',
    dtsgStep5Enter: 'Enter',
    dtsgCommandCopied: 'Command copied to clipboard!',
    copyDtsgCommand: 'Copy command',
    
    // Form placeholders
    cookiesPlaceholder: 'Paste {platform} cookies here...',
    dtsgPlaceholder: 'Paste your dtsg token here...',
    
    // Not connected state
    notConnectedDescription: 'Connect your {platform} account to publish listings from FlipIt.',
    manualConnectButtonCta: 'Manual Connect',
    
    // Auth required
    authRequiredMessage: 'You must be logged in to connect your {platform} account.',
    authRequiredToast: 'Please log in to connect your accounts',
    
    // Toast messages
    toastConnectedSuccess: 'Successfully connected to {platform}',
    toastConnectedError: 'Failed to connect to {platform}. Please try again.',
    toastEtsyConnectError: 'Etsy connection is not available yet. Please try again later.',
    toastDisconnectedSuccess: '{platform} disconnected.',
    toastDisconnectedError: 'Failed to disconnect. Please try again.',
    toastManualConnectedSuccess: 'Manually connected to {platform}',
    toastManualConnectedError: 'Manual connection failed. Please check your cookies and try again.',
    
    // Platform-specific placeholders
    facebookCookiePlaceholder: 'Paste Facebook cookies here...',
    olxCookiePlaceholder: 'Paste OLX cookies here...',
    vintedCookiePlaceholder: 'Paste Vinted cookies here...',
    vintedRefreshButton: 'Refresh Cookies',
    vintedRefreshSuccess: 'Vinted cookies refreshed.',
    vintedRefreshFailed: 'Vinted refresh failed. Please try again.',
    vintedRefreshInvalid: 'Vinted session invalid. Please re-add cookies.',
    verifyVintedTitle: 'Verify your Vinted connection',
    verifyVintedOpenStep: 'Open Vinted in this browser using the same account.',
    verifyVintedReturnStep: 'Complete the security check, then return to update the connection.',
    verifyVintedOpen: 'Open Vinted',
    verifyVintedUpdate: 'Update connection',
    sessionCookiesLabel: 'Session cookies',
    vintedVerificationRequired: "Complete Vinted's security check in your browser, then update the connection.",
  },
  pl: {
    // Connection statuses
    statusVerificationRequired: 'Wymagana weryfikacja',
    reviewVerificationButton: 'Sprawdź weryfikację',
    statusConnected: 'Połączono',
    statusConnecting: 'Łączenie…',
    statusNotConnected: 'Nie połączono',
    
    // Status tooltips (for compact card)
    statusTooltipConnected: 'Połączono z {platform}',
    statusTooltipNotConnected: 'Nie połączono. Kliknij, aby połączyć.',
    statusTooltipExpired: 'Sesja wygasła. Połącz ponownie.',
    statusTooltipInvalid: 'Błąd połączenia. Połącz ponownie.',
    
    // Compact card buttons
    connectButton: 'Połącz',
    connectingButton: 'Łączenie…',
    reconnectButton: 'Połącz ponownie',
    actionsMenu: (platform: string) => `Działania dla połączenia z ${platform}`,
    integrationPendingButton: 'W trakcie',
    integrationPendingTooltip: 'Połączenie konta Etsy jest w przygotowaniu. Będzie dostępne po zakończeniu konfiguracji.',
    integrationPendingToast: 'Integracja Etsy jest w przygotowaniu. Połączenie konta będzie dostępne po zakończeniu konfiguracji.',
    
    // Connected state
    connectedTitle: 'Pomyślnie połączono!',
    connectedDescription: 'Możesz teraz publikować ogłoszenia na {platform} z poziomu FlipIt (po Twojej akceptacji).',
    disconnectButton: 'Rozłącz',
    settingsButton: 'Ustawienia',
    connectOlxCountry: 'Połącz kolejny kraj OLX',
    disconnectAllOlxCountries: 'Rozłącz wszystkie kraje OLX',
    disconnectOlxAccess: 'Rozłącz dostęp do OLX',
    disconnectOlxCountry: (country: string) => `Rozłącz: ${country}`,
    olxCountryDialogTitle: 'Wybierz kraj OLX',
    olxCountryDialogDescription: 'Połącz osobno każdy kraj, w którym sprzedajesz na OLX. Kategorie i synchronizacja ogłoszeń są obsługiwane oddzielnie dla każdego kraju.',
    olxCountryConnected: 'Połączono',
    
    // Manual connection form
    manualConnectTitle: 'Połącz swoje konto {platform}',
    manualConnectDescription: 'Wklej ciasteczka dla {platform} poniżej. Twój identyfikator użytkownika zostanie automatycznie połączony.',
    manualConnectButton: 'Połącz {platform}',
    manualConnectCancel: 'Anuluj',
    
    // Cookie instructions
    cookieInstructionsToggle: 'Jak pobrać ciasteczka?',
    cookieInstructionsTitle: 'Pobierz ciasteczka {platform} w 4 prostych krokach',
    cookieStep1: 'Zainstaluj {extensionLink} w swojej przeglądarce.',
    cookieExtensionText: 'rozszerzenie Cookie-Editor',
    cookieStep2: 'Przejdź do {platform} i zaloguj się na swoje konto.',
    cookieStep3: 'Kliknij ikonę rozszerzenia Cookie-Editor, następnie kliknij przycisk {exportBtn} (w prawym dolnym rogu), wybierz {exportFormat} i skopiuj wynik.',
    cookieStep3Export: 'Export',
    cookieStep3Format: 'Export → Header String',
    cookieStep4: 'Wklej ten ciąg znaków w pole ciasteczek poniżej.',
    
    // DTSG instructions (Facebook)
    dtsgInstructionsToggle: 'Jak uzyskać token dtsg?',
    dtsgInstructionsTitle: 'Uzyskaj token dtsg w 5 prostych krokach',
    videoTutorialTitle: 'Instrukcja połączenia - film',
    dtsgStep1: 'Odwiedź {fbLink} i zaloguj się na swoje konto',
    dtsgStep2: 'Otwórz narzędzia deweloperskie:',
    dtsgStep2Keys: '{keys} lub kliknij prawym przyciskiem → Zbadaj → Konsola',
    dtsgStep2Alternative: 'lub kliknij prawym przyciskiem → Zbadaj → Konsola',
    dtsgStep3: 'Kliknij zakładkę {consoleTab}',
    dtsgStep3Console: 'Konsola',
    dtsgStep4: 'Wpisz lub wklej to polecenie:',
    dtsgStep5: 'Naciśnij {enterKey} i skopiuj wyświetloną wartość, następnie wklej ją poniżej.',
    dtsgStep5Enter: 'Enter',
    dtsgCommandCopied: 'Polecenie skopiowane do schowka!',
    copyDtsgCommand: 'Skopiuj polecenie',
    
    // Form placeholders
    cookiesPlaceholder: 'Wklej ciasteczka {platform} tutaj...',
    dtsgPlaceholder: 'Wklej swój token dtsg tutaj...',
    
    // Not connected state
    notConnectedDescription: 'Połącz konto {platform}, aby publikować ogłoszenia z FlipIt.',
    manualConnectButtonCta: 'Połącz ręcznie',
    
    // Auth required
    authRequiredMessage: 'Musisz być zalogowany, aby połączyć swoje konto {platform}.',
    authRequiredToast: 'Zaloguj się, aby połączyć konta',
    
    // Toast messages
    toastConnectedSuccess: 'Pomyślnie połączono z {platform}',
    toastConnectedError: 'Nie udało się połączyć z {platform}. Spróbuj ponownie.',
    toastEtsyConnectError: 'Połączenie Etsy nie jest jeszcze dostępne. Spróbuj ponownie później.',
    toastDisconnectedSuccess: '{platform} rozłączono.',
    toastDisconnectedError: 'Nie udało się rozłączyć. Spróbuj ponownie.',
    toastManualConnectedSuccess: 'Ręcznie połączono z {platform}',
    toastManualConnectedError: 'Ręczne połączenie nie powiodło się. Sprawdź swoje ciasteczka i spróbuj ponownie.',
    
    // Platform-specific placeholders
    facebookCookiePlaceholder: 'Wklej ciasteczka Facebooka tutaj...',
    olxCookiePlaceholder: 'Wklej ciasteczka OLX tutaj...',
    vintedCookiePlaceholder: 'Wklej ciasteczka Vinted tutaj...',
    vintedRefreshButton: 'Odśwież ciasteczka',
    vintedRefreshSuccess: 'Ciasteczka Vinted odświeżone.',
    vintedRefreshFailed: 'Odświeżenie Vinted nie powiodło się. Spróbuj ponownie.',
    vintedRefreshInvalid: 'Sesja Vinted jest nieważna. Dodaj ciasteczka ponownie.',
    verifyVintedTitle: 'Zweryfikuj połączenie z Vinted',
    verifyVintedOpenStep: 'Otwórz Vinted w tej przeglądarce i użyj tego samego konta.',
    verifyVintedReturnStep: 'Przejdź kontrolę bezpieczeństwa i wróć, aby zaktualizować połączenie.',
    verifyVintedOpen: 'Otwórz Vinted',
    verifyVintedUpdate: 'Zaktualizuj połączenie',
    sessionCookiesLabel: 'Ciasteczka sesji',
    vintedVerificationRequired: 'Przejdź kontrolę bezpieczeństwa w Vinted, a następnie zaktualizuj połączenie.',
  },
};
