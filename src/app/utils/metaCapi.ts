import { createHash } from 'crypto';
import config from '../config';

const GRAPH_VERSION = 'v21.0';
const REQUEST_TIMEOUT_MS = 5000;
const RETRY_DELAYS_MS = [500, 1500];

export type PurchaseEventInput = {
  eventId: string;
  value: number;
  contentIds: string[];
  numItems: number;
  phone?: string;
  email?: string;
  fullName?: string;
  clientIp?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  eventSourceUrl?: string;
};

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** Normalizes a Bangladeshi number to 880XXXXXXXXXX (no plus, no leading zero). */
export const normalizeBdPhone = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('880')) digits = digits.slice(3);
  digits = digits.replace(/^0+/, '');
  return digits.length === 10 ? `880${digits}` : undefined;
};

const hashField = (value?: string) => {
  const normalized = value?.trim().toLowerCase();
  return normalized ? sha256(normalized) : undefined;
};

export const buildPurchasePayload = (input: PurchaseEventInput) => {
  const phone = normalizeBdPhone(input.phone);
  const email = input.email && !input.email.endsWith('@guest.invalid') ? input.email : undefined;
  const firstName = input.fullName?.trim().split(/\s+/)[0];

  const userData: Record<string, unknown> = {
    ph: phone ? [sha256(phone)] : undefined,
    em: email ? [hashField(email)] : undefined,
    fn: firstName ? [hashField(firstName)] : undefined,
    client_ip_address: input.clientIp,
    client_user_agent: input.userAgent,
    fbp: input.fbp,
    fbc: input.fbc,
  };
  for (const key of Object.keys(userData)) if (userData[key] === undefined) delete userData[key];

  const payload: Record<string, unknown> = {
    data: [{
      event_name: 'Purchase',
      event_time: Math.floor(Date.now() / 1000),
      event_id: input.eventId,
      action_source: 'website',
      event_source_url: input.eventSourceUrl,
      user_data: userData,
      custom_data: {
        value: input.value,
        currency: 'BDT',
        content_ids: input.contentIds,
        content_type: 'product',
        num_items: input.numItems,
      },
    }],
  };
  if (config.fb_test_event_code) payload.test_event_code = config.fb_test_event_code;
  return payload;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const postOnce = async (pixelId: string, body: string) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Sends a Purchase event to the Meta Conversions API. Never throws: failures are logged
 * without any personal data or the access token, and retried up to 2 times.
 */
export const sendPurchaseEvent = async (input: PurchaseEventInput): Promise<void> => {
  const pixelId = config.fb_pixel_id;
  const token = config.fb_capi_token;
  if (!pixelId || !token) {
    console.warn(`[metaCapi] Skipped: ${!pixelId ? 'FB_PIXEL_ID' : 'FB_CAPI_TOKEN'} is not set on this server`);
    return;
  }

  try {
    console.log(`[metaCapi] Sending Purchase event_id=${input.eventId}`);
    const body = JSON.stringify({ ...buildPurchasePayload(input), access_token: token });
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      try {
        const res = await postOnce(pixelId, body);
        if (res.ok) {
          console.log(`[metaCapi] Purchase accepted event_id=${input.eventId} status=${res.status}`);
          return;
        }
        const retryable = res.status >= 500 || res.status === 429;
        if (!retryable || attempt === RETRY_DELAYS_MS.length) {
          let traceId = '';
          try { traceId = (await res.json())?.error?.fbtrace_id ?? ''; } catch { /* ignore */ }
          console.error(`[metaCapi] Purchase event rejected: status=${res.status} fbtrace_id=${traceId}`);
          return;
        }
      } catch (error) {
        if (attempt === RETRY_DELAYS_MS.length) {
          console.error(`[metaCapi] Purchase event failed: ${(error as Error).name}`);
          return;
        }
      }
      await sleep(RETRY_DELAYS_MS[attempt]);
    }
  } catch (error) {
    console.error(`[metaCapi] Unexpected error: ${(error as Error).name}`);
  }
};
