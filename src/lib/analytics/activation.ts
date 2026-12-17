import type { Platform } from '@/types/item';
import posthogClient from 'posthog-js';
import { hasOptionalCookieConsent } from '../cookie-consent';
import { isOptionalAnalyticsReady } from './optional-consent';

type PostHogLike = {
  capture: (eventName: string, properties?: Record<string, unknown>) => void;
} | null | undefined;

export type ActivationEventName =
  | 'registration_completed'
  | 'account_connected'
  | 'draft_created'
  | 'publish_attempted'
  | 'publish_succeeded'
  | 'publish_failed'
  | 'first_live_listing_created'
  | 'activation_guide_cta_clicked';

const FIRST_LIVE_LISTING_KEY_PREFIX = 'flipit:first-live-listing-created';

export function captureActivationEvent(
  posthog: PostHogLike,
  eventName: ActivationEventName,
  properties: Record<string, unknown> = {}
) {
  if (!posthog) return;

  posthog.capture(eventName, {
    source: 'flipit_web',
    ...properties,
  });
}

export function captureRegistration(method: 'email' | 'google' | 'facebook', created: boolean) {
  if (created !== true || !isOptionalAnalyticsReady()) return;

  try {
    if (!hasOptionalCookieConsent()) return;
    captureActivationEvent(posthogClient, 'registration_completed', { registration_method: method });
  } catch {
    // A blocked analytics client must never turn a successful signup into an error.
  }
}

export function captureFirstLiveListingCreated(
  posthog: PostHogLike,
  userId: string | number | undefined,
  properties: {
    draft_id?: string;
    platforms: Platform[];
    platform_count: number;
  }
) {
  const storageKey = `${FIRST_LIVE_LISTING_KEY_PREFIX}:${userId || 'anonymous'}`;

  try {
    if (window.localStorage.getItem(storageKey)) {
      return;
    }
    window.localStorage.setItem(storageKey, '1');
  } catch {
    // If storage is unavailable, still emit the event for the current session.
  }

  captureActivationEvent(posthog, 'first_live_listing_created', properties);
}
