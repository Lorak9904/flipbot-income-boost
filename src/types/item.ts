
export interface ItemImage {
  id: string;
  url: string;
  // Local preview (blob:) to keep image visible even if CDN URL fails
  preview?: string;
  file?: File;
  isUploaded: boolean;
  isCompressing?: boolean;
  isUploading?: boolean;
  progress?: number;
  enhanced?: boolean; // 🍌 Flag for nano banana enhanced images
}

export type UserItemImage =
  | string
  | {
      url?: string;
      preview?: string;
      cdn_url?: string;
      [key: string]: unknown;
    };

export interface ItemFormData {
  // Simplified: only optional title and expected_price
  title?: string;
  expected_price?: string;
  currency?: string;
  images: ItemImage[];
  // All other fields (brand, description, condition, category, size, gender) are AI-generated
}

export interface GeneratedItemData {
  title: string;
  description: string;
  brand: string;
  condition: string;
  category: string;
  price: string;
  currency: string;
  catalog_path?: string;
  size?: string;
  gender?: string;
  draft_id?: string;
  pendingPlatforms?: Platform[];
  platform_listing_overrides?: PlatformOverrides;
  priceRange: {
    min: string;
    max: string;
  };
  images: ItemImage[];
}

export type Platform = 'facebook' | 'olx' | 'vinted' | 'ebay' | 'allegro' | 'etsy';

export interface PlatformFieldOverrides {
  title?: string;
  description?: string;
  price?: string | number;
  currency?: string;
  brand?: string;
  condition?: string;
  category?: string;
  size?: string;
}

export type PlatformDynamicAttributeValue =
  | string
  | number
  | Array<string | number>
  | {
      valuesIds?: Array<string | number>;
      value_ids?: Array<string | number>;
      values?: Array<string | number>;
      valueId?: string | number;
      value?: string | number;
      rangeValue?: Record<string, unknown> | null;
    };

export type MarketplaceAttributeInputType = 'text' | 'select' | 'multi_select' | 'number';

export interface MarketplaceAttributeOption {
  value: string | number;
  label: string;
  description?: string;
}

export interface MarketplaceAttributeField {
  key: string;
  platform: Platform;
  native_code?: string;
  native_id?: string | number;
  label: string;
  required: boolean;
  input_type: MarketplaceAttributeInputType;
  type?: MarketplaceAttributeInputType;
  options?: MarketplaceAttributeOption[];
  selection_type?: string;
  selection_limit?: number;
  source?: string;
  description?: string;
  placeholder?: string;
  metadata?: Record<string, unknown>;
}

export interface MarketplaceAttributeValue {
  native_code?: string;
  native_id?: string | number;
  value_id?: string | number;
  value_ids?: Array<string | number>;
  value?: string | number;
  values?: Array<string | number> | string | number;
}

export interface MarketplaceAttributeState {
  platform: Platform;
  category_id?: string | number | null;
  fields: MarketplaceAttributeField[];
  values: Record<string, MarketplaceAttributeValue>;
}

export type MarketplaceAttributes = Partial<Record<Platform, MarketplaceAttributeState>>;

export interface AllegroProductParameterSnapshot {
  id: string;
  name?: string;
  values?: Array<string | number>;
  valuesIds?: Array<string | number>;
  valuesLabels?: string[];
  unit?: string | null;
  options?: Record<string, unknown>;
}

