import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { GeneratedItemDataWithVinted, Platform } from '@/types/item';
import { Loader2 } from 'lucide-react';
import { SEOHead } from '@/components/SEOHead';
import { getTranslations, getCurrentLanguage, getLocalizedPathForCurrentLanguage } from '@/components/language-utils';
import { addItemTranslations } from '@/utils/translations/add-item-translations';
import { fetchItemDetail } from '@/lib/api/items';
import { applyCheckedPrice } from '@/lib/price-check-draft';
import { hasIntakeWork, readIntakeSession } from '@/lib/draft-intake';
import {
  fetchPlatformHealth,
  toPlatformConnectedMap,
  type PlatformHealthResponse,
} from '@/lib/api/platform-health';
import type { ReviewItemFormMode } from '@/components/review-item-form-mode';
import { getPublishedPlatforms, toReviewFormData } from '@/lib/items/review-form-adapter';
import { ListingEditorCore } from '@/components/listing-editor/ListingEditorCore';
import { useQuery } from '@tanstack/react-query';
import { platformCapabilitiesQueryOptions } from '@/lib/api/platform-capabilities';
import {
  clearListingEditorDraft,
  persistListingEditorDraft,
  readListingEditorDraft,
  type AddItemFormSnapshot,
  type ReviewItemFormSnapshot,
} from '@/lib/listing-editor-draft';

const AddItemPage = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  // The same route hosts add, edit and publish. Never reuse form state across them.
  return <ListingEditorPage key={`${user?.id}:${searchParams}`} searchParams={searchParams} />;
};

