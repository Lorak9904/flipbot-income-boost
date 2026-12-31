import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { 
  GeneratedItemData, 
  GeneratedItemDataWithVinted, 
  ItemImage, 
  MarketplaceAttributeField,
  MarketplaceAttributes,
  MarketplaceAttributeValue,
  Platform, 
  PlatformDynamicAttributeValue,
  PlatformFieldOverrides,
  PlatformOverrides,
  PublishItemResult,
} from '@/types/item';
import { useToast } from '@/hooks/use-toast';
import { DraftPriceCheck } from '@/components/price-checker/DraftPriceCheck';
import { AddItemButton, BackButtonGhost, SecondaryAction } from '@/components/ui/button-presets';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import ImageUploader from './ImageUploader';
import MarketplaceAttributesPanel from './MarketplaceAttributesPanel';
import PlatformOverrideCard from './PlatformOverrideCard';
import PlatformCategoryBooks from './PlatformCategoryBooks';
import PlatformFieldOverridesSection from './PlatformFieldOverridesSection';
import OlxLocationFields, {
  type OlxDistrictRequirementState,
} from './review-item/OlxLocationFields';
import { Loader2, CreditCard, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getLocalizedPathForCurrentLanguage } from './language-utils';
import { usePostHog } from '@posthog/react';
import { reviewItemFormTranslations } from '@/utils/translations/review-item-form-translations';
import { useCredits } from '@/hooks/useCredits';
import { useAuth } from '@/contexts/AuthContext';
import { AllegroSellerSetup } from './review-item/AllegroSellerSetup';
import { missingPolicies } from '@/lib/allegro-seller-policies';
import { getAllegroSellerSettings } from '@/lib/api/allegro';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { InsufficientCreditsAlert } from '@/components/credits';
import { parseInsufficientCreditsError, parseErrorResponse } from '@/lib/api/error-handler';
import type { ReviewItemFormMode } from './review-item-form-mode';
import type { PlatformHealthResponse } from '@/lib/api/platform-health';
import {
  getDefaultSelectedPlatforms,
  getPlatformSelectionOptions,
  isPublishMode,
} from './review-item-form-mode';
import { submitEditDraft } from './review-item/submit-edit';
import { supplierPriceWarning, updateSavedIntakeRow, type IntakeRow } from '@/lib/draft-intake';
import { toReviewFormData } from '@/lib/items/review-form-adapter';
import { getVintedCategoryAttributes } from '@/lib/api/vinted';
import type { AllegroProductSearchResult } from '@/lib/api/allegro';
import { SUPPORTED_CURRENCIES, formatMoney, resolveCurrency } from '@/lib/currency';
import { enhanceItemImages, syncPlatformListings, type RegeneratableItemField } from '@/lib/api/items';
import {
  baseMarketplaceReadiness,
  countMissingRequiredFields,
  hasRequirementValue,
  type MarketplaceRequirementReadiness,
  vintedStatusIdForCondition,
} from '@/components/review-item/marketplace-requirements';
import { AiFieldRegenerationControl } from '@/components/listing-editor/AiFieldRegenerationControl';
import {
  captureActivationEvent,
  captureFirstLiveListingCreated,
} from '@/lib/analytics/activation';
import {
  clearListingEditorDraft,
  LISTING_EDITOR_DRAFT_SAVE_EVENT,
  persistListingEditorDraft,
  persistableImages,
  type ReviewItemFormSnapshot,
} from '@/lib/listing-editor-draft';
import { formatCountryLabel } from '@/lib/country-label';
import { Badge } from '@/components/ui/badge';
import {
  canUseMarketplaceCapability,
  getMarketplaceCapability,
  type MarketplaceCapabilities,
} from '@/lib/api/platform-capabilities';
import { capabilityStatusLabel, getPlatformCapabilityCopy } from './platform-capability-translations';
import { isProvenPublishSuccess } from '@/lib/facebook-publish-result';
import { ALL_PLATFORMS } from '@/lib/platforms';
import { notify } from '@/lib/notifications';
import { EnhancementPreview } from './review-item/EnhancementPreview';
import { PublishOutcome, type PublishingOutcome } from './review-item/PublishOutcome';
import { isVintedVerificationRequired } from '@/lib/vinted-publish-result';

interface ReviewItemFormProps {
  initialData: GeneratedItemDataWithVinted;
  mode: ReviewItemFormMode;
  batchRow?: IntakeRow;
  connectedPlatforms: Record<Platform, boolean>;
  platformHealth?: PlatformHealthResponse['platforms'] | null;
  capabilities?: MarketplaceCapabilities | null;
  capabilitiesFailed?: boolean;
  onBack: () => void;
  language?: string;
  editItemId?: string;
  publishedPlatforms?: Platform[];
  publishPlatform?: Platform;
  initialSnapshot?: ReviewItemFormSnapshot;
  shouldPersistDraft?: boolean;
}

const formatAllegroProductCategoryPath = (product: AllegroProductSearchResult): string => {
  const path = product.category?.path?.map((row) => row.name).filter(Boolean).join(' > ');
  return path || product.category?.id || '';
};

const imageUrl = (image: ItemImage): string => image.url || image.preview || '';

function focusPublishingResult() {
  window.requestAnimationFrame(() => {
    const heading = document.getElementById('publish-outcome-title');
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
  });
}

