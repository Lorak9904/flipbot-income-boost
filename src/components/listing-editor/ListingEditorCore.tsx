import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { ListingIntake } from '@/components/listing-editor/ListingIntake';
import { Card, CardContent } from '@/components/ui/card';
import type { GeneratedItemDataWithVinted, Platform } from '@/types/item';
import type { ReviewItemFormMode } from '@/components/review-item-form-mode';
import type { PlatformHealthResponse } from '@/lib/api/platform-health';
import AddItemForm from '@/components/AddItemForm';
import ReviewItemForm from '@/components/ReviewItemForm';
import { PlatformConnectionNotice } from '@/components/listing-editor/PlatformConnectionNotice';
import type { AddItemFormSnapshot, ReviewItemFormSnapshot } from '@/lib/listing-editor-draft';
import type { MarketplaceCapabilities } from '@/lib/api/platform-capabilities';
import type { IntakeRow } from '@/lib/draft-intake';

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 1) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.15 * i, duration: 0.6, ease: 'easeOut' },
  }),
};

interface ListingEditorCoreProps {
  step: 'add' | 'review';
  pageTitle: string;
  reviewTitle: string;
  batchRow?: IntakeRow;
  reviewCardDescription: string;
  language: string;
  generatedData: GeneratedItemDataWithVinted | null;
  reviewMode: ReviewItemFormMode;
  connectedPlatforms: Record<Platform, boolean>;
  platformHealth?: PlatformHealthResponse['platforms'] | null;
  capabilities?: MarketplaceCapabilities | null;
  capabilitiesFailed?: boolean;
  showNoPlatformConnectionNotice: boolean;
  platformConnectionNotice: {
    title: string;
    description: string;
    ctaLabel: string;
  };
  onComplete: (data: GeneratedItemDataWithVinted) => void;
  onBack: () => void;
  editItemId?: string;
  publishedPlatforms: Platform[];
  publishPlatform?: Platform;
  addItemSnapshot?: AddItemFormSnapshot;
  reviewSnapshot?: ReviewItemFormSnapshot;
  shouldPersistDraft?: boolean;
}

export function ListingEditorCore({
  step,
  pageTitle,
  reviewTitle,
  batchRow,
  reviewCardDescription,
  language,
  generatedData,
  reviewMode,
  connectedPlatforms,
  platformHealth,
  capabilities,
  capabilitiesFailed,
  showNoPlatformConnectionNotice,
  platformConnectionNotice,
  onComplete,
  onBack,
  editItemId,
  publishedPlatforms,
  publishPlatform,
  addItemSnapshot,
  reviewSnapshot,
  shouldPersistDraft,
}: ListingEditorCoreProps) {
  const { user } = useAuth();
  const reducedMotion = useReducedMotion();
  const pl = language === 'pl';
  const steps = pl ? ['Przedmioty', 'Sprawdź szkice'] : ['Items', 'Review drafts'];
  const addDescription = pl
    ? 'Przygotuj jedno ogłoszenie z AI lub zaimportuj przedmioty jako szkice.'
    : 'Prepare one listing with AI or import items as drafts.';
  let reviewDescription = reviewCardDescription;
  if (batchRow) {
    reviewDescription = pl ? 'Zapisz zmiany w szkicu i wróć do partii.' : 'Save your changes to this draft and return to the batch.';
  } else if (reviewMode === 'add' && generatedData?.draft_id) {
    reviewDescription = pl
      ? 'Szkic utworzono w Moich ogłoszeniach. Nic nie zostało opublikowane.'
      : 'Draft created in My Listings. Nothing has been published.';
  } else if (reviewMode === 'edit' && reviewSnapshot?.intake) {
    reviewDescription = pl ? 'Możesz zapisać szkic i dokończyć go później.' : 'Save this draft and finish it later.';
  }
  const currentStep = step === 'add' ? 0 : 1;
  return (
    <div className="container mx-auto px-4 py-8 sm:py-12">
      <motion.div
        initial={reducedMotion ? false : "hidden"}
        animate="visible"
        variants={fadeUp}
        className="mx-auto max-w-6xl"
        data-testid="listing-editor-workspace"
      >
        {!editItemId && (
          <ol aria-label={pl ? 'Etapy ogłoszenia' : 'Listing progress'} className="mb-4 flex flex-wrap gap-2 text-sm">
            {steps.map((label, index) => (
              <li key={label} aria-current={currentStep === index ? 'step' : undefined} className="rounded-full border border-border px-3 py-1.5 text-muted-foreground aria-[current=step]:border-clay aria-[current=step]:text-clay">
                {index + 1}. {label}
              </li>
            ))}
          </ol>
        )}
        <motion.h1 variants={fadeUp} className="mb-2 text-[30px] font-bold leading-tight md:text-[38px]">
          {step === 'add' ? pageTitle : reviewTitle}
        </motion.h1>
        <p className="mb-5 text-sm text-muted-foreground">{step === 'add' ? addDescription : reviewDescription}</p>

        {step === 'add' ? (
          <Card className="border-border bg-card shadow-sm">
            <CardContent className="p-4 sm:p-6">
              {user ? (
                <ListingIntake
                  key={user.id}
                  userId={user.id}
                  onComplete={onComplete}
                  language={language}
                  initialSnapshot={addItemSnapshot}
                  shouldPersistDraft={shouldPersistDraft}
                />
              ) : (
                <AddItemForm onComplete={onComplete} language={language} />
              )}
              {showNoPlatformConnectionNotice && (
                <PlatformConnectionNotice
                  title={platformConnectionNotice.title}
                  description={platformConnectionNotice.description}
                  ctaLabel={platformConnectionNotice.ctaLabel}
                />
              )}
            </CardContent>
          </Card>
        ) : (
          <Card className="border-border bg-card shadow-sm">
            <CardContent className="p-4 sm:p-6">
              {generatedData && (
                <ReviewItemForm
                  initialData={generatedData}
                  mode={reviewMode}
                  batchRow={batchRow}
                  connectedPlatforms={connectedPlatforms}
                  platformHealth={platformHealth}
                  capabilities={capabilities}
                  capabilitiesFailed={capabilitiesFailed}
                  onBack={onBack}
                  language={language}
                  editItemId={editItemId}
                  publishedPlatforms={publishedPlatforms}
                  publishPlatform={publishPlatform}
                  initialSnapshot={reviewSnapshot}
                  shouldPersistDraft={shouldPersistDraft}
                />
              )}
            </CardContent>
          </Card>
        )}
      </motion.div>
    </div>
  );
}