const ListingEditorPage = ({ searchParams }: { searchParams: URLSearchParams }) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const language = getCurrentLanguage();
  const t = getTranslations(addItemTranslations);
  const {
    data: capabilityResponse,
    isError: capabilitiesFailed,
  } = useQuery({
    ...platformCapabilitiesQueryOptions(),
    enabled: isAuthenticated,
  });
  const [step, setStep] = useState<'add' | 'review'>('add');
  const [generatedData, setGeneratedData] = useState<GeneratedItemDataWithVinted | null>(null);
  const [addItemSnapshot, setAddItemSnapshot] = useState<AddItemFormSnapshot | undefined>();
  const [reviewSnapshot, setReviewSnapshot] = useState<ReviewItemFormSnapshot | undefined>();
  const [sessionDraftReady, setSessionDraftReady] = useState(false);
  const [editItemId, setEditItemId] = useState<string | null>(null);
  const [publishedPlatforms, setPublishedPlatforms] = useState<Platform[]>([]);
  const [connectedPlatforms, setConnectedPlatforms] = useState<Record<Platform, boolean>>({
    facebook: false,
    olx: false,
    vinted: false,
    ebay: false,
    allegro: false,
    etsy: false,
  });
  const [platformHealth, setPlatformHealth] = useState<PlatformHealthResponse['platforms'] | null>(null);
  const [isCheckingPlatformConnections, setIsCheckingPlatformConnections] = useState(true);
  const [platformConnectionCheckFailed, setPlatformConnectionCheckFailed] = useState(false);
  const editId = searchParams.get('edit');
  const editorModeParam = searchParams.get('mode');
  const publishParam = searchParams.get('publish');
  const priceCheck = !editId && !editorModeParam && !publishParam ? searchParams.get('priceCheck') : null;
  const handledPriceCheck = useRef<string | null>(null);
  const publishPlatform = (['facebook', 'olx', 'vinted', 'ebay', 'allegro', 'etsy'] as Platform[]).includes(publishParam as Platform)
    ? (publishParam as Platform)
    : null;
  const reviewMode: ReviewItemFormMode = editId
    ? (editorModeParam === 'republish' || publishPlatform ? 'republish' : 'edit')
    : 'add';
  const intakeRows = useMemo(() => user?.id ? readIntakeSession(user.id) : [], [user?.id]);
  const batchRow = reviewMode === 'edit' && searchParams.get('fromBatch') === '1'
    ? intakeRows.find(row => row.state === 'saved' && row.draftId === editId)
    : undefined;

  useEffect(() => {
    if (isLoading || !isAuthenticated || !user?.id) {
      return;
    }

    if (priceCheck) {
      if (handledPriceCheck.current === priceCheck) return;
      handledPriceCheck.current = priceCheck;
      const result = applyCheckedPrice(priceCheck, user.id);
      if (result !== 'applied') {
        const pl = language === 'pl';
        toast({
          title: pl ? 'Nie przeniesiono ceny' : 'Price not transferred',
          description: result === 'conflict'
            ? (pl ? 'Dokończ rozpoczęty szkic, zanim utworzysz kolejny.' : 'Finish your current draft before starting another.')
            : (pl ? 'Sprawdź cenę ponownie w tej karcie.' : 'Check the price again in this tab.'),
        });
      }
      navigate(getLocalizedPathForCurrentLanguage(result === 'applied' ? '/add-item' : '/user/items'), { replace: true });
      return;
    }

    const savedDraft = !editId && hasIntakeWork(intakeRows) ? null : readListingEditorDraft(user.id);
    if (!editId && savedDraft?.kind === 'add') {
      setAddItemSnapshot(savedDraft.data);
    }
    if (
      savedDraft?.kind === 'review' &&
      savedDraft.data.editItemId === (editId || undefined)
    ) {
      setGeneratedData(savedDraft.data.data);
      setReviewSnapshot(savedDraft.data);
      setEditItemId(savedDraft.data.editItemId || null);
      setPublishedPlatforms(savedDraft.data.publishedPlatforms || []);
      setStep('review');
    }
    setSessionDraftReady(true);
  }, [editId, intakeRows, isAuthenticated, isLoading, language, navigate, priceCheck, toast, user?.id]);

  const redirectToLoginWithReturn = useCallback(() => {
    const returnTo = `${window.location.pathname}${window.location.search}`;
    navigate(`${getLocalizedPathForCurrentLanguage('/login')}?returnTo=${encodeURIComponent(returnTo)}`, { replace: true });
  }, [navigate]);

  useEffect(() => {
    const token = localStorage.getItem('flipit_token');
    if (!token) {
      toast({
        title: t.authRequired,
        description: t.authMessage,
        variant: "destructive",
      });
      redirectToLoginWithReturn();
      return;
    }

    if (!isLoading && !isAuthenticated) {
      toast({
        title: t.authRequired,
        description: t.authMessage,
      });
      redirectToLoginWithReturn();
      return;
    }

    let active = true;
    const fetchConnectedPlatforms = async () => {
      setIsCheckingPlatformConnections(true);
      setPlatformConnectionCheckFailed(false);
      try {
        const health = await fetchPlatformHealth();
        if (!active) return;
        setPlatformHealth(health.platforms);
        setConnectedPlatforms(toPlatformConnectedMap(health.platforms));
      } catch (error) {
        if (!active) return;
        setPlatformHealth(null);
        if (error instanceof Error && error.message.includes('Authentication')) {
          toast({
            title: t.sessionExpired,
            description: t.sessionMessage,
            variant: "destructive",
          });
          redirectToLoginWithReturn();
          return;
        }
        setPlatformConnectionCheckFailed(true);
        console.error('Error fetching connected platforms:', error);
      } finally {
        if (active) setIsCheckingPlatformConnections(false);
      }
    };

    if (isAuthenticated) {
      fetchConnectedPlatforms();
    }
    return () => { active = false; };
  }, [
    isAuthenticated,
    isLoading,
    redirectToLoginWithReturn,
    toast,
    t.authMessage,
    t.authRequired,
    t.sessionExpired,
    t.sessionMessage,
  ]);

  const hasConnectedPlatform = Object.values(connectedPlatforms).some(Boolean);
  const showNoPlatformConnectionNotice =
    step === 'add' &&
    !editId &&
    !isCheckingPlatformConnections &&
    !platformConnectionCheckFailed &&
    !hasConnectedPlatform;

  useEffect(() => {
    if (!isAuthenticated || !editId || !sessionDraftReady) {
      return;
    }

    if (reviewSnapshot?.editItemId === editId) return;

    let active = true;
    const loadEditItem = async () => {
      try {
        const item = await fetchItemDetail(editId);
        if (!active) return;
        const transformed = toReviewFormData(item);
        if (reviewMode === 'edit' && item.status === 'draft' && item.analysis?.draft_intake) {
          setReviewSnapshot({
            data: transformed, editItemId: item.uuid,
            intake: { sku: item.intake_sku || '', price_review: item.analysis.draft_intake.price_review },
          });
        }
        setGeneratedData(transformed);
        setEditItemId(item.uuid);
        setPublishedPlatforms(getPublishedPlatforms(item));

        setStep('review');
      } catch (error) {
        if (!active) return;
        const errorMessage = error instanceof Error ? error.message : t.toast.loadError;
        toast({
          title: t.toast.loadErrorTitle,
          description: errorMessage,
          variant: "destructive",
        });
        navigate(getLocalizedPathForCurrentLanguage(batchRow ? '/add-item' : '/user/items'), { replace: true });
      }
    };

    loadEditItem();
    return () => { active = false; };
  }, [
    batchRow,
    editId,
    isAuthenticated,
    navigate,
    reviewMode,
    reviewSnapshot,
    sessionDraftReady,
    t.toast.loadError,
    t.toast.loadErrorTitle,
    toast,
  ]);
  
  const handleComplete = (data: GeneratedItemDataWithVinted) => {
    const nextReviewSnapshot: ReviewItemFormSnapshot = { data };
    setGeneratedData(data);
    setReviewSnapshot(nextReviewSnapshot);
    setAddItemSnapshot(undefined);
    persistListingEditorDraft(user?.id, {
      version: 1,
      kind: 'review',
      data: nextReviewSnapshot,
    });
    setStep('review');
  };
  
  const handleBack = () => {
    if (editId) {
      clearListingEditorDraft(user?.id);
      if (batchRow) navigate(getLocalizedPathForCurrentLanguage('/add-item'), { replace: true });
      else navigate(getLocalizedPathForCurrentLanguage(`/user/items/${editId}`));
      return;
    }
    clearListingEditorDraft(user?.id);
    setAddItemSnapshot(undefined);
    setReviewSnapshot(undefined);
    setStep('add');
  };
  
  if (isLoading || !sessionDraftReady || (editId && step !== 'review') || priceCheck) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <SEOHead
          title={`${t.pageTitle} | FlipIt`}
          description={t.addCard.description}
          robots="noindex, nofollow"
        />

        <div className="container mx-auto py-12">
          <div className="flex justify-center items-center min-h-[50vh]">
            <Loader2 className="h-12 w-12 animate-spin text-clay" />
          </div>
        </div>
      </div>
    );
  }

  const editorContent = (
    <ListingEditorCore
      step={step}
      pageTitle={t.pageTitle}
      reviewTitle={t.reviewTitle}
      reviewCardDescription={t.reviewCard.description}
      language={language}
      generatedData={generatedData}
      reviewMode={reviewMode}
      batchRow={batchRow}
      connectedPlatforms={connectedPlatforms}
      platformHealth={platformHealth}
      capabilities={capabilityResponse?.marketplaces}
      capabilitiesFailed={capabilitiesFailed}
      showNoPlatformConnectionNotice={showNoPlatformConnectionNotice}
      platformConnectionNotice={t.platformConnectionNotice}
      onComplete={handleComplete}
      onBack={handleBack}
      editItemId={editItemId || undefined}
      publishedPlatforms={publishedPlatforms}
      publishPlatform={publishPlatform || undefined}
      addItemSnapshot={addItemSnapshot}
      reviewSnapshot={reviewSnapshot}
      shouldPersistDraft={sessionDraftReady}
    />
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEOHead
        title={`${step === 'add' ? t.pageTitle : t.reviewTitle} | FlipIt`}
        description={step === 'add' ? t.addCard.description : t.reviewCard.description}
        robots="noindex, nofollow"
      />
      {editorContent}
    </div>
  );
};

export default AddItemPage;