const ReviewItemForm = ({
  initialData,
  mode,
  batchRow,
  connectedPlatforms,
  platformHealth,
  capabilities,
  capabilitiesFailed = false,
  onBack,
  language,
  editItemId,
  publishedPlatforms = [],
  publishPlatform,
  initialSnapshot,
  shouldPersistDraft = false,
}: ReviewItemFormProps) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionInFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [reviewSection, setReviewSection] = useState("review-details-heading");
  const [priceInvalid, setPriceInvalid] = useState(false);
  const [reviewingPriceFor, setReviewingPriceFor] = useState<Platform | null>(null);
  const [resultItemId, setResultItemId] = useState(initialData.draft_id || editItemId);
  const [publishConfirmationOpen, setPublishConfirmationOpen] = useState(false);
  const [submitIntent, setSubmitIntent] = useState<'save' | 'saveAndUpdate' | 'publish' | null>(null);
  const [regeneratingField, setRegeneratingField] = useState<RegeneratableItemField | null>(null);
  const [enhancementPreview, setEnhancementPreview] = useState<{ photoId: string; original: string; enhanced: string }>();
  const [enhancingImageId, setEnhancingImageId] = useState<string | null>(null);
  const [insufficientCreditsError, setInsufficientCreditsError] = useState<{
    required: number;
    available: number;
  } | null>(null);
  const isPublishingMode = isPublishMode(mode);
  const interfaceLanguage = language === 'pl' ? 'pl' : 'en';
  const restoredData = initialSnapshot?.data || initialData;
  const defaultCurrency = resolveCurrency(restoredData.currency, language);
  // Ensure draft_id is preserved in state
  const [data, setData] = useState<GeneratedItemData & { draft_id?: string }>(() => ({
    ...restoredData,
    currency: defaultCurrency,
  }));
  const intake = initialSnapshot?.intake ?? batchRow;
  const editingIntakeDraft = !!intake && mode === 'edit' && publishedPlatforms.length === 0;
  const emptyDraft = editingIntakeDraft && !data.images.length && !data.title.trim()
    && !data.description.trim() && !intake.sku?.trim();
  const incompletePhotos = data.images.some(photo => !photo.isUploaded || photo.isUploading
    || photo.isCompressing || !photo.url || photo.url.startsWith('blob:'));
  const cannotSubmit = isSubmitting || !!regeneratingField || !!enhancingImageId || incompletePhotos || emptyDraft;
  const missingPublishPhoto = isPublishingMode && !data.images.length;
  const navigate = useNavigate();
  const posthog = usePostHog();
  const { user } = useAuth();
  const { data: credits } = useCredits();
  const queryClient = useQueryClient();
  const t = reviewItemFormTranslations[interfaceLanguage];
  const pendingMessages: Partial<Record<Platform, string>> = {
    olx: t.toast.olxPublicationPending,
    etsy: t.toast.etsyPublicationPending,
    allegro: t.toast.allegroPublicationPending,
  };
  const [publishOutcomes, setPublishOutcomes] = useState<Partial<Record<Platform, PublishingOutcome>>>(() => {
    if (!isPublishingMode) return {};
    return Object.fromEntries((data.pendingPlatforms || []).map(platform => [
      platform, { status: 'unconfirmed', message: pendingMessages[platform], retryable: false },
    ]));
  });
  const rememberPending = (platforms: Platform[]) => {
    if (!platforms.length) return;
    setData(current => ({
      ...current,
      pendingPlatforms: [...new Set([...(current.pendingPlatforms || []), ...platforms])],
    }));
  };
  const capabilityCopy = getPlatformCapabilityCopy(interfaceLanguage);

  const savedOverrides = initialSnapshot?.platformOverrides || initialData.platform_listing_overrides;
  const platformSelectionOptions = useMemo(
    () =>
      getPlatformSelectionOptions({
        mode,
        connectedPlatforms,
        publishedPlatforms,
        capabilities,
      }),
    [mode, connectedPlatforms, publishedPlatforms, capabilities]
  );
  const defaultSelectedPlatforms = useMemo(
    () => {
      const base = getDefaultSelectedPlatforms(mode, platformSelectionOptions, publishPlatform);
      if (!isPublishingMode) {
        const savedSelection = savedOverrides?._selected_platforms;
        if (Array.isArray(savedSelection)) {
          return base.filter(platform => savedSelection.includes(platform));
        }
        // Older drafts only have platform flags or marketplace-specific fields.
        if (publishedPlatforms.length) return base.filter(platform => publishedPlatforms.includes(platform));
        const configured = base.filter(platform => savedOverrides?.[platform]);
        if (configured.length) return configured;
        return base;
      }
      return base.filter((platform) => connectedPlatforms[platform]);
    },
    [mode, platformSelectionOptions, publishPlatform, isPublishingMode, connectedPlatforms, savedOverrides, publishedPlatforms]
  );
  const [requestedPlatforms, setSelectedPlatforms] = useState<Platform[]>(
    () => initialSnapshot?.selectedPlatforms || defaultSelectedPlatforms
  );
  const selectedPlatforms = useMemo(() => requestedPlatforms.filter(platform =>
    !publishOutcomes[platform] || publishOutcomes[platform]?.retryable || reviewingPriceFor === platform
  ), [requestedPlatforms, publishOutcomes, reviewingPriceFor]);
  const capabilitySelectionInitialized = useRef(mode === 'edit' || !!initialSnapshot || !!capabilities);

  useEffect(() => {
    if (!capabilities || capabilitySelectionInitialized.current) {
      return;
    }
    setSelectedPlatforms(defaultSelectedPlatforms);
    capabilitySelectionInitialized.current = true;
  }, [capabilities, defaultSelectedPlatforms]);

  useEffect(() => {
    if (!capabilities || !isPublishingMode) {
      return;
    }
    setSelectedPlatforms((current) =>
      current.filter((platform) => canUseMarketplaceCapability(capabilities, platform, 'publish'))
    );
  }, [capabilities, isPublishingMode]);

  const requiredPublishCredits = isPublishingMode && selectedPlatforms.length > 0 ? 1 : 0;
  const hasInsufficientPublishCredits =
    isPublishingMode &&
    requiredPublishCredits > 0 &&
    !!credits &&
    credits.publish_remaining !== null &&
    credits.publish_remaining < requiredPublishCredits;
  const publishedMarketplaceUpdatePlatforms = useMemo(
    () => ALL_PLATFORMS.filter(
      (platform) =>
        publishedPlatforms.includes(platform) &&
        (isPublishingMode || selectedPlatforms.includes(platform)) &&
        canUseMarketplaceCapability(capabilities, platform, 'update')
    ),
    [capabilities, publishedPlatforms, isPublishingMode, selectedPlatforms]
  );
  const canSaveAndUpdateMarketplaces = !!editItemId && publishedMarketplaceUpdatePlatforms.length > 0;
  const saveAndUpdateLabel =
    publishedMarketplaceUpdatePlatforms.length === 1
      ? t.buttons.saveAndUpdateMarketplace.replace(
          '{platform}',
          t.platforms[publishedMarketplaceUpdatePlatforms[0]]
        )
      : t.buttons.saveAndUpdateMarketplaces;
  const showPlatformPreparation =
    platformSelectionOptions.length > 0 ||
    (isPublishingMode && (capabilitiesFailed || !!capabilities));
  const isSaving = isSubmitting && submitIntent === 'save';
  const isSavingAndUpdating = isSubmitting && submitIntent === 'saveAndUpdate';
  const isPublishing = isSubmitting && submitIntent === 'publish';
  const isEnhancingImage = Boolean(enhancingImageId);
  
  const [marketplaceAttributes, setMarketplaceAttributes] = useState<MarketplaceAttributes>(
    initialSnapshot?.marketplaceAttributes || initialData.marketplace_attributes || {}
  );
  const [loadingMarketplaceAttributes, setLoadingMarketplaceAttributes] = useState<
    Partial<Record<Platform, boolean>>
  >({});
  const [marketplaceAttributeErrors, setMarketplaceAttributeErrors] = useState<
    Partial<Record<Platform, boolean>>
  >({});
  const loadedVintedRequirementKey = useRef<string | null>(null);
  const loadingVintedRequirementKey = useRef<string | null>(null);
  const [dynamicRequirementReadiness, setDynamicRequirementReadiness] = useState<
    Partial<Record<Platform, MarketplaceRequirementReadiness>>
  >({});
  const [activeRequirementPlatform, setActiveRequirementPlatform] = useState<Platform | null>(
    () => initialSnapshot?.selectedPlatforms?.[0] || defaultSelectedPlatforms[0] || null
  );
  const [platformOverrides, setPlatformOverrides] = useState<PlatformOverrides>(() => {
    const overrides = savedOverrides;
    if (!overrides || typeof overrides !== 'object') {
      return {};
    }
    return {
      ...overrides,
      olx: overrides.olx ? { ...overrides.olx } : undefined,
      vinted: overrides.vinted ? { ...overrides.vinted } : undefined,
      ebay: overrides.ebay ? { ...overrides.ebay } : undefined,
      allegro: overrides.allegro ? { ...overrides.allegro } : undefined,
      etsy: overrides.etsy ? { ...overrides.etsy } : undefined,
    };
  });
  const checkAllegro = isPublishingMode && selectedPlatforms.includes('allegro');
  const allegroMarket = platformOverrides.allegro?.marketplace_id?.toString().trim() || 'allegro-pl';
  const sellerSettings = useQuery({
    queryKey: ['allegro-seller-settings', user?.id, allegroMarket],
    queryFn: () => getAllegroSellerSettings(allegroMarket),
    enabled: checkAllegro,
    retry: false,
    refetchOnWindowFocus: 'always',
  });
  const allegroBlocked = checkAllegro && (
    sellerSettings.isError || !sellerSettings.data || missingPolicies(sellerSettings.data).length > 0
  );
  const [olxDistrictRequirement, setOlxDistrictRequirement] =
    useState<OlxDistrictRequirementState>('idle');
  const [pendingOlxCountryCode, setPendingOlxCountryCode] = useState<string | null>(null);

  const persistDraft = useCallback(() => {
    if (!shouldPersistDraft) {
      return;
    }

    persistListingEditorDraft(user?.id, {
      version: 1,
      kind: 'review',
      data: {
        data: {
          ...data,
          images: persistableImages(data.images),
        },
        selectedPlatforms,
        intake: initialSnapshot?.intake,
        marketplaceAttributes,
        platformOverrides,
        editItemId,
        publishedPlatforms,
      },
    });
  }, [
    data,
    editItemId,
    initialSnapshot?.intake,
    marketplaceAttributes,
    platformOverrides,
    publishedPlatforms,
    selectedPlatforms,
    shouldPersistDraft,
    user?.id,
  ]);

  useEffect(() => {
    if (!shouldPersistDraft) {
      return;
    }

    persistDraft();
    window.addEventListener(LISTING_EDITOR_DRAFT_SAVE_EVENT, persistDraft);
    return () => window.removeEventListener(LISTING_EDITOR_DRAFT_SAVE_EVENT, persistDraft);
  }, [persistDraft, shouldPersistDraft]);

  const navigateAfterCompletion = (target: string, delay: number) => {
    if (!mounted.current) return;
    clearListingEditorDraft(user?.id);
    window.setTimeout(() => { if (mounted.current) navigate(target); }, delay);
  };
  const olxConnectedAccounts = useMemo(
    () =>
      (platformHealth?.olx?.accounts || []).filter(
        (account) =>
          !!account.country_code &&
          (account.connected || account.stored) &&
          account.status !== 'expired' &&
          account.status !== 'invalid'
      ),
    [platformHealth]
  );
  const defaultOlxAccount = useMemo(
    () => olxConnectedAccounts.find((account) => account.is_default) || olxConnectedAccounts[0],
    [olxConnectedAccounts]
  );
  const selectedOlxCountryCode = useMemo(
    () =>
      String(
        platformOverrides.olx?.country_code ||
          platformOverrides.olx?.country ||
          defaultOlxAccount?.country_code ||
          'PL'
      ).toUpperCase(),
    [defaultOlxAccount?.country_code, platformOverrides.olx?.country, platformOverrides.olx?.country_code]
  );
  const selectedOlxAccount = useMemo(
    () =>
      olxConnectedAccounts.find(
        (account) => String(account.country_code).toUpperCase() === selectedOlxCountryCode
      ),
    [olxConnectedAccounts, selectedOlxCountryCode]
  );
  const shouldSelectOlxCountry =
    olxConnectedAccounts.length > 1 ||
    (olxConnectedAccounts.length === 1 && !selectedOlxAccount);
  const isDefaultOlxCountry =
    String(defaultOlxAccount?.country_code).toUpperCase() === selectedOlxCountryCode;
  const selectedOlxCountryLabel = formatCountryLabel(
    selectedOlxAccount || { country_code: selectedOlxCountryCode },
    interfaceLanguage,
    selectedOlxCountryCode
  );
  const hasOlxCountrySpecificData = useMemo(() => {
    const olxOverrides = platformOverrides.olx;
    if (!olxOverrides) {
      return false;
    }

    const hasCategory =
      olxOverrides.category_id !== undefined &&
      olxOverrides.category_id !== null &&
      String(olxOverrides.category_id).trim() !== '';
    const hasCategoryPath = Boolean(olxOverrides.category_path?.trim());
    const hasAttributes = Boolean(
      olxOverrides.attributes && Object.keys(olxOverrides.attributes).length > 0
    );
    const hasLocation = Boolean(olxOverrides.location?.city_id);
    const hasDelivery = Boolean(olxOverrides.ad_delivery?.delivery_package_ids?.length);

    return hasCategory || hasCategoryPath || hasAttributes || hasLocation || hasDelivery;
  }, [platformOverrides.olx]);
  
  // Keep selected platforms aligned with available options and mode defaults.
  useEffect(() => {
    setSelectedPlatforms((previous) => {
      const validSelection = previous.filter((platform) =>
        platformSelectionOptions.includes(platform)
      );

      if (mode === 'republish') {
        return defaultSelectedPlatforms;
      }
      if (mode === 'edit' && previous.length === 0) return previous;
      if (validSelection.length > 0) {
        return validSelection;
      }
      return defaultSelectedPlatforms;
    });
  }, [mode, platformSelectionOptions, defaultSelectedPlatforms]);

  useEffect(() => {
    setActiveRequirementPlatform((current) => {
      if (current && selectedPlatforms.includes(current)) {
        return current;
      }
      return selectedPlatforms[0] || null;
    });
  }, [selectedPlatforms]);

  const handleDynamicRequirementsChange = useCallback(
    (
      platform: 'olx' | 'ebay' | 'allegro' | 'etsy',
      nextReadiness: MarketplaceRequirementReadiness
    ) => {
      setDynamicRequirementReadiness((previous) => {
        const previousReadiness = previous[platform];
        if (
          previousReadiness?.state === nextReadiness.state &&
          previousReadiness?.missingCount === nextReadiness.missingCount
        ) {
          return previous;
        }
        return { ...previous, [platform]: nextReadiness };
      });
    },
    []
  );

  const handleOlxLocationChange = useCallback(
    (location: NonNullable<PlatformOverrides['olx']>['location']) => {
      setPlatformOverrides((previous) => ({
        ...previous,
        olx: { ...(previous.olx || {}), location },
      }));
    },
    []
  );

  const missingOlxLocationFields = useMemo(() => {
    const location = platformOverrides.olx?.location;
    return [
      !location?.city_id ? t.marketplaceRequirements.olxCity : null,
      location?.city_id &&
      olxDistrictRequirement === 'required' &&
      !location.district_id
        ? t.marketplaceRequirements.olxDistrict
        : null,
    ].filter((field): field is string => Boolean(field));
  }, [
    olxDistrictRequirement,
    platformOverrides.olx?.location,
    t.marketplaceRequirements.olxCity,
    t.marketplaceRequirements.olxDistrict,
  ]);

  const marketplaceReadiness = useMemo(() => {
    const readiness: Partial<Record<Platform, MarketplaceRequirementReadiness>> = {};

    for (const platform of selectedPlatforms) {
      const base = baseMarketplaceReadiness(platform, platformOverrides, connectedPlatforms[platform]);
      if (platform === 'olx') {
        if (base.state === 'needs_category' || base.state === 'unavailable') {
          readiness.olx = base;
          continue;
        }

        const dynamic = dynamicRequirementReadiness.olx;
        if (dynamic?.state === 'unavailable') {
          readiness.olx = dynamic;
          continue;
        }
        if (olxDistrictRequirement === 'unavailable') {
          readiness.olx = { state: 'unavailable' };
          continue;
        }
        if (
          platformOverrides.olx?.location?.city_id &&
          (olxDistrictRequirement === 'idle' || olxDistrictRequirement === 'loading')
        ) {
          readiness.olx = { state: 'checking' };
          continue;
        }

        const missingCount =
          missingOlxLocationFields.length +
          (dynamic?.state === 'needs_attributes' ? dynamic.missingCount || 0 : 0);
        readiness.olx = missingCount
          ? { state: 'needs_attributes', missingCount }
          : dynamic || base;
        continue;
      }
      if (platform !== 'vinted') {
        readiness[platform] = dynamicRequirementReadiness[platform] || base;
        continue;
      }

      if (base.state === 'needs_category' || base.state === 'unavailable') {
        readiness.vinted = base;
        continue;
      }
      if (loadingMarketplaceAttributes.vinted) {
        readiness.vinted = { state: 'checking' };
        continue;
      }
      if (marketplaceAttributeErrors.vinted) {
        readiness.vinted = { state: 'unavailable' };
        continue;
      }

      const vintedState = marketplaceAttributes.vinted;
      const missingCount = countMissingRequiredFields(
        vintedState?.fields || [],
        vintedState?.values || {}
      );
      readiness.vinted = {
        state: missingCount ? 'needs_attributes' : 'ready',
        missingCount,
      };
    }

    return readiness;
  }, [
    connectedPlatforms,
    dynamicRequirementReadiness,
    loadingMarketplaceAttributes.vinted,
    marketplaceAttributeErrors.vinted,
    marketplaceAttributes.vinted,
    missingOlxLocationFields,
    olxDistrictRequirement,
    platformOverrides,
    selectedPlatforms,
  ]);
  
  const clearPriceReview = () => {
    if (!reviewingPriceFor) return;
    setPublishOutcomes(current => {
      const next = { ...current };
      delete next[reviewingPriceFor];
      return next;
    });
    setReviewingPriceFor(null);
  };

  // Keep the draft identity when editing the shared fields.
  const updateField = <K extends keyof GeneratedItemData>(field: K, value: GeneratedItemData[K]) => {
    setData(prev => ({ ...prev, [field]: value, draft_id: prev.draft_id }));
    const reviewField = publishOutcomes.ebay?.reviewField;
    if (reviewingPriceFor === 'ebay' && reviewField && field === reviewField &&
        platformOverrides.ebay?.field_overrides?.[reviewField] == null && data[field] !== value) {
      clearPriceReview();
    }
  };

  const handleEnhanceImage = async (image: ItemImage) => {
    const itemId = editItemId || data.draft_id;
    const sourceImageUrl = imageUrl(image);
    if (!itemId || !sourceImageUrl || isEnhancingImage) {
      return;
    }

    if (credits?.image_remaining !== null && credits?.image_remaining !== undefined && credits.image_remaining < 1) {
      setInsufficientCreditsError({ required: 1, available: credits.image_remaining });
      return;
    }

    setEnhancingImageId(image.id);

    try {
      const result = await enhanceItemImages(itemId, undefined, sourceImageUrl, { previewOnly: true });
      queryClient.invalidateQueries({ queryKey: ['credits'] });
      const enhanced = result.enhanced_images[0];
      if (!enhanced || enhanced === sourceImageUrl) throw new Error(t.ai.imageEnhancementErrorDescription);
      setEnhancementPreview({ photoId: image.id, original: sourceImageUrl, enhanced });
    } catch (error) {
      toast({
        title: t.ai.imageEnhancementErrorTitle,
        description: error instanceof Error ? error.message : t.ai.imageEnhancementErrorDescription,
        variant: 'destructive',
      });
    } finally {
      setEnhancingImageId(null);
    }
  };

  const fieldIsRegenerating = (field: RegeneratableItemField) => regeneratingField === field;

  const applyRegeneratedField = (field: RegeneratableItemField, value: string) => {
    if (field === 'title') updateField('title', value);
    else updateField('description', value);
  };

  const regenerationContext = useMemo(
    () => ({
      title: data.title,
      description: data.description,
      brand: data.brand,
      condition: data.condition,
      category: data.category,
      size: data.size,
      price: data.price,
      currency: resolveCurrency(data.currency, language),
      catalog_path: data.catalog_path,
    }),
    [
      data.title,
      data.description,
      data.brand,
      data.condition,
      data.category,
      data.size,
      data.price,
      data.currency,
      data.catalog_path,
      language,
    ]
  );

  const renderAiFieldLabel = (
    field: RegeneratableItemField,
    htmlFor: string,
    label: string
  ) => (
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
        {label}
      </Label>
      <AiFieldRegenerationControl
        itemId={editItemId || data.draft_id}
        field={field}
        fieldLabel={label}
        language={language}
        context={regenerationContext}
        disabled={isSubmitting || (!!regeneratingField && !fieldIsRegenerating(field))}
        onLoadingChange={(loading) => setRegeneratingField(loading ? field : null)}
        onRegenerated={(value) => applyRegeneratedField(field, value)}
      />
    </div>
  );

  const renderPlainFieldLabel = (htmlFor: string, label: string) => (
    <Label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
      {label}
    </Label>
  );
  
  const handlePlatformToggle = (platform: Platform) => {
    if (isPublishingMode && (!connectedPlatforms[platform] || (publishOutcomes[platform] && !publishOutcomes[platform]?.retryable && reviewingPriceFor !== platform))) {
      return;
    }

    setSelectedPlatforms(prev => 
      prev.includes(platform)
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    );
  };
  
  const handleMarketplaceAttributeChange = (
    platform: Platform,
    field: MarketplaceAttributeField,
    value: MarketplaceAttributeValue
  ) => {
    setMarketplaceAttributes(prev => {
      const current = prev[platform] || {
        platform,
        category_id: platform === 'vinted' ? platformOverrides.vinted?.catalog_id : undefined,
        fields: [],
        values: {},
      };
      return {
        ...prev,
        [platform]: {
          ...current,
          values: {
            ...current.values,
            [field.key]: value,
          },
        },
      };
    });
  };

  const focusMarketplaceRequirement = (platform: Platform, fieldKey?: string) => {
    setActiveRequirementPlatform(platform);
    window.requestAnimationFrame(() => {
      document.getElementById('marketplace-requirements')?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        block: 'start',
      });
      if (fieldKey) {
        window.requestAnimationFrame(() => {
          const fieldId = `${platform}-attr-${fieldKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
          document.getElementById(fieldId)?.focus();
        });
      }
    });
  };

  const updatePlatformOverride = (
    platform: 'olx' | 'vinted' | 'ebay' | 'allegro' | 'etsy',
    field: string,
    value: string
  ) => {
    setPlatformOverrides(prev => {
      const existing = prev[platform];
      const existingOverrides =
        existing && typeof existing === 'object' ? (existing as Record<string, unknown>) : {};
      const nextOverrides: Record<string, unknown> = {
        ...existingOverrides,
        [field]: value,
      };

      if (
        (platform === 'ebay' || platform === 'etsy') &&
        (field === 'category_id' || field === 'taxonomy_id' || field === 'marketplace_id') &&
        String(existingOverrides[field] || '') !== value
      ) {
        delete nextOverrides.attributes;
      }

      return {
        ...prev,
        [platform]: nextOverrides,
      };
    });
  };

  const loadVintedRequirements = useCallback(
    async (catalogId: string | number, preserveValues: boolean) => {
      const requirementKey = `${catalogId}:${language === 'pl' ? 'pl' : 'en'}`;
      if (
        loadedVintedRequirementKey.current === requirementKey ||
        loadingVintedRequirementKey.current === requirementKey
      ) {
        return;
      }
      loadingVintedRequirementKey.current = requirementKey;
      setLoadingMarketplaceAttributes(prev => ({ ...prev, vinted: true }));
    setMarketplaceAttributeErrors((prev) => ({ ...prev, vinted: false }));
    setMarketplaceAttributes(prev => ({
      ...prev,
      vinted: {
        platform: 'vinted',
        category_id: catalogId,
        fields: [],
        values: preserveValues ? prev.vinted?.values || {} : {},
      },
    }));

    try {
      const state = await getVintedCategoryAttributes(catalogId, language);
      setMarketplaceAttributes(prev => ({
        ...prev,
        vinted: (() => {
          const values = preserveValues ? { ...(prev.vinted?.values || {}) } : {};
          const conditionField = state.fields.find((field) => field.native_code === 'status_id');
          const suggestedStatusId = vintedStatusIdForCondition(data.condition);

          if (
            conditionField &&
            !hasRequirementValue(values[conditionField.key]) &&
            suggestedStatusId !== undefined &&
            conditionField.options?.some((option) => Number(option.value) === suggestedStatusId)
          ) {
            values[conditionField.key] = {
              native_code: conditionField.native_code,
              native_id: conditionField.native_id,
              value_id: suggestedStatusId,
            };
          }

          return {
            ...state,
            category_id: state.category_id ?? catalogId,
            values,
          };
        })(),
      }));
      loadedVintedRequirementKey.current = requirementKey;
    } catch (error) {
      setMarketplaceAttributeErrors((prev) => ({ ...prev, vinted: true }));
      toast({
        title: t.toast.errorTitle,
        description: t.marketplaceRequirements.loadFailed.replace('{platform}', 'Vinted'),
        variant: 'destructive',
      });
    } finally {
      if (loadingVintedRequirementKey.current === requirementKey) {
        loadingVintedRequirementKey.current = null;
      }
      setLoadingMarketplaceAttributes(prev => ({ ...prev, vinted: false }));
    }
    },
    [data.condition, language, t.marketplaceRequirements.loadFailed, t.toast.errorTitle, toast]
  );

  const handleSetVintedCatalog = async (catalogId: string | number) => {
    updatePlatformOverride('vinted', 'catalog_id', String(catalogId));
    await loadVintedRequirements(catalogId, false);
  };

  useEffect(() => {
    const catalogId = platformOverrides.vinted?.catalog_id;
    if (!selectedPlatforms.includes('vinted') || !catalogId || !connectedPlatforms.vinted) {
      return;
    }

    const requirementKey = `${catalogId}:${language === 'pl' ? 'pl' : 'en'}`;
    if (loadedVintedRequirementKey.current === requirementKey) {
      return;
    }

    void loadVintedRequirements(catalogId, true);
  }, [connectedPlatforms.vinted, language, loadVintedRequirements, platformOverrides.vinted?.catalog_id, selectedPlatforms]);

  const updateOlxCategoryOverride = (categoryId: string | number, categoryPath?: string) => {
    const nextCategoryId = String(categoryId);
    const categoryChanged =
      String(platformOverrides.olx?.category_id ?? '') !== nextCategoryId;
    if (categoryChanged) {
      setDynamicRequirementReadiness((previous) => ({
        ...previous,
        olx: { state: 'checking' },
      }));
    }

    setPlatformOverrides((prev) => {
      const existing = prev.olx;
      const existingOverrides =
        existing && typeof existing === 'object' ? (existing as Record<string, unknown>) : {};
      const nextOlxOverrides: Record<string, unknown> = {
        ...existingOverrides,
        category_id: nextCategoryId,
      };

      if (categoryChanged) {
        nextOlxOverrides._replace = true;
        delete nextOlxOverrides.attributes;
        delete nextOlxOverrides.ad_delivery;
      }

      if (categoryPath && categoryPath.trim()) {
        nextOlxOverrides.category_path = categoryPath.trim();
      } else {
        delete nextOlxOverrides.category_path;
      }

      return {
        ...prev,
        olx: nextOlxOverrides,
      };
    });
  };

  const applyOlxCountryOverride = (countryCode: string) => {
    const nextCountry = countryCode.trim().toUpperCase();
    if (!nextCountry) {
      return;
    }

    setPlatformOverrides((prev) => {
      const existing = prev.olx;
      const existingOverrides =
        existing && typeof existing === 'object' ? (existing as Record<string, unknown>) : {};
      const previousCountry = String(
        existingOverrides.country_code || existingOverrides.country || selectedOlxCountryCode
      ).toUpperCase();
      const nextOlxOverrides: Record<string, unknown> = {
        ...existingOverrides,
        country_code: nextCountry,
      };

      if (previousCountry && previousCountry !== nextCountry) {
        nextOlxOverrides._replace = true;
        delete nextOlxOverrides.category_id;
        delete nextOlxOverrides.category_path;
        delete nextOlxOverrides.attributes;
        delete nextOlxOverrides.location;
        delete nextOlxOverrides.ad_delivery;
      }

      return {
        ...prev,
        olx: nextOlxOverrides,
      };
    });
  };

  const updateOlxCountryOverride = (countryCode: string) => {
    const nextCountry = countryCode.trim().toUpperCase();
    if (!nextCountry || nextCountry === selectedOlxCountryCode) {
      return;
    }

    if (hasOlxCountrySpecificData) {
      setPendingOlxCountryCode(nextCountry);
      return;
    }

    applyOlxCountryOverride(nextCountry);
  };

  const confirmOlxCountryChange = () => {
    if (pendingOlxCountryCode) {
      applyOlxCountryOverride(pendingOlxCountryCode);
    }
    setPendingOlxCountryCode(null);
  };

  const updateAllegroCategoryOverride = (
    categoryId: string | number,
    marketplaceId?: string,
    categoryPath?: string
  ) => {
    setPlatformOverrides((prev) => {
      const existing = prev.allegro;
      const existingOverrides =
        existing && typeof existing === 'object' ? (existing as Record<string, unknown>) : {};
      const existingMarketplaceId =
        typeof existingOverrides.marketplace_id === 'string'
          ? existingOverrides.marketplace_id.trim()
          : '';
      const nextMarketplaceId = marketplaceId?.trim() || existingMarketplaceId || 'allegro-pl';
      const nextAllegroOverrides: Record<string, unknown> = {
        ...existingOverrides,
        category_id: String(categoryId),
        marketplace_id: nextMarketplaceId,
      };

      if (categoryPath && categoryPath.trim()) {
        nextAllegroOverrides.category_path = categoryPath.trim();
      } else {
        delete nextAllegroOverrides.category_path;
      }

      return {
        ...prev,
        allegro: nextAllegroOverrides,
      };
    });
  };

  const updateAllegroProductSelection = (product: AllegroProductSearchResult | null) => {
    setPlatformOverrides((prev) => {
      const existing = prev.allegro;
      const existingOverrides =
        existing && typeof existing === 'object' ? (existing as Record<string, unknown>) : {};

      if (!product) {
        const nextAllegroOverrides = { ...existingOverrides };
        delete nextAllegroOverrides.product_id;
        delete nextAllegroOverrides.product_name;
        delete nextAllegroOverrides.product_image_url;
        delete nextAllegroOverrides.product_category_path;
        delete nextAllegroOverrides.product_parameters;

        return {
          ...prev,
          allegro: nextAllegroOverrides,
        };
      }

      const categoryId = product.category?.id || existingOverrides.category_id;
      const categoryPath = formatAllegroProductCategoryPath(product);
      const nextAllegroOverrides: Record<string, unknown> = {
        ...existingOverrides,
        product_id: product.id,
        product_name: product.name,
        product_image_url: product.images?.[0]?.url || '',
        product_category_path: categoryPath,
        product_parameters: (product.parameters || []).map((parameter) => ({
          id: parameter.id,
          name: parameter.name,
          values: parameter.values,
          valuesIds: parameter.valuesIds,
          valuesLabels: parameter.valuesLabels,
          unit: parameter.unit,
          options: parameter.options,
        })),
      };

      if (categoryId) {
        nextAllegroOverrides.category_id = String(categoryId);
      }
      if (categoryPath) {
        nextAllegroOverrides.category_path = categoryPath;
      }
      if (!nextAllegroOverrides.marketplace_id) {
        nextAllegroOverrides.marketplace_id = 'allegro-pl';
      }

      return {
        ...prev,
        allegro: nextAllegroOverrides,
      };
    });
  };

  const updateEtsyCategoryOverride = (
    categoryId: string | number,
    categoryPath?: string
  ) => {
    setPlatformOverrides((prev) => {
      const existing = prev.etsy;
      const existingOverrides =
        existing && typeof existing === 'object' ? (existing as Record<string, unknown>) : {};
      const nextEtsyOverrides: Record<string, unknown> = {
        ...existingOverrides,
        taxonomy_id: String(categoryId),
        category_id: String(categoryId),
      };

      if (categoryPath && categoryPath.trim()) {
        nextEtsyOverrides.category_path = categoryPath.trim();
      } else {
        delete nextEtsyOverrides.category_path;
      }
      delete nextEtsyOverrides.attributes;

      return {
        ...prev,
        etsy: nextEtsyOverrides,
      };
    });
  };

  const updatePlatformFieldOverride = (
    platform: 'olx' | 'vinted' | 'ebay' | 'allegro' | 'etsy',
    field: keyof PlatformFieldOverrides,
    value: string
  ) => {
    if (platform === reviewingPriceFor && publishOutcomes[platform]?.reviewField === field &&
        value.trim() !== String(platformOverrides[platform]?.field_overrides?.[field] ?? '')) {
      clearPriceReview();
    }
    setPlatformOverrides((previous) => {
      const existing = previous[platform];
      const existingOverrides =
        existing && typeof existing === 'object' ? (existing as Record<string, unknown>) : {};
      const existingFieldOverrides =
        existingOverrides.field_overrides && typeof existingOverrides.field_overrides === 'object'
          ? ({ ...(existingOverrides.field_overrides as Record<string, unknown>) } as Record<string, unknown>)
          : {};

      const cleanedValue = value.trim();
      if (!cleanedValue) {
        delete existingFieldOverrides[field];
      } else if (field === 'price') {
        const parsed = Number(cleanedValue);
        existingFieldOverrides[field] = Number.isFinite(parsed) ? parsed : cleanedValue;
      } else if (field === 'currency') {
        existingFieldOverrides[field] = resolveCurrency(cleanedValue, language);
      } else {
        existingFieldOverrides[field] = cleanedValue;
      }

      const nextPlatformOverride: Record<string, unknown> = { ...existingOverrides };
      if (Object.keys(existingFieldOverrides).length > 0) {
        nextPlatformOverride.field_overrides = existingFieldOverrides;
      } else {
        delete nextPlatformOverride.field_overrides;
      }

      return {
        ...previous,
        [platform]: nextPlatformOverride,
      };
    });
  };

  const clearPlatformFieldOverrides = (platform: 'olx' | 'vinted' | 'ebay' | 'allegro' | 'etsy') => {
    if (platform === reviewingPriceFor && publishOutcomes[platform]?.reviewField &&
        platformOverrides[platform]?.field_overrides?.[publishOutcomes[platform].reviewField] != null) {
      clearPriceReview();
    }
    setPlatformOverrides((previous) => {
      const existing = previous[platform];
      if (!existing || typeof existing !== 'object') {
        return previous;
      }
      const nextPlatformOverride = { ...(existing as Record<string, unknown>) };
      delete nextPlatformOverride.field_overrides;

      return {
        ...previous,
        [platform]: nextPlatformOverride,
      };
    });
  };

  // Handler for platform-specific attribute changes (Task 2)
  const updatePlatformAttribute = (
    platform: 'olx' | 'ebay' | 'allegro' | 'etsy',
    key: string,
    value: PlatformDynamicAttributeValue
  ) => {
    setPlatformOverrides(prev => {
      const existing = prev[platform] || {};
      const existingAttrs =
        ((existing as Record<string, unknown>).attributes as Record<string, PlatformDynamicAttributeValue>) || {};
      const nextOverride: Record<string, unknown> = {
        ...existing,
        attributes: {
          ...existingAttrs,
          [key]: value,
        },
      };
      if (platform === 'olx' && key === 'delivery') {
        const raw = typeof value === 'object' && !Array.isArray(value)
          ? value.values ?? value.value_ids ?? value.value
          : value;
        const packageIds = (Array.isArray(raw) ? raw : [raw])
          .filter((entry): entry is string | number => entry !== undefined && entry !== null && String(entry).trim() !== '')
          .map(String);
        nextOverride.ad_delivery = { delivery_package_ids: packageIds };
      }
      return {
        ...prev,
        [platform]: nextOverride,
      };
    });
  };

  const buildPlatformOverridesPayload = () => {
    const overrides: PlatformOverrides = {};
    Object.entries(platformOverrides || {}).forEach(([key, value]) => {
      if (!['olx', 'vinted', 'ebay', 'allegro', 'etsy'].includes(key)) {
        overrides[key] = value as unknown;
      }
    });

    // OLX overrides: category_id + dynamic attributes
    const olxCategory = platformOverrides.olx?.category_id;
    const olxCategoryPath = platformOverrides.olx?.category_path;
    const olxAttrs = platformOverrides.olx?.attributes;
    const olxFieldOverrides = platformOverrides.olx?.field_overrides;
    const olxLocation = platformOverrides.olx?.location;
    const olxDelivery = platformOverrides.olx?.ad_delivery;
    const replaceOlxOverrides = platformOverrides.olx?._replace === true;
    const explicitOlxCountry = platformOverrides.olx?.country_code || platformOverrides.olx?.country;
    const olxCountry =
      explicitOlxCountry ||
      (selectedPlatforms.includes('olx') && olxConnectedAccounts.length > 0 ? selectedOlxCountryCode : '');
    if (
      replaceOlxOverrides ||
      (olxCountry && String(olxCountry).trim()) ||
      (olxCategory !== undefined && olxCategory !== null && String(olxCategory).trim() !== '') ||
      (olxCategoryPath && String(olxCategoryPath).trim()) ||
      (olxAttrs && Object.keys(olxAttrs).length > 0) ||
      Boolean(olxLocation?.city_id) ||
      Boolean(olxDelivery?.delivery_package_ids?.length) ||
      (olxFieldOverrides && Object.keys(olxFieldOverrides).length > 0)
    ) {
      const parsed = Number(olxCategory);
      overrides.olx = {};
      if (replaceOlxOverrides) {
        overrides.olx._replace = true;
      }
      if (olxCountry && String(olxCountry).trim()) {
        overrides.olx.country_code = String(olxCountry).trim().toUpperCase();
      }
      if (olxCategory !== undefined && olxCategory !== null && String(olxCategory).trim() !== '') {
        overrides.olx.category_id = Number.isNaN(parsed) ? String(olxCategory).trim() : parsed;
      }
      if (olxCategoryPath && String(olxCategoryPath).trim()) {
        overrides.olx.category_path = String(olxCategoryPath).trim();
      }
      if (olxAttrs && Object.keys(olxAttrs).length > 0) {
        overrides.olx.attributes = olxAttrs;
      }
      if (olxLocation?.city_id) {
        overrides.olx.location = { ...olxLocation };
      }
      if (olxDelivery?.delivery_package_ids?.length) {
        overrides.olx.ad_delivery = {
          delivery_package_ids: [...olxDelivery.delivery_package_ids],
        };
      }
      if (olxFieldOverrides && Object.keys(olxFieldOverrides).length > 0) {
        overrides.olx.field_overrides = olxFieldOverrides;
      }
    }

    // Vinted overrides: category_id + selected marketplace attribute values
    const vintedPayload: NonNullable<PlatformOverrides['vinted']> = {};
    const vintedCatalog = platformOverrides.vinted?.catalog_id;
    if (vintedCatalog !== undefined && vintedCatalog !== null && String(vintedCatalog).trim() !== '') {
      const parsed = Number(vintedCatalog);
      vintedPayload.catalog_id = Number.isNaN(parsed) ? String(vintedCatalog).trim() : parsed;
    }
    const vintedFieldOverrides = platformOverrides.vinted?.field_overrides;
    if (vintedFieldOverrides && Object.keys(vintedFieldOverrides).length > 0) {
      vintedPayload.field_overrides = vintedFieldOverrides;
    }

    const vintedAttributeValues =
      marketplaceAttributes.vinted?.values || platformOverrides.vinted?.attribute_values;
    if (vintedAttributeValues && Object.keys(vintedAttributeValues).length > 0) {
      vintedPayload.attribute_values = vintedAttributeValues;
    }

    if (Object.keys(vintedPayload).length > 0) {
      overrides.vinted = vintedPayload;
    }

    // Allegro overrides: category_id + marketplace_id + optional attributes
    const allegroCategoryId = platformOverrides.allegro?.category_id;
    const allegroCategoryPath = platformOverrides.allegro?.category_path;
    const allegroMarketplaceId = platformOverrides.allegro?.marketplace_id;
    const allegroAttrs = platformOverrides.allegro?.attributes;
    const allegroFieldOverrides = platformOverrides.allegro?.field_overrides;
    const allegroProductId = platformOverrides.allegro?.product_id;
    const allegroProductName = platformOverrides.allegro?.product_name;
    const allegroProductImageUrl = platformOverrides.allegro?.product_image_url;
    const allegroProductCategoryPath = platformOverrides.allegro?.product_category_path;
    const allegroProductParameters = platformOverrides.allegro?.product_parameters;
    if (
      (allegroCategoryId !== undefined &&
        allegroCategoryId !== null &&
        String(allegroCategoryId).trim() !== '') ||
      (allegroCategoryPath && String(allegroCategoryPath).trim()) ||
      (allegroMarketplaceId && String(allegroMarketplaceId).trim()) ||
      (allegroProductId && String(allegroProductId).trim()) ||
      (allegroAttrs && Object.keys(allegroAttrs).length > 0) ||
      (allegroFieldOverrides && Object.keys(allegroFieldOverrides).length > 0)
    ) {
      const parsedCategory = Number(allegroCategoryId);
      overrides.allegro = {};
      if (
        allegroCategoryId !== undefined &&
        allegroCategoryId !== null &&
        String(allegroCategoryId).trim() !== ''
      ) {
        overrides.allegro.category_id = Number.isNaN(parsedCategory)
          ? String(allegroCategoryId).trim()
          : parsedCategory;
      }
      if (allegroCategoryPath && String(allegroCategoryPath).trim()) {
        overrides.allegro.category_path = String(allegroCategoryPath).trim();
      }
      if (allegroMarketplaceId && String(allegroMarketplaceId).trim()) {
        overrides.allegro.marketplace_id = String(allegroMarketplaceId).trim();
      }
      if (allegroProductId && String(allegroProductId).trim()) {
        overrides.allegro.product_id = String(allegroProductId).trim();
      }
      if (allegroProductName && String(allegroProductName).trim()) {
        overrides.allegro.product_name = String(allegroProductName).trim();
      }
      if (allegroProductImageUrl && String(allegroProductImageUrl).trim()) {
        overrides.allegro.product_image_url = String(allegroProductImageUrl).trim();
      }
      if (allegroProductCategoryPath && String(allegroProductCategoryPath).trim()) {
        overrides.allegro.product_category_path = String(allegroProductCategoryPath).trim();
      }
      if (allegroProductParameters && allegroProductParameters.length > 0) {
        overrides.allegro.product_parameters = allegroProductParameters;
      }
      if (allegroAttrs && Object.keys(allegroAttrs).length > 0) {
        overrides.allegro.attributes = allegroAttrs;
      }
      if (allegroFieldOverrides && Object.keys(allegroFieldOverrides).length > 0) {
        overrides.allegro.field_overrides = allegroFieldOverrides;
      }
    }

    // eBay overrides: marketplace_id + category_path/category_id + dynamic attributes
    const ebayMarketplace = platformOverrides.ebay?.marketplace_id;
    const ebayPath = platformOverrides.ebay?.category_path;
    const ebayCategoryId = platformOverrides.ebay?.category_id;
    const ebayAttrs = platformOverrides.ebay?.attributes;
    const ebayFieldOverrides = platformOverrides.ebay?.field_overrides;
    if ((ebayMarketplace && String(ebayMarketplace).trim()) ||
        (ebayPath && String(ebayPath).trim()) ||
        (ebayCategoryId && String(ebayCategoryId).trim()) ||
        (ebayAttrs && Object.keys(ebayAttrs).length > 0) ||
        (ebayFieldOverrides && Object.keys(ebayFieldOverrides).length > 0)) {
      overrides.ebay = {};
      if (ebayMarketplace && String(ebayMarketplace).trim()) {
        overrides.ebay.marketplace_id = String(ebayMarketplace).trim();
      }
      if (ebayPath && String(ebayPath).trim()) {
        overrides.ebay.category_path = String(ebayPath).trim();
      }
      if (ebayCategoryId && String(ebayCategoryId).trim()) {
        overrides.ebay.category_id = String(ebayCategoryId).trim();
      }
      if (ebayAttrs && Object.keys(ebayAttrs).length > 0) {
        overrides.ebay.attributes = ebayAttrs;
      }
      if (ebayFieldOverrides && Object.keys(ebayFieldOverrides).length > 0) {
        overrides.ebay.field_overrides = ebayFieldOverrides;
      }
    }

    // Etsy overrides: taxonomy_id/category_id + seller taxonomy property values
    const etsyTaxonomyId = platformOverrides.etsy?.taxonomy_id || platformOverrides.etsy?.category_id;
    const etsyCategoryPath = platformOverrides.etsy?.category_path;
    const etsyAttrs = platformOverrides.etsy?.attributes || platformOverrides.etsy?.attribute_values;
    const etsyFieldOverrides = platformOverrides.etsy?.field_overrides;
    if (
      (etsyTaxonomyId !== undefined &&
        etsyTaxonomyId !== null &&
        String(etsyTaxonomyId).trim() !== '') ||
      (etsyCategoryPath && String(etsyCategoryPath).trim()) ||
      (etsyAttrs && Object.keys(etsyAttrs).length > 0) ||
      (etsyFieldOverrides && Object.keys(etsyFieldOverrides).length > 0)
    ) {
      overrides.etsy = {};
      if (
        etsyTaxonomyId !== undefined &&
        etsyTaxonomyId !== null &&
        String(etsyTaxonomyId).trim() !== ''
      ) {
        overrides.etsy.taxonomy_id = String(etsyTaxonomyId).trim();
        overrides.etsy.category_id = String(etsyTaxonomyId).trim();
      }
      if (etsyCategoryPath && String(etsyCategoryPath).trim()) {
        overrides.etsy.category_path = String(etsyCategoryPath).trim();
      }
      if (etsyAttrs && Object.keys(etsyAttrs).length > 0) {
        overrides.etsy.attributes = etsyAttrs;
      }
      if (etsyFieldOverrides && Object.keys(etsyFieldOverrides).length > 0) {
        overrides.etsy.field_overrides = etsyFieldOverrides;
      }
    }

    return Object.keys(overrides).length > 0 ? overrides : undefined;
  };

  const buildSavedItemUrl = (itemId: string, dirtyPlatforms: Platform[] = []) => {
    const params = new URLSearchParams();
    if (dirtyPlatforms.length > 0) {
      params.set('updated', '1');
      params.set('dirty', dirtyPlatforms.join(','));
    }
    const query = params.toString();
    return getLocalizedPathForCurrentLanguage(`/user/items/${itemId}${query ? `?${query}` : ''}`);
  };

  const saveEditedItem = async () => {
    // Keep editor choices separate from publication flags and retain unselected fields.
    const platformOverridesPayload = {
      ...buildPlatformOverridesPayload(),
      _selected_platforms: selectedPlatforms,
    };
    const result = await submitEditDraft({
      editItemId,
      draftId: data.draft_id,
      data,
      platformOverridesPayload,
      marketplaceAttributes,
      allowBlankPrice: editingIntakeDraft,
    });
    if (editingIntakeDraft && user?.id) {
      updateSavedIntakeRow(user.id, result.itemId, {
        ...toReviewFormData(result.updatedItem),
        price_review: result.updatedItem.analysis?.draft_intake?.price_review,
      });
    }
    return result;
  };

  const saveLocalChanges = async () => {
    const result = await saveEditedItem();
    if (!mounted.current) return;
    toast({
      title: t.toast.successTitle,
      description: t.toast.updateLocalSuccess,
    });

    if (batchRow) onBack();
    else navigateAfterCompletion(buildSavedItemUrl(result.itemId, result.dirtyPlatforms), 1200);
  };

  const saveAndUpdateMarketplaceChanges = async () => {
    const result = await saveEditedItem();
    if (result.dirtyPlatforms.length === 0) {
      toast({
        title: t.toast.successTitle,
        description: t.toast.saveAndUpdateNoMarketplaceChanges,
      });
      navigateAfterCompletion(buildSavedItemUrl(result.itemId), 1200);
      return;
    }

    try {
      const updatePlatforms = result.dirtyPlatforms.filter((platform) =>
        publishedMarketplaceUpdatePlatforms.includes(platform)
      );
      if (updatePlatforms.length === 0) {
        toast({
          title: t.toast.successTitle,
          description: t.toast.saveAndUpdateNoMarketplaceChanges,
        });
        navigateAfterCompletion(buildSavedItemUrl(result.itemId), 1200);
        return;
      }
      const updateResponse = await syncPlatformListings(result.itemId, updatePlatforms);
      const pending = updatePlatforms.filter(platform => updateResponse.results?.[platform]?.status === 'pending');
      const failedPlatforms = updatePlatforms.filter(
        (platform) => !pending.includes(platform) && updateResponse.results?.[platform]?.status !== 'success'
      );
      const succeededCount = updatePlatforms.length - failedPlatforms.length - pending.length;
      const platformNames = updatePlatforms
        .map((platform) => t.platforms[platform])
        .join(', ');

      if (pending.length) {
        toast({
          title: pending.map(platform => pendingMessages[platform] || t.platforms[platform]).join(' '),
          description: failedPlatforms.length
            ? t.toast.saveAndUpdateFailedDesc.replace('{platforms}', failedPlatforms.map(p => t.platforms[p]).join(', '))
            : undefined,
          variant: failedPlatforms.length ? 'destructive' : 'default',
        });
        navigateAfterCompletion(buildSavedItemUrl(result.itemId, failedPlatforms), 1600);
        return;
      }

      if (failedPlatforms.length === 0) {
        toast({
          title: t.toast.saveAndUpdateSuccess,
          description: t.toast.saveAndUpdateSuccessDesc.replace('{platforms}', platformNames),
        });
        navigateAfterCompletion(buildSavedItemUrl(result.itemId), 1200);
        return;
      }

      const failedNames = failedPlatforms.map((platform) => t.platforms[platform]).join(', ');
      toast({
        title:
          succeededCount > 0
            ? t.toast.saveAndUpdatePartial
            : t.toast.saveAndUpdateMarketplaceError,
        description: t.toast.saveAndUpdateFailedDesc.replace('{platforms}', failedNames),
        variant: 'destructive',
      });
      navigateAfterCompletion(buildSavedItemUrl(result.itemId, failedPlatforms), 1600);
    } catch (error) {
      toast({
        title: t.toast.saveAndUpdateMarketplaceError,
        description: error instanceof Error ? error.message : t.toast.errorDesc,
        variant: 'destructive',
      });
      navigateAfterCompletion(buildSavedItemUrl(result.itemId, result.dirtyPlatforms), 1600);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (cannotSubmit || missingPublishPhoto || allegroBlocked) {
      return;
    }

    if (isPublishingMode && selectedPlatforms.length === 0) {
      toast({
        title: t.toast.noPlatformsTitle,
        description: t.toast.noPlatformsDesc,
        variant: "destructive",
      });
      return;
    }

    if (isPublishingMode) {
      if (reviewingPriceFor && selectedPlatforms.includes(reviewingPriceFor)) {
        focusPriceReview(reviewingPriceFor, publishOutcomes[reviewingPriceFor]?.reviewField || 'price');
        return;
      }
      const incompletePlatform = selectedPlatforms.find((platform) => {
        const state = marketplaceReadiness[platform]?.state;
        return state && state !== 'ready' && state !== 'not_required';
      });

      if (incompletePlatform) {
        const firstMissingVintedField =
          incompletePlatform === 'vinted'
            ? marketplaceAttributes.vinted?.fields.find(
                (field) =>
                  field.required &&
                  !hasRequirementValue(marketplaceAttributes.vinted?.values[field.key])
              )
            : undefined;
        const missingOlxLocationFieldId =
          incompletePlatform === 'olx' && missingOlxLocationFields.length > 0
            ? platformOverrides.olx?.location?.city_id
              ? 'olx-district'
              : 'olx-city'
            : undefined;
        if (missingOlxLocationFieldId) {
          setActiveRequirementPlatform('olx');
          window.requestAnimationFrame(() => {
            const field = document.getElementById(missingOlxLocationFieldId);
            field?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
            field?.focus();
          });
        } else {
          focusMarketplaceRequirement(incompletePlatform, firstMissingVintedField?.key);
        }
        toast({
          title: t.marketplaceRequirements.completeRequirementsTitle,
          description:
            incompletePlatform === 'olx' && missingOlxLocationFields.length > 0
              ? t.marketplaceRequirements.missingFieldsDescription(
                  t.platforms.olx,
                  missingOlxLocationFields
                )
              : t.marketplaceRequirements.completeRequirementsDescription(
                  t.platforms[incompletePlatform]
                ),
          variant: 'destructive',
        });
        return;
      }
    }

    if (isPublishingMode) {
      setPublishConfirmationOpen(true);
      return;
    }
    await submitListing();
  };

  const submitListing = async () => {
    if (submissionInFlight.current || cannotSubmit || missingPublishPhoto || allegroBlocked) return;
    submissionInFlight.current = true;
    setIsSubmitting(true);
    setSubmitIntent(isPublishingMode ? 'publish' : 'save');
    let publishFailureTracked = false;

    try {
      if (!isPublishingMode) {
        await saveLocalChanges();
        return;
      }

      const platformOverridesPayload = buildPlatformOverridesPayload();
      const numericPrice = parseFloat(data.price);
      if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
        throw new Error(t.toast.invalidPrice);
      }

      const uniqueImageUrls = Array.from(new Set(data.images.map(img => img.url)));
      const token = localStorage.getItem('flipit_token');
      const payload: {
        draft_id?: string;
        images: string[];
        title: string;
        brand: string;
        condition: string;
        category: string;
        size?: string;
        price: number;
        currency: string;
        description: string;
        catalog_path?: string;
        platforms: Platform[];
        platform_listing_overrides?: PlatformOverrides;
        marketplace_attributes?: MarketplaceAttributes;
      } = {
        draft_id: resultItemId || data.draft_id || editItemId,
        images: uniqueImageUrls,
        title: data.title,
        brand: data.brand,
        condition: data.condition,
        category: data.category,
        size: data.size,
        price: numericPrice,
        currency: resolveCurrency(data.currency, language),
        description: data.description,
        catalog_path: data.catalog_path,
        platforms: selectedPlatforms,
      };

      if (platformOverridesPayload) {
        payload.platform_listing_overrides = platformOverridesPayload;
      }

      if (Object.keys(marketplaceAttributes).length > 0) {
        payload.marketplace_attributes = marketplaceAttributes;
      }

      captureActivationEvent(posthog, 'publish_attempted', {
        draft_id: payload.draft_id,
        platforms: selectedPlatforms,
        platform_count: selectedPlatforms.length,
        mode,
      });

      const response = await fetch('/api/items/publish/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await parseErrorResponse(response);
        const creditsError = parseInsufficientCreditsError(error);

        if (creditsError) {
          captureActivationEvent(posthog, 'publish_failed', {
            draft_id: payload.draft_id,
            platforms: selectedPlatforms,
            platform_count: selectedPlatforms.length,
            status_code: response.status,
            error: 'insufficient_credits',
          });
          publishFailureTracked = true;
          setInsufficientCreditsError({
            required: creditsError.required,
            available: creditsError.available,
          });
          return;
        }

        if (
          response.status === 403 &&
          selectedPlatforms.includes('vinted') &&
          isVintedVerificationRequired(error?.data)
        ) {
          captureActivationEvent(posthog, 'publish_failed', {
            draft_id: payload.draft_id,
            platform: 'vinted',
            status_code: response.status,
            error: 'vinted_verification_required',
          });
          publishFailureTracked = true;
          notify.warning(t.toast.vintedVerificationTitle, {
            description: t.toast.vintedVerificationDescription,
          });
          return;
        }

        if (response.status === 409) {
          const blocked = selectedPlatforms.find(platform =>
            error?.data?.code === `${platform}_already_submitted` ||
            (platform === 'olx' && error?.data?.code === 'olx_publication_pending')
          );
          if (blocked && pendingMessages[blocked]) {
            rememberPending([blocked]);
            setPublishOutcomes(current => ({
              ...current,
              [blocked]: { status: 'unconfirmed', message: pendingMessages[blocked], retryable: false },
            }));
            focusPublishingResult();
            return;
          }
        }

        if (selectedPlatforms.includes('allegro') && error?.data?.missing_platform_settings?.allegro) {
          void sellerSettings.refetch();
          requestAnimationFrame(() => document.getElementById('review-allegro-settings')?.focus());
        }

        const missingAttributes = error?.data?.missing_attributes as
          | Record<string, { missing?: Array<{ key?: string; label?: string }> }>
          | undefined;
        const missingPlatform = selectedPlatforms.find(
          (platform) => (missingAttributes?.[platform]?.missing?.length || 0) > 0
        );
        let missingAttributesMessage: string | undefined;
        if (missingPlatform) {
          const missingFields = missingAttributes?.[missingPlatform]?.missing || [];
          focusMarketplaceRequirement(missingPlatform, missingFields[0]?.key);
          const labels = missingFields
            .map((field) => field.label || field.key)
            .filter((label): label is string => Boolean(label));
          missingAttributesMessage = t.marketplaceRequirements.missingFieldsDescription(
            t.platforms[missingPlatform],
            labels
          );
        }

        const errorMessage =
          missingAttributesMessage ||
          error?.data?.detail ||
          error?.data?.error ||
          'Failed to publish item';
        captureActivationEvent(posthog, 'publish_failed', {
          draft_id: payload.draft_id,
          platforms: selectedPlatforms,
          platform_count: selectedPlatforms.length,
          status_code: response.status,
          error: errorMessage,
        });
        publishFailureTracked = true;
        throw new Error(errorMessage);
      }

      const result = (await response.json()) as PublishItemResult;
      const successfulPlatforms: Platform[] = [];

      if (result.platforms) {
        Object.entries(result.platforms).forEach(([platform, status]) => {
          const platformDetail = result.platform_details?.[platform];
          if (platformDetail?.status === 'pending') return;
          const provenSuccess = isProvenPublishSuccess(platform, status, platformDetail);
          if (provenSuccess) {
            const typedPlatform = platform as Platform;
            successfulPlatforms.push(typedPlatform);
            captureActivationEvent(posthog, 'publish_succeeded', {
              draft_id: result.uuid || payload.draft_id,
              platform: typedPlatform,
              listing_url: result.platform_details?.[platform]?.listing_url,
              external_id: result.platform_details?.[platform]?.external_id,
            });
            toast({
              title: t.toast.successTitle,
              description: t.toast.publishedSuccess.replace('{platform}', platform),
            });
          } else {
            const verificationRequired =
              platform === 'vinted' && isVintedVerificationRequired(platformDetail);
            const facebookIdentityUnproven = platform === 'facebook' && status === 'success';
            captureActivationEvent(posthog, 'publish_failed', {
              draft_id: result.uuid || payload.draft_id,
              platform,
              status,
              status_code: platformDetail?.status_code,
              error: platformDetail?.error_code || platformDetail?.message || String(status),
            });
            if (verificationRequired) {
              notify.warning(t.toast.vintedVerificationTitle, {
                description: t.toast.vintedVerificationDescription,
              });
            } else {
              toast({
                title: t.toast.publishError.replace('{platform}', platform),
                description: facebookIdentityUnproven
                  ? t.toast.facebookIdentityUnproven
                  : platformDetail?.message || String(status),
                variant: "destructive",
              });
            }
          }
        });
      }
      const newOutcomes: Partial<Record<Platform, PublishingOutcome>> = {};
      for (const platform of selectedPlatforms) {
        const status = result.platforms?.[platform];
        const detail = result.platform_details?.[platform];
        if (detail?.status === 'pending') {
          newOutcomes[platform] = { status: 'unconfirmed', message: pendingMessages[platform] || detail.message, retryable: false };
          continue;
        }
        const succeeded = successfulPlatforms.includes(platform);
        const failed = detail?.status === 'error' || status?.startsWith('error');
        const needsVerification = platform === 'vinted' && isVintedVerificationRequired(detail);
        const priceAction = detail?.action_key || detail?.action_required;
        const needsPriceReview = platform === 'ebay' && failed && priceAction === 'edit_price' && detail?.code !== 'ebay_unsupported_marketplace';
        newOutcomes[platform] = {
          status: succeeded ? 'published' : failed ? 'failed' : 'unconfirmed',
          message: succeeded ? undefined : needsVerification ? t.toast.vintedVerificationDescription : detail?.message,
          retryable: Boolean(!succeeded && failed && !needsVerification && !needsPriceReview && detail?.retryable !== false),
          reviewField: !succeeded && needsPriceReview
            ? detail?.code === 'ebay_missing_listing_details' ? 'price' : 'currency'
            : undefined,
        };
      }
      setResultItemId(result.uuid || payload.draft_id);
      rememberPending(selectedPlatforms.filter(platform =>
        pendingMessages[platform] && result.platform_details?.[platform]?.status === 'pending'
      ));
      setPublishOutcomes(current => ({ ...current, ...newOutcomes }));
      setSelectedPlatforms(current => current.filter(platform => newOutcomes[platform]?.retryable));
      focusPublishingResult();

      if (successfulPlatforms.length > 0) {
        captureFirstLiveListingCreated(posthog, user?.id, {
          draft_id: result.uuid || payload.draft_id,
          platforms: successfulPlatforms,
          platform_count: successfulPlatforms.length,
        });
      }

      queryClient.invalidateQueries({ queryKey: ['credits'] });


    } catch (error) {
      console.error('Error publishing item:', error);
      if (isPublishingMode && !publishFailureTracked) {
        captureActivationEvent(posthog, 'publish_failed', {
          draft_id: data.draft_id || editItemId,
          platforms: selectedPlatforms,
          platform_count: selectedPlatforms.length,
          error: error instanceof Error ? error.message : 'Failed to publish item',
        });
      }
      const errorMessage =
        error instanceof Error && error.message && error.message !== 'Failed to publish item'
          ? error.message
          : t.toast.errorDesc;
      toast({
        title: t.toast.errorTitle,
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      submissionInFlight.current = false;
      setIsSubmitting(false);
      setSubmitIntent(null);
    }
  };

  const handleSaveChanges = async () => {
    if (cannotSubmit) {
      return;
    }

    setIsSubmitting(true);
    setSubmitIntent('save');

    try {
      await saveLocalChanges();
    } catch (error) {
      console.error('Error saving item:', error);
      const errorMessage = error instanceof Error ? error.message : t.toast.errorDesc;
      toast({
        title: t.toast.errorTitle,
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
      setSubmitIntent(null);
    }
  };

  const handleSaveAndUpdateChanges = async () => {
    if (!canSaveAndUpdateMarketplaces || cannotSubmit || !data.images.length) {
      return;
    }

    setIsSubmitting(true);
    setSubmitIntent('saveAndUpdate');

    try {
      await saveAndUpdateMarketplaceChanges();
    } catch (error) {
      console.error('Error saving and updating item:', error);
      const errorMessage = error instanceof Error ? error.message : t.toast.errorDesc;
      toast({
        title: t.toast.errorTitle,
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
      setSubmitIntent(null);
    }
  };

  const renderBaseProductDetails = () => (
    <details className="rounded-lg border border-control bg-background">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-foreground hover:text-foreground">
        {t.marketplaceRequirements.baseProductDetails}
      </summary>
      <div className="space-y-4 border-t border-border px-4 py-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t.marketplaceRequirements.baseProductDetailsDescription}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            {renderPlainFieldLabel('brand', t.labels.brand)}
            <Input
              id="brand"
              value={data.brand ?? ''}
              onChange={(event) => updateField('brand', event.target.value)}
              disabled={isSubmitting}
              className="h-11 text-base"
            />
          </div>

          <div className="space-y-2">
            {renderPlainFieldLabel('category', t.labels.category)}
            <Input
              id="category"
              value={data.category ?? ''}
              onChange={(event) => updateField('category', event.target.value)}
              disabled={isSubmitting}
              className="h-11 text-base"
            />
          </div>

          <div className="space-y-2">
            {renderPlainFieldLabel('size', t.labels.size)}
            <Input
              id="size"
              value={data.size ?? ''}
              onChange={(event) => updateField('size', event.target.value)}
              disabled={isSubmitting}
              className="h-11 text-base"
            />
          </div>
        </div>
      </div>
    </details>
  );

  const renderPlatformPreparation = () => {
    if (!showPlatformPreparation) {
      return null;
    }

    return (
      <div className="space-y-4 border-t border-control pt-6">
        <h3 className="text-base sm:text-lg font-medium text-foreground">
          {isPublishingMode ? t.sections.publishPlatforms : t.marketplaceRequirements.platformPreparation}
        </h3>
        {!isPublishingMode && (
          <p className="text-sm text-muted-foreground">
            {t.marketplaceRequirements.platformPreparationDescription}
          </p>
        )}

        <div className="space-y-3">
          {isPublishingMode && capabilitiesFailed && (
            <p className="text-sm text-attention">{capabilityCopy.loadFailed}</p>
          )}
          {isPublishingMode && !capabilitiesFailed && capabilities && platformSelectionOptions.length === 0 && (
            <p className="text-sm text-muted-foreground">{capabilityCopy.unavailable}</p>
          )}
          {platformSelectionOptions.map((typedPlatform) => {
            const isConnected = connectedPlatforms[typedPlatform];
            const outcome = publishOutcomes[typedPlatform];
            const isDisabled = isSubmitting || (isPublishingMode && (!isConnected || (!!outcome && !outcome.retryable && reviewingPriceFor !== typedPlatform)));
            const isSelected = selectedPlatforms.includes(typedPlatform);
            const platformName =
              t.platforms[typedPlatform] || typedPlatform.charAt(0).toUpperCase() + typedPlatform.slice(1);
            const publishCapability = getMarketplaceCapability(capabilities, typedPlatform, 'publish');
            const publishLabel = publishCapability && capabilityStatusLabel(interfaceLanguage, typedPlatform, publishCapability.status);
            const reason = !isConnected
              ? t.marketplaceRequirements.notConnectedReason(platformName)
              : undefined;
            const platformOption = (
              <label
                key={typedPlatform}
                htmlFor={`platform-${typedPlatform}`}
                className={`flex items-center gap-3 p-4 rounded-lg border transition-all min-h-[56px] ${
                  isDisabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                } ${
                  isSelected
                    ? 'bg-muted border-clay'
                    : 'bg-input border-control'
                }`}
              >
                <Checkbox
                  id={`platform-${typedPlatform}`}
                  checked={isSelected}
                  onCheckedChange={() => handlePlatformToggle(typedPlatform)}
                  disabled={isDisabled}
                  className="h-5 w-5"
                />
                <div className="flex-1">
                  <div className="font-medium text-base text-foreground">
                    {platformName}
                    {publishLabel && (
                      <Badge className="ml-2 border-border bg-muted text-foreground">
                        {publishLabel}
                      </Badge>
                    )}
                  </div>
                  {!isConnected && (
                    <div className="text-xs text-muted-foreground">
                      {isPublishingMode
                        ? t.marketplaceRequirements.notConnectedYet
                        : t.marketplaceRequirements.notConnectedCanConfigure}
                    </div>
                  )}
                </div>
              </label>
            );
            if (!reason || !isPublishingMode) {
              return platformOption;
            }
            return (
              <TooltipProvider key={typedPlatform} delayDuration={100}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div>{platformOption}</div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs border-control bg-popover text-foreground">
                    <p className="text-sm">{reason}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            );
          })}
        </div>

        {selectedPlatforms.includes('olx') && (
          <div className="rounded-lg border border-control bg-background p-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_220px] sm:items-center">
              <div>
                <Label className="text-sm font-medium text-foreground">
                  {t.marketplaceRequirements.olxCountry}
                </Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  {olxConnectedAccounts.length > 0
                    ? t.marketplaceRequirements.olxCountryConnectedInfo
                    : t.marketplaceRequirements.olxCountryUnconnectedInfo}
                </p>
              </div>
              {shouldSelectOlxCountry ? (
                <Select
                  value={
                    selectedOlxAccount?.country_code
                      ? String(selectedOlxAccount.country_code).toUpperCase()
                      : undefined
                  }
                  onValueChange={updateOlxCountryOverride}
                  disabled={isSubmitting}
                >
                  <SelectTrigger
                    aria-label={t.marketplaceRequirements.olxCountry}
                    className="bg-input border-control text-foreground"
                  >
                    <SelectValue placeholder={t.marketplaceRequirements.selectCountry} />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-foreground">
                    {olxConnectedAccounts.map((account) => (
                      <SelectItem
                        key={account.country_code}
                        value={account.country_code.toUpperCase()}
                      >
                        {formatCountryLabel(account, interfaceLanguage, account.country_code)}
                        {account.is_default ? ` (${t.marketplaceRequirements.defaultCountry})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : olxConnectedAccounts.length === 1 ? (
                <div className="flex items-center justify-between gap-3 rounded-md border border-control bg-input px-3 py-2 text-sm text-foreground">
                  <span>{selectedOlxCountryLabel}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {isDefaultOlxCountry
                      ? t.marketplaceRequirements.defaultCountry
                      : t.marketplaceRequirements.connectedCountry}
                  </span>
                </div>
              ) : (
                <div className="rounded-md border border-control bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
                  {t.marketplaceRequirements.notConnectedYet}
                </div>
              )}
            </div>
          </div>
        )}

        {selectedPlatforms.includes('olx') && (
          <OlxLocationFields
            key={selectedOlxCountryCode}
            countryCode={selectedOlxCountryCode}
            disabled={isSubmitting || olxConnectedAccounts.length === 0}
            language={language}
            value={platformOverrides.olx?.location}
            onDistrictRequirementChange={setOlxDistrictRequirement}
            onChange={handleOlxLocationChange}
          />
        )}

        {selectedPlatforms.length > 0 && (
          <section id="marketplace-requirements" className="space-y-4 border-t border-control pt-6">
            <div className="space-y-1">
              <h3 className="text-base font-medium text-foreground sm:text-lg">
                {t.marketplaceRequirements.title}
              </h3>
              <p className="text-sm text-muted-foreground">{t.marketplaceRequirements.description}</p>
            </div>

            <PlatformCategoryBooks
              draftId={data.draft_id || editItemId}
              selectedPlatforms={selectedPlatforms}
              connectedPlatforms={connectedPlatforms}
              platformOverrides={platformOverrides}
              olxCountryCode={selectedOlxCountryCode}
              vintedSuggestedCatalogId={initialData.vinted_category_id}
              disabled={isSubmitting}
              language={language}
              readiness={marketplaceReadiness}
              activePlatform={activeRequirementPlatform}
              onActivePlatformChange={setActiveRequirementPlatform}
              onSetOlxCategory={(categoryId, categoryPath) =>
                updateOlxCategoryOverride(categoryId, categoryPath)
              }
              onSetAllegroCategory={(categoryId, marketplaceId, categoryPath) =>
                updateAllegroCategoryOverride(categoryId, marketplaceId, categoryPath)
              }
              onSetEtsyCategory={(categoryId, categoryPath) =>
                updateEtsyCategoryOverride(categoryId, categoryPath)
              }
              onSetVintedCatalog={(catalogId) => {
                void handleSetVintedCatalog(catalogId);
              }}
            />

            {selectedPlatforms.includes('olx') && (
              <div hidden={activeRequirementPlatform !== 'olx'}>
                <PlatformOverrideCard
                  platform="olx"
                  platformLabel="OLX"
                  isConnected={connectedPlatforms.olx}
                  isDisabled={isSubmitting}
                  countryCode={selectedOlxCountryCode}
                  categoryId={platformOverrides.olx?.category_id?.toString()}
                  attributeValues={platformOverrides.olx?.attributes}
                  onCategoryChange={() => undefined}
                  onAttributeChange={(key, value) => updatePlatformAttribute('olx', key, value)}
                  categoryLabel={`${t.marketplaceRequirements.category} OLX`}
                  categoryInputMode="summary"
                  language={language}
                  requirementsMode
                  onRequirementsChange={handleDynamicRequirementsChange}
                />
              </div>
            )}

            {selectedPlatforms.includes('vinted') && (
              <div hidden={activeRequirementPlatform !== 'vinted'}>
                {loadingMarketplaceAttributes.vinted && (
                  <div className="flex items-center gap-2 rounded-lg border border-control bg-background p-4 text-sm text-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t.marketplaceRequirements.loadingRequirements}
                  </div>
                )}

                {!loadingMarketplaceAttributes.vinted && marketplaceAttributeErrors.vinted && (
                  <div className="rounded-lg border border-destructive/40 bg-error-surface p-4 text-sm text-destructive">
                    {t.marketplaceRequirements.loadFailed.replace('{platform}', 'Vinted')}
                  </div>
                )}

                {!loadingMarketplaceAttributes.vinted && !marketplaceAttributeErrors.vinted &&
                marketplaceAttributes.vinted?.fields?.length ? (
                  <MarketplaceAttributesPanel
                    platform="vinted"
                    platformLabel="Vinted"
                    state={marketplaceAttributes.vinted}
                    language={language}
                    disabled={isSubmitting}
                    onValueChange={handleMarketplaceAttributeChange}
                  />
                ) : null}

                {!loadingMarketplaceAttributes.vinted &&
                  !marketplaceAttributeErrors.vinted &&
                  platformOverrides.vinted?.catalog_id &&
                  !marketplaceAttributes.vinted?.fields?.length && (
                    <div className="rounded-lg border border-control bg-background p-4 text-sm text-muted-foreground">
                      {t.marketplaceRequirements.noAdditionalRequirements}
                    </div>
                  )}
              </div>
            )}

            {selectedPlatforms.includes('ebay') && (
              <div hidden={activeRequirementPlatform !== 'ebay'}>
                <PlatformOverrideCard
                  platform="ebay"
                  platformLabel="eBay"
                  isConnected={connectedPlatforms.ebay}
                  isDisabled={isSubmitting}
                  marketplaceId={platformOverrides.ebay?.marketplace_id?.toString()}
                  categoryId={platformOverrides.ebay?.category_id?.toString() || platformOverrides.ebay?.category_path}
                  attributeValues={platformOverrides.ebay?.attributes}
                  onCategoryChange={(value) => updatePlatformOverride('ebay', 'category_id', value)}
                  onAttributeChange={(key, value) => updatePlatformAttribute('ebay', key, value)}
                  categoryLabel={t.marketplaceRequirements.ebayCategoryId}
                  language={language}
                  requirementsMode
                  onRequirementsChange={handleDynamicRequirementsChange}
                />
              </div>
            )}

            {selectedPlatforms.includes('allegro') && (
              <div hidden={activeRequirementPlatform !== 'allegro'}>
                <PlatformOverrideCard
                  platform="allegro"
                  platformLabel="Allegro"
                  isConnected={connectedPlatforms.allegro}
                  isDisabled={isSubmitting}
                  marketplaceId={platformOverrides.allegro?.marketplace_id?.toString() || 'allegro-pl'}
                  categoryId={platformOverrides.allegro?.category_id?.toString()}
                  attributeValues={platformOverrides.allegro?.attributes}
                  onCategoryChange={() => undefined}
                  onAttributeChange={(key, value) => updatePlatformAttribute('allegro', key, value)}
                  categoryLabel={`${t.marketplaceRequirements.category} Allegro`}
                  categoryInputMode="summary"
                  allegroSearchPhrase={data.title}
                  selectedAllegroProduct={
                    platformOverrides.allegro?.product_id
                      ? {
                          id: platformOverrides.allegro.product_id,
                          name: platformOverrides.allegro.product_name,
                          imageUrl: platformOverrides.allegro.product_image_url,
                          categoryPath:
                            platformOverrides.allegro.product_category_path ||
                            platformOverrides.allegro.category_path,
                        }
                      : null
                  }
                  onAllegroProductSelect={updateAllegroProductSelection}
                  onAllegroProductClear={() => updateAllegroProductSelection(null)}
                  language={language}
                  requirementsMode
                  onRequirementsChange={handleDynamicRequirementsChange}
                />
              </div>
            )}

            {selectedPlatforms.includes('etsy') && (
              <div hidden={activeRequirementPlatform !== 'etsy'}>
                <PlatformOverrideCard
                  platform="etsy"
                  platformLabel="Etsy"
                  isConnected={connectedPlatforms.etsy}
                  isDisabled={isSubmitting}
                  categoryId={
                    platformOverrides.etsy?.taxonomy_id?.toString() ||
                    platformOverrides.etsy?.category_id?.toString()
                  }
                  attributeValues={platformOverrides.etsy?.attributes}
                  onCategoryChange={() => undefined}
                  onAttributeChange={(key, value) => updatePlatformAttribute('etsy', key, value)}
                  categoryLabel={`${t.marketplaceRequirements.category} Etsy`}
                  categoryInputMode="summary"
                  language={language}
                  requirementsMode
                  onRequirementsChange={handleDynamicRequirementsChange}
                />
              </div>
            )}

            {renderBaseProductDetails()}
          </section>
        )}

        {selectedPlatforms.length > 0 && (
          <section className="space-y-3 border-t border-control pt-6">
            <div className="space-y-1">
              <h3 className="text-base font-medium text-foreground sm:text-lg">
                {t.marketplaceCustomization.heading}
              </h3>
              <p className="text-sm text-muted-foreground">{t.marketplaceCustomization.description}</p>
            </div>
            <PlatformFieldOverridesSection
              selectedPlatforms={selectedPlatforms}
              platformOverrides={platformOverrides}
              baseValues={{
                title: data.title ?? '',
                description: data.description ?? '',
                price: data.price ?? '',
                currency: resolveCurrency(data.currency, language),
              }}
              language={language}
              disabled={isSubmitting}
              onFieldChange={updatePlatformFieldOverride}
              onClearPlatformOverrides={clearPlatformFieldOverrides}
            />
          </section>
        )}

        {isPublishingMode && selectedPlatforms.length > 0 && (
          <div className="border border-border bg-background rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-clay" />
                <span className="text-sm font-medium text-foreground">{t.credits.publishingCost}</span>
              </div>
              <span className="text-lg font-bold text-clay">
                {t.credits.oneCredit}
              </span>
            </div>
          </div>
        )}

        {isPublishingMode && selectedPlatforms.length > 0 && hasInsufficientPublishCredits && (
          <div className="flex items-start gap-2 p-3 bg-error-surface border border-destructive/40 rounded-lg">
            <AlertCircle className="h-4 w-4 text-destructive mt-0.5 flex-shrink-0" />
            <div className="text-sm">
              <p className="text-destructive font-medium">{t.credits.insufficientTitle}</p>
              <p className="text-foreground text-xs mt-1">
                {t.credits.insufficientDescription(credits?.publish_remaining ?? 0, selectedPlatforms.length)}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  };

  const reviewCopy = interfaceLanguage === 'pl'
    ? { navigation: 'Sekcje ogłoszenia', details: 'Szczegóły', preview: 'Podgląd ogłoszenia', noPhoto: 'Brak zdjęcia', marketplaces: 'Platformy', reviewMarketplaces: 'Sprawdź platformy', backToPhotos: 'Wróć do zdjęć' }
    : { navigation: 'Listing sections', details: 'Details', preview: 'Listing preview', noPhoto: 'No photo yet', marketplaces: 'Marketplaces', reviewMarketplaces: 'Review marketplaces', backToPhotos: 'Back to photos' };
  const mainPhoto = data.images.find(photo => imageUrl(photo));
  const price = String(data.price ?? '').trim() ? Number(data.price) : NaN;
  const jumpToSection = (id: string) => {
    setReviewSection(id);
    const section = document.getElementById(id);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: 'start' });
  };

  const focusPriceReview = (platform: Platform, field: 'price' | 'currency') => {
    if (!connectedPlatforms[platform]) return;
    setReviewingPriceFor(platform);
    setSelectedPlatforms([platform]);
    window.requestAnimationFrame(() => {
      const override = document.getElementById(`${platform}-override-${field}`);
      const input = override || document.getElementById(field);
      setReviewSection(override ? 'review-marketplaces-heading' : 'review-details-heading');
      input?.scrollIntoView({ block: 'center' });
      input?.focus({ preventScroll: true });
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8 pb-52 sm:pb-0">
      <nav aria-label={reviewCopy.navigation} className="flex flex-wrap gap-2 border-b border-border">
        {[
          ['review-photos-heading', t.sections.images],
          ['review-details-heading', reviewCopy.details],
          ...(showPlatformPreparation ? [['review-marketplaces-heading', reviewCopy.marketplaces]] : []),
        ].map(([id, label]) => (
          <button key={id} type="button" aria-current={reviewSection === id ? "location" : undefined} aria-controls={id} className="min-h-11 rounded-t-md border-b-2 border-transparent px-3 text-sm font-medium hover:border-clay hover:text-clay focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring aria-[current=location]:border-clay aria-[current=location]:text-clay" onClick={() => jumpToSection(id)}>{label}</button>
        ))}
      </nav>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">

        <section className="min-w-0 space-y-4 rounded-lg border border-border bg-card p-4 sm:p-5" aria-labelledby="review-details-heading">
          <h3 id="review-details-heading" tabIndex={-1} className="scroll-mt-24 text-lg font-semibold">{t.sections.itemDetails}</h3>
          {editingIntakeDraft && intake.sku && (
            <p className="ph-no-capture ph-mask break-words text-sm text-muted-foreground">
              {interfaceLanguage === 'pl' ? 'Prywatne SKU' : 'Private SKU'} {intake.sku}
            </p>
          )}

          <div className="space-y-2">
            {renderAiFieldLabel('title', 'title', t.labels.title)}
            <Input
              id="title"
              value={data.title}
              onChange={(e) => updateField('title', e.target.value)}
              disabled={isSubmitting || fieldIsRegenerating('title')}
              required={!editingIntakeDraft}
              className={`h-12 text-base ${fieldIsRegenerating('title') ? 'opacity-60' : ''}`}
            />
          </div>

          <div className="space-y-2">
            {renderAiFieldLabel('description', 'description', t.labels.description)}
            <Textarea
              id="description"
              value={data.description}
              onChange={(e) => updateField('description', e.target.value)}
              className={`min-h-[200px] sm:min-h-[150px] text-base resize-y ${fieldIsRegenerating('description') ? 'opacity-60' : ''}`}
              disabled={isSubmitting || fieldIsRegenerating('description')}
              required={!editingIntakeDraft}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="price" className="text-sm font-medium text-foreground">{t.labels.price}</Label>
              <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-3">
                  <Input
                    id="price"
                    type="number"
                    value={data.price}
                    onChange={(event) => {
                      if (priceInvalid) setPriceInvalid(!event.currentTarget.validity.valid);
                      updateField('price', event.target.value);
                    }}
                    onInvalid={() => setPriceInvalid(true)}
                    aria-invalid={priceInvalid || undefined}
                    aria-describedby={priceInvalid ? 'price-validation' : undefined}
                    disabled={isSubmitting}
                    required={!editingIntakeDraft}
                    className="h-12 text-base"
                    inputMode="decimal"
                    step="0.01"
                    min={isPublishingMode ? 0.01 : editingIntakeDraft ? 0 : undefined}
                  />
                  <Select
                    value={resolveCurrency(data.currency, language)}
                    onValueChange={(value) => updateField('currency', value)}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger id="currency" aria-label={interfaceLanguage === 'pl' ? 'Waluta' : 'Currency'} className="h-12 bg-input border-control text-foreground">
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
              {intake?.price_review && data.price === initialData.price && data.currency === initialData.currency && (
                <p className="text-sm text-attention">{supplierPriceWarning(intake.price_review, interfaceLanguage)}</p>
              )}
              {priceInvalid && (
                <p id="price-validation" role="alert" className="text-sm text-destructive">
                  {interfaceLanguage === 'pl'
                    ? (isPublishingMode ? 'Wpisz cenę większą od zera, maksymalnie z dwoma miejscami po przecinku.' : 'Wpisz cenę z maksymalnie dwoma miejscami po przecinku.')
                    : (isPublishingMode ? 'Enter a price above zero with up to two decimal places.' : 'Enter a price with up to two decimal places.')}
                </p>
              )}
              <DraftPriceCheck title={data.title} currency={resolveCurrency(data.currency, language)}
                condition={data.condition} disabled={isSubmitting}
                onApply={value => { setPriceInvalid(false); updateField('price', value); }} />
              {data.priceRange.min && data.priceRange.max && (
                <p className="text-xs text-muted-foreground mt-1">
                  {t.helper.priceRange
                    .replace('{min}', data.priceRange.min)
                    .replace('{max}', data.priceRange.max)
                    .replace('{currency}', resolveCurrency(data.currency, language))}
                </p>
              )}
            </div>
            <div className="space-y-2">
              {renderPlainFieldLabel('condition', t.labels.condition)}
              <Input
                id="condition"
                value={data.condition ?? ''}
                onChange={(event) => updateField('condition', event.target.value)}
                disabled={isSubmitting}
                className="h-11 text-base"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {showPlatformPreparation && (
              <SecondaryAction type="button" onClick={() => {
                const priceInput = document.getElementById('price');
                if (priceInput instanceof HTMLInputElement && !priceInput.reportValidity()) return;
                jumpToSection('review-marketplaces-heading');
              }}>{reviewCopy.reviewMarketplaces}</SecondaryAction>
            )}
            <BackButtonGhost type="button" onClick={() => jumpToSection('review-photos-heading')}>{reviewCopy.backToPhotos}</BackButtonGhost>
          </div>
        </section>
        <section className="min-w-0 space-y-3 rounded-lg bg-preview p-4 text-inverse sm:p-5" aria-labelledby="review-photos-heading">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">{reviewCopy.preview}</h3>
            {mainPhoto ? (
              <img src={imageUrl(mainPhoto)} alt={data.title} className="aspect-[4/3] w-full rounded-md bg-header object-contain" />
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center rounded-md bg-header text-sm text-inverse/85">{reviewCopy.noPhoto}</div>
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <strong className="min-w-0 break-words">{data.title}</strong>
              {Number.isFinite(price) && <span className="font-semibold tabular-nums">{formatMoney(price, resolveCurrency(data.currency, language))}</span>}
            </div>
            {data.description && <p className="whitespace-pre-line break-words text-sm text-inverse/85">{data.description}</p>}
          </div>
          <h3 id="review-photos-heading" tabIndex={-1} className="scroll-mt-24 border-t border-white/20 pt-3 text-lg font-semibold">{t.sections.images}</h3>
          {!mainPhoto && (
            <p className="text-sm">{interfaceLanguage === 'pl'
              ? 'Przed publikacją dodaj co najmniej jedno zdjęcie.'
              : 'Add at least one photo before publishing.'}</p>
          )}
          <ImageUploader
            images={data.images}
            onChange={(images) => updateField('images', images)}
            isDisabled={isSubmitting || isEnhancingImage}
            language={language}
            onEnhanceImage={(data.draft_id || editItemId) && data.images.length < 10 ? handleEnhanceImage : undefined}
            enhancingImageId={enhancingImageId}
          />
        </section>
      </div>

      {showPlatformPreparation && (
        <section className="space-y-4 rounded-lg border border-border bg-card p-4 sm:p-5" aria-labelledby="review-marketplaces-heading">
          <h3 id="review-marketplaces-heading" tabIndex={-1} className="scroll-mt-24 text-lg font-semibold">{reviewCopy.marketplaces}</h3>
          {renderPlatformPreparation()}
        </section>
      )}
      
      {allegroBlocked && (
        <AllegroSellerSetup
          settings={sellerSettings.data}
          polish={interfaceLanguage === 'pl'}
          failed={sellerSettings.isError}
          retry={() => void sellerSettings.refetch()}
        />
      )}

      {Object.keys(publishOutcomes).length > 0 && (
        <PublishOutcome
          outcomes={publishOutcomes}
          platformNames={t.platforms}
          language={interfaceLanguage}
          busy={isSubmitting}
          onReviewPrice={focusPriceReview}
          onRetry={platform => {
            setSelectedPlatforms([platform]);
            window.requestAnimationFrame(() => {
              const submit = document.getElementById('review-listing-submit');
              if (submit instanceof HTMLButtonElement) {
                submit.focus();
                submit.form?.requestSubmit(submit);
              }
            });
          }}
          onOpenListing={() => navigateAfterCompletion(
            getLocalizedPathForCurrentLanguage(resultItemId ? `/user/items/${resultItemId}` : '/user/items'), 0
          )}
        />
      )}

      {/* Sticky Action Buttons - Mobile Optimized */}
      <div className="fixed bottom-0 left-0 right-0 border-t border-border bg-card px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:relative sm:bg-transparent sm:border-0 sm:p-0 z-50">
        {emptyDraft && (
          <p role="status" className="mb-2 text-sm text-attention">{interfaceLanguage === 'pl'
            ? 'Dodaj zdjęcie, tytuł lub opis, aby zapisać szkic.'
            : 'Add a photo, title or description to save this draft.'}</p>
        )}
        <div className={`mx-auto flex max-w-7xl gap-3 sm:flex-row sm:justify-between ${mode === 'add' ? 'items-center' : 'flex-col-reverse'}`}>
          <BackButtonGhost
            type="button" 
            onClick={onBack} 
            disabled={isSubmitting || isEnhancingImage || !!regeneratingField}
            className={`h-12 sm:h-10 sm:w-auto text-base sm:text-sm ${mode === 'add' ? 'shrink-0' : 'w-full'}`}
          >
            {batchRow ? (interfaceLanguage === 'pl' ? 'Wróć do partii' : 'Back to batch') : t.buttons.back}
          </BackButtonGhost>
          
          <div className="flex flex-1 flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            {(mode === 'republish' || (mode === 'add' && data.draft_id) || (!isPublishingMode && canSaveAndUpdateMarketplaces)) && (
              <SecondaryAction
                type="button"
                onClick={handleSaveChanges}
                disabled={cannotSubmit}
                className="h-12 min-h-0 px-6 py-2 sm:h-10 text-base sm:text-sm font-semibold"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 sm:h-4 sm:w-4 animate-spin" />
                    {t.buttons.saving}
                  </>
                ) : (
                  t.buttons.saveChanges
                )}
              </SecondaryAction>
            )}

            {canSaveAndUpdateMarketplaces && isPublishingMode && (
              <SecondaryAction
                type="button"
                onClick={handleSaveAndUpdateChanges}
                disabled={cannotSubmit || !data.images.length}
                className="h-12 min-h-0 px-6 py-2 sm:h-10 text-base sm:text-sm font-semibold"
              >
                {isSavingAndUpdating ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 sm:h-4 sm:w-4 animate-spin" />
                    {t.buttons.savingAndUpdating}
                  </>
                ) : (
                  saveAndUpdateLabel
                )}
              </SecondaryAction>
            )}

            {canSaveAndUpdateMarketplaces && !isPublishingMode && (
              <AddItemButton
                type="button"
                sizeVariant="md"
                onClick={handleSaveAndUpdateChanges}
                disabled={cannotSubmit || !data.images.length}
                className="h-12 sm:h-10 w-full sm:w-auto text-base sm:text-sm font-semibold"
              >
                {isSavingAndUpdating ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 sm:h-4 sm:w-4 animate-spin" />
                    {t.buttons.savingAndUpdating}
                  </>
                ) : (
                  saveAndUpdateLabel
                )}
              </AddItemButton>
            )}

            {(isPublishingMode || !canSaveAndUpdateMarketplaces) && (
              <AddItemButton
                id="review-listing-submit"
                type="submit"
                sizeVariant="md"
                disabled={
                  cannotSubmit ||
                  missingPublishPhoto ||
                  allegroBlocked ||
                  (isPublishingMode &&
                    (selectedPlatforms.length === 0 ||
                      hasInsufficientPublishCredits))
                }
                className="h-12 sm:h-10 w-full sm:w-auto text-base sm:text-sm font-semibold"
              >
                {isPublishing ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 sm:h-4 sm:w-4 animate-spin" />
                    {t.buttons.publishing}
                  </>
                ) : isSaving && !isPublishingMode ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 sm:h-4 sm:w-4 animate-spin" />
                    {t.buttons.updating}
                  </>
                ) : isPublishingMode && hasInsufficientPublishCredits ? (
                  <>
                    <CreditCard className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                    {t.buttons.insufficientCredits}
                  </>
                ) : (
                  isPublishingMode ? t.buttons.publish : t.buttons.update
                )}
              </AddItemButton>
            )}
          </div>
        </div>
      </div>
      
      <AlertDialog
        open={!!pendingOlxCountryCode}
        onOpenChange={(open) => {
          if (!open) {
            setPendingOlxCountryCode(null);
          }
        }}
      >
        <AlertDialogContent className="bg-popover border-control">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">
              {t.marketplaceRequirements.changeOlxCountryTitle}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-foreground">
              {t.marketplaceRequirements.changeOlxCountryDescription}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-control bg-input text-foreground hover:bg-muted">
              {t.marketplaceRequirements.keepOlxCountry}
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <SecondaryAction
                type="button"
                onClick={confirmOlxCountryChange}
                className="min-h-[44px] border-control bg-attention-surface px-5 py-2 text-attention hover:bg-attention-surface hover:border-control"
              >
                {t.marketplaceRequirements.changeOlxCountry}
              </SecondaryAction>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {enhancementPreview && (
        <EnhancementPreview
          original={enhancementPreview.original}
          enhanced={enhancementPreview.enhanced}
          language={interfaceLanguage}
          onKeepOriginal={() => setEnhancementPreview(undefined)}
          onCloseAutoFocus={event => {
            const photo = document.querySelector<HTMLElement>(`[data-photo-id="${CSS.escape(enhancementPreview.photoId)}"]`);
            if (photo) {
              event.preventDefault();
              photo.focus();
            }
          }}
          onUseEnhanced={() => {
            const url = enhancementPreview.enhanced;
            setData(current => ({
              ...current,
              images: current.images.some(photo => imageUrl(photo) === url) || current.images.length >= 10
                ? current.images
                : [...current.images, { id: url, url, preview: url, isUploaded: true, enhanced: true }],
            }));
            setEnhancementPreview(undefined);
          }}
        />
      )}

      <AlertDialog open={publishConfirmationOpen} onOpenChange={setPublishConfirmationOpen}>
        <AlertDialogContent
          className="max-h-[calc(100dvh-1rem)] max-w-[30rem] overflow-y-auto bg-card max-sm:bottom-0 max-sm:top-auto max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-t-xl"
          onCloseAutoFocus={event => {
            event.preventDefault();
            document.getElementById('review-listing-submit')?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{t.publishConfirmation.title}</AlertDialogTitle>
            <AlertDialogDescription>{t.publishConfirmation.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <dl className="grid gap-3 rounded-lg border border-border bg-background p-4 text-sm">
            {selectedPlatforms.map(platform => {
              const fields = (platformOverrides[platform] as { field_overrides?: PlatformFieldOverrides })?.field_overrides;
              return (
                <div key={platform} className="min-w-0 space-y-1">
                  <dt className="font-semibold">
                    {t.platforms[platform]}{platform === 'olx' && ` · ${selectedOlxCountryCode}`}
                  </dt>
                  <dd className="break-words">{fields?.title || data.title}</dd>
                  <dd className="font-medium">{fields?.price ?? data.price} {resolveCurrency(fields?.currency || data.currency, language)}</dd>
                </div>
              );
            })}
            <div>
              <dt className="text-muted-foreground">{t.credits.publishingCost}</dt>
              <dd className="font-medium">{t.credits.oneCredit}</dd>
            </div>
          </dl>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.buttons.back}</AlertDialogCancel>
            <AlertDialogAction type="button" onClick={() => { void submitListing(); }}>
              {t.publishConfirmation.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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

export default ReviewItemForm;
