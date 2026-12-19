import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { NotificationAction } from '@/components/ui/notification-action';
import { ItemFormData, ItemImage, GeneratedItemDataWithVinted } from '@/types/item';
import ImageUploader from './ImageUploader';
import { ImportItems } from './listing-editor/intake/ImportItems';
import { MAX_INTAKE_ITEMS, type IntakeRow } from '@/lib/draft-intake';
import { Loader2, CreditCard, AlertCircle, Plus } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getTranslations, getCurrentLanguage } from '@/components/language-utils';
import { addItemFormTranslations } from '@/utils/translations/add-item-form-translations';
import { useCredits } from '@/hooks/useCredits';
import { useQueryClient } from '@tanstack/react-query';
import { usePostHog } from '@posthog/react';
import { InsufficientCreditsAlert } from '@/components/credits';
import { parseInsufficientCreditsError, parseErrorResponse } from '@/lib/api/error-handler';
import { SUPPORTED_CURRENCIES, resolveCurrency } from '@/lib/currency';
import { captureActivationEvent } from '@/lib/analytics/activation';
import {
  LISTING_EDITOR_DRAFT_SAVE_EVENT,
  persistListingEditorDraft,
  persistableImages,
  type AddItemFormSnapshot,
} from '@/lib/listing-editor-draft';

interface AddItemFormProps {
  onComplete: (generatedData: GeneratedItemDataWithVinted) => void;
  language?: string;
  initialData?: Partial<GeneratedItemDataWithVinted>;
  initialSnapshot?: AddItemFormSnapshot;
  shouldPersistDraft?: boolean;
  onAddAnother?: (snapshot: AddItemFormSnapshot, imported?: IntakeRow[]) => void;
}

interface SupportAction {
  label?: string;
  email?: string;
  subject?: string;
  body?: string;
}

class ApiRequestError extends Error {
  support?: SupportAction;

  constructor(message: string, support?: SupportAction) {
    super(message);
    this.name = 'ApiRequestError';
    this.support = support;
  }
}

const buildSupportMailtoHref = (support?: SupportAction): string | undefined => {
  const email = support?.email?.trim();
  if (!email) {
    return undefined;
  }

  const params = new URLSearchParams();
  if (support?.subject) {
    params.set('subject', support.subject);
  }
  if (support?.body) {
    params.set('body', support.body);
  }

  const query = params.toString();
  return `mailto:${email}${query ? `?${query}` : ''}`;
};

/**
 * AddItemForm now sends **only the R2 public URLs** of each uploaded image to the
 * backend, instead of re‑uploading binary data. This dramatically reduces
 * payload size and lets the server (or GPT‑4o Vision) fetch the images directly.
 */
