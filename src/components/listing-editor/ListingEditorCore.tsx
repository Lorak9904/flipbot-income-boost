import { motion, useReducedMotion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { GeneratedItemDataWithVinted, Platform } from '@/types/item';
import type { ReviewItemFormMode } from '@/components/review-item-form-mode';
import type { PlatformHealthResponse } from '@/lib/api/platform-health';
import AddItemForm from '@/components/AddItemForm';
import ReviewItemForm from '@/components/ReviewItemForm';
import { PlatformConnectionNotice } from '@/components/listing-editor/PlatformConnectionNotice';
import type { AddItemFormSnapshot, ReviewItemFormSnapshot } from '@/lib/listing-editor-draft';
import type { MarketplaceCapabilities } from '@/lib/api/platform-capabilities';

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
  addCardTitle: string;
  addCardDescription: string;
  reviewCardTitle: string;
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
  addCardTitle,
  addCardDescription,
  reviewCardTitle,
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
  const reducedMotion = useReducedMotion();
  const pl = language === 'pl';
  const steps = pl ? ['Zdjęcia i szczegóły', 'Sprawdź i opublikuj'] : ['Photos & details', 'Review & publish'];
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
        <motion.h1 variants={fadeUp} className="mb-6 text-[30px] font-bold leading-tight md:text-[38px]">
          {step === 'add' ? pageTitle : reviewTitle}
        </motion.h1>

        {step === 'add' ? (
          <Card className="border-border bg-card shadow-sm">
            <CardHeader>
              <CardTitle className="text-foreground">{addCardTitle}</CardTitle>
              <CardDescription className="text-muted-foreground">{addCardDescription}</CardDescription>
              {showNoPlatformConnectionNotice && (
                <PlatformConnectionNotice
                  title={platformConnectionNotice.title}
                  description={platformConnectionNotice.description}
                  ctaLabel={platformConnectionNotice.ctaLabel}
                />
              )}
            </CardHeader>
            <CardContent>
              <AddItemForm
                onComplete={onComplete}
                language={language}
                initialSnapshot={addItemSnapshot}
                shouldPersistDraft={shouldPersistDraft}
              />
            </CardContent>
          </Card>
        ) : (
          <Card className="border-border bg-card shadow-sm">
            <CardHeader>
              <CardTitle className="text-foreground">{reviewCardTitle}</CardTitle>
              <CardDescription className="text-muted-foreground">{reviewCardDescription}</CardDescription>
            </CardHeader>
            <CardContent>
              {generatedData && (
                <ReviewItemForm
                  initialData={generatedData}
                  mode={reviewMode}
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