export interface PlatformOverrides {
  olx?: {
    /** OLX-only write marker: replace this block; the backend strips the marker before storage. */
    _replace?: true;
    country_code?: string;
    country?: string;
    category_id?: number | string;
    category_path?: string;
    /** Dynamic attribute values (key -> value) fetched from platform metadata */
    attributes?: Record<string, PlatformDynamicAttributeValue>;
    location?: {
      city_id?: number | string;
      district_id?: number | string;
      city_name?: string;
      district_name?: string;
    };
    ad_delivery?: {
      delivery_package_ids?: Array<string | number>;
    };
    /** Optional per-platform listing field overrides */
    field_overrides?: PlatformFieldOverrides;
  };
  vinted?: {
    catalog_id?: number | string;
    attribute_values?: Record<string, MarketplaceAttributeValue>;
    /** Optional per-platform listing field overrides */
    field_overrides?: PlatformFieldOverrides;
  };
  ebay?: {
    category_path?: string;
    category_id?: string;
    marketplace_id?: string;
    /** Dynamic attribute values (aspects) for eBay */
    attributes?: Record<string, PlatformDynamicAttributeValue>;
    /** Optional per-platform listing field overrides */
    field_overrides?: PlatformFieldOverrides;
  };
  allegro?: {
    category_id?: string | number;
    category_path?: string;
    marketplace_id?: string;
    product_id?: string;
    product_name?: string;
    product_image_url?: string;
    product_category_path?: string;
    product_parameters?: AllegroProductParameterSnapshot[];
    /** Dynamic parameter values for Allegro payload overrides */
    attributes?: Record<string, PlatformDynamicAttributeValue>;
    /** Optional per-platform listing field overrides */
    field_overrides?: PlatformFieldOverrides;
  };
  etsy?: {
    taxonomy_id?: string | number;
    category_id?: string | number;
    category_path?: string;
    /** Dynamic property values for Etsy listing properties */
    attributes?: Record<string, PlatformDynamicAttributeValue>;
    attribute_values?: Record<string, PlatformDynamicAttributeValue>;
    /** Optional per-platform listing field overrides */
    field_overrides?: PlatformFieldOverrides;
    shipping_profile_id?: string;
    return_policy_id?: string;
    readiness_state_id?: string;
    who_made?: string;
    when_made?: string;
    is_supply?: boolean;
    should_auto_renew?: boolean;
  };
  [key: string]: unknown;
}

// Backend API types for user items
export type ItemStatus = 'draft' | 'active' | 'inactive' | 'sold' | 'expired' | 'removed' | 'blocked';
export type ItemStatusGroup = 'live' | 'drafts' | 'needs_attention' | 'sold_ended';

export interface PublishRecoveryResult {
  code?: string;
  reason?: string;
  detail?: string;
  error_code?: string;
  action_required?: string;
  action_key?: string;
}

export interface PlatformPublishResult extends PublishRecoveryResult {
  platform: Platform;
  status: 'pending' | 'success' | 'removed' | 'error';
  status_code?: number;
  message?: string;
  external_id?: string;
  listing_url?: string;
  error_code?: string;
  action_required?: string;
  retryable?: boolean;
  response?: {
    reason?: string;
    detail?: string;
    error_code?: string;
    action_required?: string;
    retryable?: boolean;
    provider_reason?: string;
    [key: string]: unknown;
  };
  marketplace_account_key?: string;
  marketplace_country?: string;
  created_at?: string;
  updated_at?: string;
  // Legacy fields for backwards compatibility
  success?: boolean;
  post_id?: string;
  error_message?: string;
  published_at?: string;
}

export interface PublishItemResult extends PublishRecoveryResult {
  uuid?: string;
  platforms?: Partial<Record<Platform, string>>;
  platform_details?: Partial<Record<Platform, PlatformPublishResult>>;
}

export interface PlatformLifecycleStatus {
  dirty?: boolean | null;
  last_synced_at?: string | null;
  last_payload_hash?: string | null;
  last_operation_type?: string;
  last_result?: 'pending' | 'success' | 'error' | null;
  last_direction?: string | null;
  last_attempted_at?: string | null;
  last_completed_at?: string | null;
  last_success_at?: string | null;
  listing_url?: string | null;
  external_listing_id?: string | null;
  last_error_message?: string | null;
}

export interface LifecycleEvent {
  id?: number;
  platform: Platform;
  operation_type: string;
  direction?: 'push' | 'pull' | string;
  status: 'pending' | 'success' | 'error';
  attempted_at?: string;
  completed_at?: string;
  error_message?: string | null;
  listing_url?: string | null;
  [key: string]: unknown;
}

/** Per-platform sync status (dirty/clean + timestamps) */
export interface PlatformSyncStatus {
  dirty: boolean;
  last_synced_at?: string | null;
  last_payload_hash?: string | null;
}

export interface SupplierPriceReview {
  as_of: string | null;
}

