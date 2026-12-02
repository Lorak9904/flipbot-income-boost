import { useEffect, useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SecondaryAction } from '@/components/ui/button-presets';
import type { Platform, PlatformFieldOverrides, PlatformOverrides } from '@/types/item';
import { SUPPORTED_CURRENCIES, resolveCurrency } from '@/lib/currency';
import { reviewItemFormTranslations } from '@/utils/translations/review-item-form-translations';

interface BaseListingValues {
  title: string;
  description: string;
  price: string;
  currency: string;
}

interface PlatformFieldOverridesSectionProps {
  selectedPlatforms: Platform[];
  platformOverrides: PlatformOverrides;
  baseValues: BaseListingValues;
  language?: string;
  disabled?: boolean;
  onFieldChange: (platform: 'olx' | 'vinted' | 'ebay' | 'allegro' | 'etsy', field: keyof PlatformFieldOverrides, value: string) => void;
  onClearPlatformOverrides: (platform: 'olx' | 'vinted' | 'ebay' | 'allegro' | 'etsy') => void;
}

type OverridePlatform = 'olx' | 'vinted' | 'ebay' | 'allegro' | 'etsy';

const OVERRIDABLE_PLATFORMS: OverridePlatform[] = ['olx', 'vinted', 'ebay', 'allegro', 'etsy'];

const PLATFORM_LABELS: Record<OverridePlatform, string> = {
  olx: 'OLX',
  vinted: 'Vinted',
  ebay: 'eBay',
  allegro: 'Allegro',
  etsy: 'Etsy',
};

function hasFieldOverrides(overrides: PlatformFieldOverrides | undefined): boolean {
  if (!overrides || typeof overrides !== 'object') {
    return false;
  }
  return Object.values(overrides).some((value) => {
    if (value === null || value === undefined) {
      return false;
    }
    if (typeof value === 'string') {
      return value.trim().length > 0;
    }
    return true;
  });
}

function basePlaceholder(
  copy: (typeof reviewItemFormTranslations)['en']['marketplaceCustomization'],
  label: string,
  value: string
): string {
  const trimmed = (value || '').trim();
  if (!trimmed) {
    return copy.usingBaseEmpty(label);
  }
  return copy.usingBase(label, trimmed);
}