const AddItemForm = ({
  onComplete,
  language,
  initialData,
  initialSnapshot,
  shouldPersistDraft = false,
  onAddAnother,
}: AddItemFormProps) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [images, setImages] = useState<ItemImage[]>([]);
  const [generateEnhancedImage, setGenerateEnhancedImage] = useState(false);
  const [insufficientCreditsError, setInsufficientCreditsError] = useState<{
    required: number;
    available: number;
  } | null>(null);
  const { user } = useAuth();
  const { data: credits } = useCredits();
  const queryClient = useQueryClient();
  const posthog = usePostHog();
  const t = getTranslations(addItemFormTranslations);
  const defaultCurrency = resolveCurrency(
    initialSnapshot?.currency || initialData?.currency,
    user?.language || language || getCurrentLanguage()
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ItemFormData>({
    defaultValues: {
      title: initialSnapshot?.title || initialData?.title || '',
      expected_price: initialSnapshot?.expectedPrice || initialData?.price || '',
      currency: defaultCurrency,
    },
  });
  const selectedCurrency = watch('currency') || defaultCurrency;
  const hasPendingImages = images.some(image => !image.isUploaded || image.isUploading || image.isCompressing);
  const snapshot = {
    title: watch('title') || '',
    expectedPrice: String(watch('expected_price') ?? ''),
    currency: selectedCurrency,
    images,
    generateEnhancedImage,
  };
  const hasItem = !!(images.length || snapshot.title.trim() || snapshot.expectedPrice.trim());

  useEffect(() => {
    if (initialSnapshot) {
      setImages(initialSnapshot.images);
      setGenerateEnhancedImage(initialSnapshot.generateEnhancedImage);
      reset({
        title: initialSnapshot.title,
        expected_price: initialSnapshot.expectedPrice,
        currency: resolveCurrency(initialSnapshot.currency, user?.language || language || getCurrentLanguage()),
      });
      return;
    }

    if (initialData?.images && initialData.images.length > 0) {
      setImages(initialData.images);
    }
  }, [initialData, initialSnapshot, language, reset, user?.language]);

  const persistDraft = useCallback(() => {
    if (!shouldPersistDraft) {
      return;
    }

    persistListingEditorDraft(user?.id, {
      version: 1,
      kind: 'add',
      data: {
        title: watch('title') || '',
        expectedPrice: watch('expected_price') || '',
        currency: selectedCurrency,
        images: persistableImages(images),
        generateEnhancedImage,
      },
    });
  }, [generateEnhancedImage, images, selectedCurrency, shouldPersistDraft, user?.id, watch]);

  useEffect(() => {
    if (!shouldPersistDraft) {
      return;
    }

    persistDraft();
    window.addEventListener(LISTING_EDITOR_DRAFT_SAVE_EVENT, persistDraft);
    return () => window.removeEventListener(LISTING_EDITOR_DRAFT_SAVE_EVENT, persistDraft);
  }, [persistDraft, shouldPersistDraft]);

  const onSubmit = async (data: ItemFormData) => {
    if (images.length === 0) {
      toast({
        title: t.toast.noImagesTitle,
        description: t.toast.noImagesDesc,
        variant: 'destructive',
      });
      return;
    }

    // Ensure every image has finished uploading. If any is still uploading, block submit.
    const stillUploading = images.some((img) => !img.isUploaded);
    if (stillUploading) {
      toast({
        title: t.toast.uploadInProgressTitle,
        description: t.toast.uploadInProgressDesc,
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      /**
       * Build the JSON payload - simplified to only images + optional title + optional expected_price
       * AI generates all other fields (brand, description, condition, category, size, gender)
       */
      const payload: Record<string, unknown> = {
        images: images.map((img) => img.url),
        generate_enhanced_image: generateEnhancedImage,
      };

      // Only add title and expected_price if user provided them
      if (data.title && data.title.trim()) {
        payload.title = data.title.trim();
      }
      if (data.expected_price && data.expected_price.trim()) {
        payload.expected_price = parseFloat(data.expected_price.trim());
      }
      payload.currency = resolveCurrency(data.currency, user?.language || language || getCurrentLanguage());

      const token = localStorage.getItem('flipit_token');
      const response = await fetch('/api/items/propose/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        // Parse error response for insufficient credits (402)
        const error = await parseErrorResponse(response);
        const creditsError = parseInsufficientCreditsError(error);
        
        if (creditsError) {
          setInsufficientCreditsError({
            required: creditsError.required,
            available: creditsError.available,
          });
          return; // Don't throw, let the dialog handle it
        }
        
        throw new ApiRequestError(error?.data?.detail || t.toast.errorDesc, error?.data?.support);
      }

      const generatedData = await response.json();
      queryClient.invalidateQueries({ queryKey: ['credits'] });
      captureActivationEvent(posthog, 'draft_created', {
        draft_id: generatedData.draft_id,
        image_count: images.length,
        enhanced_image_count: Array.isArray(generatedData.enhanced_images)
          ? generatedData.enhanced_images.length
          : 0,
        ai_image_enhancement_requested: generateEnhancedImage,
        currency: resolveCurrency(generatedData.currency || data.currency, user?.language || language || getCurrentLanguage()),
      });

      console.log('📦 /propose API Response:', generatedData);

      // Transform API response to match our UI representation
      const [minPrice, maxPrice] = generatedData.price_range || [];

      // Avoid duplicating images: some backends echo the same URLs back
      const existingUrls = new Set(images.map((img) => img.url));
      const aiImages: ItemImage[] = (generatedData.images || [])
        .filter((url: string) => !existingUrls.has(url))
        .map((url: string, idx: number) => ({
          id: `generated-${idx}`,
          url,
          isUploaded: true,
        }));

      // 🍌 Add enhanced images from nano banana (if available)
      const enhancedImages: ItemImage[] = (generatedData.enhanced_images || [])
        .map((url: string, idx: number) => ({
          id: `enhanced-${idx}`,
          url,
          isUploaded: true,
          enhanced: true, // Flag for UI display
        }));

      if (enhancedImages.length > 0) {
        console.log('🎨 Enhanced images received:', enhancedImages);
      }

      const transformedData: GeneratedItemDataWithVinted = {
        // All fields from AI (user only provided title and expected_price)
        title: generatedData.title || data.title || '',
        description: generatedData.description || '',
        brand: generatedData.brand || '',
        condition: generatedData.condition || '',
        category: generatedData.category || '',
        price: generatedData.price?.toString() || data.expected_price || '',
        currency: resolveCurrency(generatedData.currency || data.currency, user?.language || language || getCurrentLanguage()),
        catalog_path: generatedData.catalog_path,
        size: generatedData.size,
        draft_id: generatedData.draft_id,
        gender: generatedData.gender,
        priceRange: {
          min: minPrice?.toString() || '',
          max: maxPrice?.toString() || '',
        },
        images: [...enhancedImages, ...images, ...aiImages], // Enhanced images first for better visibility
        marketplace_attributes: generatedData.marketplace_attributes,
        // Include AI-generated metadata
        brand_id: generatedData.brand_id,
        brand_title: generatedData.brand_title,
        brand_confidence: generatedData.brand_confidence,
        model_id: generatedData.model_id,
        package_size_id: generatedData.package_size_id,
        package_size: generatedData.package_size,
        // 🍌 Pass enhanced_images separately for display logic
        enhanced_images: generatedData.enhanced_images,
      };

      console.log('✅ Transformed data for review form:', transformedData);

      onComplete(transformedData);
    } catch (error) {
      console.error('Error generating item data:', error);
      const support = error instanceof ApiRequestError ? error.support : undefined;
      const supportHref = buildSupportMailtoHref(support);
      const supportLabel = support?.label || t.toast.contactSupport;
      toast({
        title: t.toast.errorTitle,
        description: error instanceof Error && error.message ? error.message : t.toast.errorDesc,
        variant: 'destructive',
        action: supportHref ? (
          <NotificationAction
            altText={supportLabel}
            onClick={() => {
              window.location.href = supportHref;
            }}
          >
            {supportLabel}
          </NotificationAction>
        ) : undefined,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid items-start gap-5 md:grid-cols-2">
      {/* Images - REQUIRED */}
      <div className="min-w-0 rounded-lg bg-preview p-4 text-inverse sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-medium">{t.sections.uploadImages}</h3>
          {onAddAnother && <ImportItems language={language || 'en'} currency={selectedCurrency} limit={MAX_INTAKE_ITEMS - Number(hasItem)}
            disabled={isSubmitting || hasPendingImages} onImport={rows => onAddAnother(snapshot, rows)} />}
        </div>
        <ImageUploader
          images={images}
          onChange={setImages}
          isDisabled={isSubmitting}
          compactGallery
          language={language || user?.language}
        />
        {images.length === 0 && <p className="text-sm text-inverse/80 mt-2">
          {t.toast.noImagesDesc}
        </p>}
      </div>

      {/* Optional user inputs - title and expected price only */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground">{t.sections.optionalDetails}</h3>
        <p className="text-sm text-muted-foreground">
          {t.sections.helperText}
        </p>

        <div className="space-y-4">
          <div>
            <Label htmlFor="title" className="text-foreground">
              {t.labels.title} <span className="text-muted-foreground text-xs">({t.labels.optional})</span>
            </Label>
            <Input 
              id="title" 
              placeholder={t.placeholders.title}
              {...register('title')} 
              disabled={isSubmitting} 
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_160px]">
            <div>
              <Label htmlFor="expected_price" className="text-foreground">
                {t.labels.expectedPrice} <span className="text-muted-foreground text-xs">({t.labels.optional})</span>
              </Label>
              <Input
                id="expected_price"
                type="number"
                step="0.01"
                min="0"
                placeholder={t.placeholders.expectedPrice.replace('{currency}', selectedCurrency)}
                {...register('expected_price')}
                disabled={isSubmitting}
              />
            </div>

            <div>
              <Label htmlFor="currency" className="text-foreground">
                {t.labels.currency}
              </Label>
              <Select
                value={selectedCurrency}
                onValueChange={(value) => setValue('currency', value)}
                disabled={isSubmitting}
              >
                <SelectTrigger id="currency" className="bg-input border-control text-foreground">
                  <SelectValue placeholder={defaultCurrency} />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border text-foreground">
                  {SUPPORTED_CURRENCIES.map((currency) => (
                    <SelectItem key={currency} value={currency}>
                      {currency}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 p-4 bg-muted rounded-lg border border-border">
            <div className="flex-1">
              <Label htmlFor="enhance-toggle" className="text-foreground cursor-pointer flex flex-wrap items-center gap-x-2">
                {t.imageEnhancement.label}
                <span className="text-xs font-normal text-clay flex items-center gap-1">
                  <CreditCard className="h-3 w-3" />
                  {t.imageEnhancement.oneCredit}
                </span>
              </Label>
              <p className="text-xs text-muted-foreground mt-1">
                {t.imageEnhancement.description}
              </p>
            </div>
            <Switch
              id="enhance-toggle"
              checked={generateEnhancedImage}
              onCheckedChange={(checked) => {
                // Only allow enabling if user has image credits
                if (checked && credits && credits.image_remaining !== null && credits.image_remaining < 1) {
                  return; // Don't allow toggle on
                }
                setGenerateEnhancedImage(checked);
              }}
              disabled={isSubmitting || (!generateEnhancedImage && credits && credits.image_remaining !== null && credits.image_remaining < 1)}
            />
          </div>
          
          {/* Credits warning */}
          {credits && credits.image_remaining !== null && credits.image_remaining < 1 && (
            <div className="flex items-start gap-2 p-3 bg-error-surface border border-destructive/40 rounded-lg">
              <AlertCircle className="h-4 w-4 text-destructive mt-0.5 flex-shrink-0" />
              <div className="text-sm">
                <p className="text-destructive font-medium">{t.imageEnhancement.unavailableTitle}</p>
                <p className="text-foreground text-xs mt-1">
                  {t.imageEnhancement.unavailableDescription(credits.image_remaining)}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {isSubmitting && (
        <div role="status" className="md:col-span-2 flex items-start gap-3 rounded-lg border border-border bg-muted p-4">
          <Loader2 className="mt-0.5 size-5 shrink-0 text-clay motion-safe:animate-spin" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">{t.buttons.preparingTitle}</p>
            <p className="text-sm text-muted-foreground">{t.buttons.preparingDescription}</p>
          </div>
        </div>
      )}
      <div className="md:col-span-2 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
        {onAddAnother && <Button
          type="button"
          variant="secondary"
          className="min-h-11"
          disabled={isSubmitting || hasPendingImages}
          onClick={() => onAddAnother(snapshot)}
        >
          <Plus className="h-4 w-4" />
          {t.buttons.addAnother}
        </Button>}
        <Button
          type="submit"
          disabled={
            isSubmitting ||
            images.length === 0 ||
            hasPendingImages ||
            (generateEnhancedImage && credits && credits.image_remaining !== null && credits.image_remaining < 1)
          }
          className="min-h-11 sm:min-w-40"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> {t.buttons.generating}
            </>
          ) : generateEnhancedImage && credits && credits.image_remaining !== null && credits.image_remaining < 1 ? (
            <>
              <CreditCard className="mr-2 h-4 w-4" /> {t.buttons.noImageCredits}
            </>
          ) : (
            t.buttons.continue
          )}
        </Button>
      </div>
      {hasPendingImages && <p role="status" className="text-sm text-muted-foreground">{
        images.some(image => image.isUploading || image.isCompressing)
          ? t.toast.uploadInProgressDesc
          : t.toast.retryUploadDesc
      }</p>}
      
      {/* Insufficient Credits Dialog */}
      <InsufficientCreditsAlert
        open={!!insufficientCreditsError}
        onOpenChange={(open) => !open && setInsufficientCreditsError(null)}
        required={insufficientCreditsError?.required || 1}
        available={insufficientCreditsError?.available || 0}
      />
    </form>
  );
};

export default AddItemForm;