export interface UserItem {
  uuid: string;
  intake_sku?: string;
  title: string;
  description: string;
  price: string;
  currency?: string;
  brand?: string;
  condition?: string;
  category?: string;
  size?: string;
  gender?: string;
  status: ItemStatus;  // draft, active, inactive, sold, expired, removed, blocked
  stage?: 'draft' | 'published';  // High-level stage for UI display
  images: UserItemImage[];
  platforms: Platform[];
  publish_results?: PlatformPublishResult[];
  created_at?: string;
  updated_at?: string;
  published_at?: string;
  // Enriched analysis fields
  analysis?: Record<string, unknown> & { draft_intake?: { price_review?: SupplierPriceReview } };
  description_full?: string;
  dimensions_cm?: Record<string, unknown>;
  weight_kg?: number;
  shipping_advice?: Record<string, unknown>;
  catalog_path?: string;
  platform_listing_overrides?: PlatformOverrides;
  marketplace_attributes?: MarketplaceAttributes;
  /** Per-platform sync status: {platform: {dirty, last_synced_at, last_payload_hash}} */
  platform_sync_status?: Record<Platform, PlatformSyncStatus>;
  platform_lifecycle_status?: Partial<Record<Platform, PlatformLifecycleStatus>>;
  recent_lifecycle_events?: LifecycleEvent[];
}

export interface UserItemsListResponse {
  items: UserItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ItemStats {
  total_items: number;
  draft_items: number;
  published_items: number;
  by_platform: Record<Platform, number>;
  publish_success_rate: number;
  total_errors: number;
}

export type ListingStatisticStatus = 'success' | 'unsupported' | 'error' | 'no_data' | 'not_published';
export type ListingStatisticMetricKind = 'count' | 'rate';

export interface ListingStatisticMetric {
  key: string;
  label: string;
  value: number | null;
  kind: ListingStatisticMetricKind;
  unit?: string;
  previous_value?: number | null;
  delta_value?: number | null;
  delta_percent?: number | null;
}

export interface ListingStatisticsTimeseriesPoint {
  captured_at: string;
  metrics: Record<string, number | null>;
}

export interface ListingPlatformStatisticsPayload {
  platform: Platform;
  status: ListingStatisticStatus;
  external_id?: string | null;
  source?: string;
  captured_at?: string | null;
  metrics: {
    summary: ListingStatisticMetric[];
    timeseries: ListingStatisticsTimeseriesPoint[];
    native?: Record<string, unknown>;
  };
  snapshot_id?: number;
  error_code?: string;
  message?: string;
  latest?: ListingPlatformStatisticsPayload;
  latest_success?: ListingPlatformStatisticsPayload;
}

export interface ListingStatisticsResponse {
  item_id: string;
  refreshed: boolean;
  platforms: Partial<Record<Platform, ListingPlatformStatisticsPayload>>;
}

export interface PlatformStatisticsItem {
  item_id: string;
  title: string;
  platform: Platform;
  status: ListingStatisticStatus;
  message?: string;
  external_id?: string | null;
  listing_url?: string | null;
  captured_at?: string | null;
  metrics: ListingStatisticMetric[];
}

export interface PlatformStatisticsResponse {
  platform: Platform;
  supported: boolean;
  summary: ListingStatisticMetric[];
  items: PlatformStatisticsItem[];
}

// Extended GeneratedItemData with dynamic Vinted fields
export interface GeneratedItemDataWithVinted extends GeneratedItemData {
  marketplace_attributes?: MarketplaceAttributes;
  // Vinted-optimized content (LLM-generated for Vinted platform)
  vinted_title?: string;       // Vinted-optimized title (used during publishing)
  vinted_description?: string; // Vinted-optimized description (used during publishing)
  vinted_condition?: number;   // Vinted condition code (1-6, used during publishing)
  vinted_category_id?: number; // Vinted catalog ID
  // Important AI-generated fields for publishing
  brand_id?: number;           // Vinted brand ID (looked up from brand database)
  brand_title?: string;        // Resolved brand name
  brand_confidence?: string;   // Provider mapping result, e.g. exact or none
  brand_match_reason?: string; // Why a provider mapping was or was not selected
  model_id?: number;           // Vinted model ID (for laptops/electronics)
  package_size_id?: number;    // Shipping package size ID (1=small, 2=medium, 3=large)
  package_size?: string;       // Package size string ('small', 'medium', 'large')
  // 🍌 Nano Banana enhanced images
  enhanced_images?: string[];  // Array of R2 URLs for AI-enhanced product photos
}