export default function PlatformFieldOverridesSection({
  selectedPlatforms,
  platformOverrides,
  baseValues,
  language = 'en',
  disabled = false,
  onFieldChange,
  onClearPlatformOverrides,
}: PlatformFieldOverridesSectionProps) {
  const copy = reviewItemFormTranslations[language === 'pl' ? 'pl' : 'en'].marketplaceCustomization;
  const enabledPlatforms = useMemo(
    () =>
      selectedPlatforms.filter(
        (platform): platform is OverridePlatform =>
          OVERRIDABLE_PLATFORMS.includes(platform as OverridePlatform)
      ),
    [selectedPlatforms]
  );
  const [activePlatform, setActivePlatform] = useState<OverridePlatform | null>(
    enabledPlatforms[0] || null
  );
  const [enabledByPlatform, setEnabledByPlatform] = useState<Record<OverridePlatform, boolean>>({
    olx: hasFieldOverrides(platformOverrides.olx?.field_overrides),
    vinted: hasFieldOverrides(platformOverrides.vinted?.field_overrides),
    ebay: hasFieldOverrides(platformOverrides.ebay?.field_overrides),
    allegro: hasFieldOverrides(platformOverrides.allegro?.field_overrides),
    etsy: hasFieldOverrides(platformOverrides.etsy?.field_overrides),
  });

  useEffect(() => {
    if (!enabledPlatforms.length) {
      setActivePlatform(null);
      return;
    }
    if (!activePlatform || !enabledPlatforms.includes(activePlatform)) {
      setActivePlatform(enabledPlatforms[0]);
    }
  }, [enabledPlatforms, activePlatform]);

  useEffect(() => {
    setEnabledByPlatform((previous) => {
      const next: Record<OverridePlatform, boolean> = {
        olx: false,
        vinted: false,
        ebay: false,
        allegro: false,
        etsy: false,
      };

      for (const platform of enabledPlatforms) {
        next[platform] =
          previous[platform] || hasFieldOverrides(platformOverrides[platform]?.field_overrides);
      }

      if (
        next.olx === previous.olx &&
        next.vinted === previous.vinted &&
        next.ebay === previous.ebay &&
        next.allegro === previous.allegro
        && next.etsy === previous.etsy
      ) {
        return previous;
      }

      return next;
    });
  }, [enabledPlatforms, platformOverrides]);

  if (!enabledPlatforms.length || !activePlatform) {
    return null;
  }

  const renderFields = (platform: OverridePlatform) => {
    const overrides = platformOverrides[platform]?.field_overrides;
    const customEnabled = enabledByPlatform[platform];

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted px-3 py-2">
          <div>
            <p className="text-sm font-medium text-foreground">
              {copy.enable(PLATFORM_LABELS[platform])}
            </p>
            <p className="text-xs text-muted-foreground">
              {copy.description}
            </p>
          </div>
          <Switch
            aria-label={copy.enable(PLATFORM_LABELS[platform])}
            checked={customEnabled}
            onCheckedChange={(checked) => {
              setEnabledByPlatform((previous) => ({
                ...previous,
                [platform]: checked,
              }));
              if (!checked) {
                onClearPlatformOverrides(platform);
              }
            }}
            disabled={disabled}
          />
        </div>

        {customEnabled && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor={`${platform}-override-title`} className="text-sm">{copy.title}</Label>
              <Input
                id={`${platform}-override-title`}
                value={overrides?.title || ''}
                onChange={(event) => onFieldChange(platform, 'title', event.target.value)}
                placeholder={basePlaceholder(copy, copy.title.toLowerCase(), baseValues.title)}
                disabled={disabled}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor={`${platform}-override-description`} className="text-sm">{copy.descriptionLabel}</Label>
              <Textarea
                id={`${platform}-override-description`}
                value={overrides?.description || ''}
                onChange={(event) => onFieldChange(platform, 'description', event.target.value)}
                placeholder={basePlaceholder(copy, copy.descriptionLabel.toLowerCase(), baseValues.description)}
                disabled={disabled}
                className="min-h-[110px]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${platform}-override-price`} className="text-sm">{copy.price}</Label>
              <Input
                id={`${platform}-override-price`}
                type="number"
                min="0.01"
                step="0.01"
                value={overrides?.price?.toString() || ''}
                onChange={(event) => onFieldChange(platform, 'price', event.target.value)}
                placeholder={basePlaceholder(copy, copy.price.toLowerCase(), baseValues.price)}
                disabled={disabled}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${platform}-override-currency`} className="text-sm">{copy.currency}</Label>
              <Select
                value={resolveCurrency(overrides?.currency || baseValues.currency)}
                onValueChange={(value) => onFieldChange(platform, 'currency', value)}
                disabled={disabled}
              >
                <SelectTrigger id={`${platform}-override-currency`} className="bg-input border-control text-foreground">
                  <SelectValue placeholder={baseValues.currency} />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border text-foreground">
                  {SUPPORTED_CURRENCIES.map((currency) => (
                    <SelectItem key={currency} value={currency}>
                      {currency}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{copy.defaultCurrency(baseValues.currency)}</p>
            </div>

            <div className="sm:col-span-2">
              <SecondaryAction
                type="button"
                onClick={() => onClearPlatformOverrides(platform)}
                disabled={disabled}
                className="w-full"
              >
                {copy.reset}
              </SecondaryAction>
            </div>
          </div>
        )}
      </div>
    );
  };

  if (enabledPlatforms.length === 1) {
    return (
      <div className="rounded-lg border border-border bg-card p-4">
        {renderFields(enabledPlatforms[0])}
      </div>
    );
  }

  return (
    <Tabs
      value={activePlatform}
      onValueChange={(value) => {
        if (OVERRIDABLE_PLATFORMS.includes(value as OverridePlatform)) {
          setActivePlatform(value as OverridePlatform);
        }
      }}
    >
      <TabsList className="w-full justify-start bg-muted/60">
        {enabledPlatforms.map((platform) => (
          <TabsTrigger key={platform} value={platform} className="capitalize">
            {PLATFORM_LABELS[platform]}
          </TabsTrigger>
        ))}
      </TabsList>
      {enabledPlatforms.map((platform) => (
        <TabsContent key={platform} value={platform} className="rounded-lg border border-border bg-card p-4">
          {renderFields(platform)}
        </TabsContent>
      ))}
    </Tabs>
  );
}
