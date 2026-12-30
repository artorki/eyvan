import { getGasEndpoint, postToGasDetailed } from './linguisticService';

const DEVICE_ID_STORAGE_KEY = 'eyvan-device-id-v1';
const FIRST_VISIT_NOTIFIED_KEY = 'eyvan-first-visit-notified-v1';
const FIRST_VISIT_SESSION_CHECKED_KEY = 'eyvan-first-visit-session-checked-v1';

const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|whatsapp|telegrambot|twitterbot|discordbot|linkedinbot|preview|lighthouse|headlesschrome|phantomjs|puppeteer|playwright/i;

let notificationStarted = false;

interface FirstVisitResponse {
  ok?: boolean;
  sent?: boolean;
  duplicate?: boolean;
  configured?: boolean;
  enabled?: boolean;
  error?: string;
}

function isLikelyBot(): boolean {
  try {
    if (navigator.webdriver) return true;
    const ua = navigator.userAgent || '';
    if (!ua || BOT_UA_PATTERN.test(ua)) return true;
  } catch {
    return false;
  }
  return false;
}

function safeLocalStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalStorageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore private mode / storage quota restrictions
  }
}

function safeSessionStorageGet(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionStorageSet(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore private mode / storage quota restrictions
  }
}

function generateDeviceId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `dev_${crypto.randomUUID().replace(/-/g, '')}`;
    }
  } catch {
    // Fall back below
  }
  const ts = Date.now().toString(36);
  const randA = Math.random().toString(36).slice(2, 10);
  const randB = Math.random().toString(36).slice(2, 10);
  return `dev_${ts}_${randA}${randB}`;
}

export function getOrCreateDeviceId(): string {
  const existing = safeLocalStorageGet(DEVICE_ID_STORAGE_KEY)?.trim();
  if (existing && /^[a-zA-Z0-9_-]{8,100}$/.test(existing)) {
    return existing;
  }
  const generated = generateDeviceId();
  safeLocalStorageSet(DEVICE_ID_STORAGE_KEY, generated);
  return generated;
}

function detectDeviceSummary(): { summary: string; platform: string } {
  const ua = navigator.userAgent || '';
  const navPlatform = navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;
  const isIPadOS = navPlatform === 'MacIntel' && maxTouchPoints > 1;

  let deviceType = 'دسکتاپ';
  if (isIPadOS || /iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    deviceType = 'تبلت';
  } else if (/Mobi|iPhone|iPod|Android|Windows Phone|Opera Mini|IEMobile/i.test(ua)) {
    deviceType = 'موبایل';
  }

  let os = 'نامشخص';
  if (isIPadOS) os = 'iPadOS';
  else if (/Android/i.test(ua)) os = 'اندروید';
  else if (/iPhone|iPod|iPad/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'ویندوز';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'مک‌اواس';
  else if (/CrOS/i.test(ua)) os = 'کروم‌اواس';
  else if (/Linux/i.test(ua)) os = 'لینوکس';

  let browser = 'نامشخص';
  if (/EdgA?|EdgiOS/i.test(ua)) browser = 'اج';
  else if (/OPR|Opera/i.test(ua)) browser = 'اپرا';
  else if (/SamsungBrowser/i.test(ua)) browser = 'سامسونگ اینترنت';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'فایرفاکس';
  else if (/CriOS|Chrome/i.test(ua)) browser = 'کروم';
  else if (/Safari/i.test(ua)) browser = 'سافاری';

  const platformParts = [navPlatform].filter(Boolean);
  return {
    summary: `${deviceType} (${os} · ${browser})`,
    platform: platformParts.join(' ') || os,
  };
}

function detectDisplayMode(): 'pwa' | 'browser' {
  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) {
      return 'pwa';
    }
    const navWithStandalone = navigator as Navigator & { standalone?: boolean };
    if (navWithStandalone.standalone === true) {
      return 'pwa';
    }
  } catch {
    // Ignore matchMedia issues
  }
  return 'browser';
}

function sanitizeReferrer(): string {
  try {
    const raw = document.referrer?.trim();
    if (!raw) return '';
    const parsed = new URL(raw);
    if (parsed.origin === window.location.origin) {
      return '';
    }
    return parsed.hostname.slice(0, 140);
  } catch {
    return '';
  }
}

function getTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

/**
 * Notify the owner via Telegram (through the GAS backend) once per device.
 * Silently no-ops on repeat visits, bots, offline errors, or when unconfigured.
 */
export async function notifyFirstVisitOnce(): Promise<void> {
  if (typeof window === 'undefined' || notificationStarted) {
    return;
  }
  notificationStarted = true;

  if (isLikelyBot()) return;
  if (safeLocalStorageGet(FIRST_VISIT_NOTIFIED_KEY) === '1') return;
  if (safeSessionStorageGet(FIRST_VISIT_SESSION_CHECKED_KEY) === '1') return;
  if (!getGasEndpoint().trim()) return;

  const deviceId = getOrCreateDeviceId();
  const { summary, platform } = detectDeviceSummary();
  const screenSize =
    window.screen && window.screen.width && window.screen.height
      ? `${window.screen.width}×${window.screen.height}`
      : '';
  const entryPath = (window.location.hash || '#/').slice(0, 160);
  const referrer = sanitizeReferrer();
  const language = (navigator.language || '').slice(0, 40);
  const timezone = getTimezone().slice(0, 80);
  const displayMode = detectDisplayMode();

  try {
    const res = await postToGasDetailed<FirstVisitResponse>(
      {
        action: 'notify_first_visit',
        deviceId,
        deviceSummary: summary,
        platform,
        screen: screenSize,
        displayMode,
        entryPath,
        referrer,
        language,
        timezone,
      },
      12000,
    );

    if (res.ok && res.data.ok) {
      if (res.data.sent || res.data.duplicate) {
        safeLocalStorageSet(FIRST_VISIT_NOTIFIED_KEY, '1');
      } else if (res.data.configured === false || res.data.enabled === false) {
        safeSessionStorageSet(FIRST_VISIT_SESSION_CHECKED_KEY, '1');
      }
    }
  } catch {
    // Never interrupt the user experience for notification failures
  }
}
