import { getLocalizedPathForCurrentLanguage } from '@/components/language-utils';
import type { AllegroSellerSettings } from '@/lib/api/allegro';
import { missingPolicies } from '@/lib/allegro-seller-policies';

export function AllegroSellerSetup({ settings, polish, failed, retry }: {
  settings?: AllegroSellerSettings;
  polish: boolean;
  failed: boolean;
  retry: () => void;
}) {
  const missing = settings && missingPolicies(settings);
  return (
    <aside id="review-allegro-settings" tabIndex={-1} aria-live="polite"
      className="space-y-2 rounded-lg border border-attention/30 bg-attention-surface p-4 text-sm">
      {failed ? (
        <p>{polish ? 'Nie udało się sprawdzić ustawień Allegro. Możesz zapisać szkic.' : 'Couldn’t check Allegro settings. You can still save a draft.'}</p>
      ) : !missing ? (
        <p>{polish ? 'Sprawdzamy ustawienia Allegro…' : 'Checking Allegro settings…'}</p>
      ) : (
        <>
          <p className="font-semibold">{polish ? 'Uzupełnij ustawienia przed publikacją na Allegro' : 'Complete your Allegro settings before publishing'}</p>
          <p>{polish
            ? 'Możesz zapisać szkic. Wybierz poniższe ustawienia w FlipIt. Jeśli ich nie masz, utwórz je na swoim koncie Allegro.'
            : 'You can save a draft now. Select the missing settings in FlipIt. If you haven’t created them yet, use the links below to set them up on your Allegro account.'}</p>
          <ul className="list-disc space-y-1 pl-5">
            {missing.map(policy => (
              <li key={policy.field}>
                <a className="underline" href={`https://salescenter.allegro.com/${policy.path}`} target="_blank" rel="noopener noreferrer">
                  {polish ? policy.pl : policy.en} ↗
                </a>
              </li>
            ))}
          </ul>
          <a className="inline-block py-2 font-semibold underline" target="_blank" rel="noopener noreferrer"
            href={getLocalizedPathForCurrentLanguage('/platform-settings/allegro')}>
            {polish ? 'Wybierz ustawienia Allegro w FlipIt' : 'Choose Allegro settings in FlipIt'}
          </a>
        </>
      )}
      {(failed || missing) && (
        <button type="button" className="block min-h-10 font-medium underline" onClick={retry}>
          {polish ? 'Sprawdź ponownie' : 'Check again'}
        </button>
      )}
    </aside>
  );
}
