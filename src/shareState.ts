import { GIFT_SPECS } from './animation/giftBox';

export interface SharedHolidayData {
  recipientName: string;
  scrollMessage: string;
  customMessages: Record<number, string>;
}

const STREAM_KEY = [0x5a, 0x3f, 0x91, 0x6c, 0x2d, 0x84, 0xe7, 0x1b] as const;

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded =
    str.replace(/-/g, '+').replace(/_/g, '/') +
    '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function encodeOpaquePayload(payload: {
  t?: string;
  m?: string;
  g?: Record<number, string>;
}): string {
  const json = JSON.stringify(payload);
  const raw = new TextEncoder().encode(json);
  const masked = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    masked[i] = raw[i] ^ STREAM_KEY[i % STREAM_KEY.length] ^ ((i * 29) & 0xff);
  }
  return toBase64Url(masked);
}

function decodeOpaquePayload(token: string): {
  t?: string;
  m?: string;
  g?: Record<number, string>;
} | null {
  try {
    const masked = fromBase64Url(token);
    const raw = new Uint8Array(masked.length);
    for (let i = 0; i < masked.length; i++) {
      raw[i] =
        masked[i] ^ STREAM_KEY[i % STREAM_KEY.length] ^ ((i * 29) & 0xff);
    }
    const json = new TextDecoder().decode(raw);
    const parsed = JSON.parse(json) as {
      t?: unknown;
      m?: unknown;
      g?: Record<string, unknown>;
    };
    const gOut: Record<number, string> = {};
    if (parsed.g && typeof parsed.g === 'object') {
      Object.entries(parsed.g).forEach(([k, v]) => {
        const id = Number(k);
        if (Number.isFinite(id) && typeof v === 'string' && v.length > 0) {
          gOut[id] = v;
        }
      });
    }
    return {
      t: typeof parsed.t === 'string' ? parsed.t : undefined,
      m: typeof parsed.m === 'string' ? parsed.m : undefined,
      g: gOut,
    };
  } catch {
    return null;
  }
}

export function loadSharedHolidayData(
  defaultScrollMessage: string
): SharedHolidayData {
  const baseCustom: Record<number, string> = {};
  if (typeof window === 'undefined') {
    return {
      recipientName: '',
      scrollMessage: defaultScrollMessage,
      customMessages: baseCustom,
    };
  }

  const params = new URLSearchParams(window.location.search);
  const opaque = params.get('c');
  if (opaque) {
    const decoded = decodeOpaquePayload(opaque);
    if (decoded) {
      return {
        recipientName: decoded.t ?? '',
        scrollMessage:
          decoded.m && decoded.m.length > 0 ? decoded.m : defaultScrollMessage,
        customMessages: decoded.g ?? {},
      };
    }
  }

  // Fallback for legacy plain query links
  const recipientName = params.get('to') ?? '';
  const msgParam = params.get('msg');
  const scrollMessage =
    msgParam !== null && msgParam.length > 0 ? msgParam : defaultScrollMessage;

  for (let i = 0; i < GIFT_SPECS.length; i++) {
    const g = GIFT_SPECS[i];
    const val = params.get(`g${g.id}`);
    if (val !== null && val.length > 0) {
      baseCustom[g.id] = val;
    }
  }

  return {
    recipientName,
    scrollMessage,
    customMessages: baseCustom,
  };
}

export function buildShareUrl(params: {
  recipientName: string;
  scrollMessage: string;
  defaultScrollMessage: string;
  customMessages: Record<number, string>;
}): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.search = '';

  const payload: {
    t?: string;
    m?: string;
    g?: Record<number, string>;
  } = {};

  const cleanName = params.recipientName.trim();
  const cleanMsg = params.scrollMessage.trim();

  if (cleanName.length > 0) {
    payload.t = cleanName;
  }
  if (cleanMsg.length > 0 && cleanMsg !== params.defaultScrollMessage) {
    payload.m = params.scrollMessage;
  }

  const customGifts: Record<number, string> = {};
  let hasGift = false;
  for (let i = 0; i < GIFT_SPECS.length; i++) {
    const g = GIFT_SPECS[i];
    const custom = params.customMessages[g.id];
    if (custom !== undefined && custom.trim() !== g.defaultMessage) {
      customGifts[g.id] = custom;
      hasGift = true;
    }
  }
  if (hasGift) {
    payload.g = customGifts;
  }

  if (payload.t !== undefined || payload.m !== undefined || hasGift) {
    url.searchParams.set('c', encodeOpaquePayload(payload));
  }

  return url.toString();
}

export function syncUrlWithLetter(params: {
  recipientName: string;
  scrollMessage: string;
  defaultScrollMessage: string;
  customMessages: Record<number, string>;
}) {
  if (typeof window === 'undefined') return;
  const nextUrl = buildShareUrl(params);
  if (nextUrl && nextUrl !== window.location.href) {
    window.history.replaceState(null, '', nextUrl);
  }
}

export async function copyOrShareHolidayUrl(params: {
  recipientName: string;
  scrollMessage: string;
  defaultScrollMessage: string;
  customMessages: Record<number, string>;
}): Promise<'copied'> {
  const shareUrl = buildShareUrl(params);
  syncUrlWithLetter(params);

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(shareUrl);
      return 'copied';
    } catch {
      // Fallback below
    }
  }

  if (typeof document !== 'undefined') {
    const ta = document.createElement('textarea');
    ta.value = shareUrl;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      // Ignore
    }
    document.body.removeChild(ta);
  }

  return 'copied';
}
