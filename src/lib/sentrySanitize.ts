const SENTRY_REDACTED = '[Filtered]';
const SENSITIVE_KEYS = new Set([
  'authorization',
  'cookie',
  'setcookie',
  'pindesbloqueo',
  'patrondesbloqueo',
  'codigoseguimiento',
]);
const SENSITIVE_TEXT_VALUE = /((?:"|')?(?:pinDesbloqueo|patronDesbloqueo|c[oó]digo[_-]?Seguimiento|authorization|set-cookie|cookie|[a-z0-9_-]*(?:password|contrase(?:n|ñ)a|token)[a-z0-9_-]*)(?:"|')?\s*(?::|=)\s*)(?!\[Filtered\])("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^,}\]&\s]+)/gi;
const ESCAPED_TRACKING_VALUE = /((?:\\+")c[oó]digo[_-]?Seguimiento(?:\\+")\s*:\s*(?:\\+"))((?:(?!\\+").)+)(\\+")/gi;
// Keep the route, never the bearer path segment.
const TRACKING_PATH = /((?:\\*\/|%2f)seguimiento(?:\\*\/|%2f))((?:(?!%2f|%3f|%23|%22|%27|%5c)[^/?#\s"'<>\\])+)/gi;
// The names of the query stay, the values do not: a search is usually a customer's name or phone.
const QUERY_VALUE = /([?&][\w.%[\]-]+=)[^&#\s"'<>\\]+/g;
const ENCODED_QUERY_VALUE = /((?:%3f|%26)(?:(?!%3d)[\w.%-])+%3d)(?:(?!%26|%23)[^&\s"'<>\\])+/gi;
// JSON.parse repeats the text that it could not read.
const JSON_FRAGMENT = /(Unexpected token ).*?(?= is not valid JSON)|(JSON Parse error: Unexpected \w+ ).*/gs;
const EMAIL = /[^\s<>"'=,;:()[\]{}@/]+@[\w-]+(?:\.[\w-]+)+/g;
// Same shapes as the server log (LogRedactor).
const PHONES = [
  /\+\d[\d\s().-]{6,17}\d/g,
  /(?<![\w.-])(?:549?\d{10}|(?:11|[23]\d)\d{8})(?![\w-])/g,
  /(?<![\w.:-])\(?0?(?:11|[23]\d{1,3})\)?[ -]\d{2,4}[ -]\d{3,4}(?:[ -]\d{3,4})?(?![\w:-])/g,
];
const BEARER_TOKEN = /\bBearer\s+[a-z0-9._~+/=-]+/gi;

const normalizeKey = (key: string): string =>
  key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();

const isSensitiveKey = (key: string): boolean => {
  const normalized = normalizeKey(key);
  return SENSITIVE_KEYS.has(normalized)
    || normalized.includes('password')
    || normalized.includes('contrasena')
    || normalized === 'token'
    || normalized.endsWith('token');
};

const withoutPhones = (value: string): string =>
  PHONES.reduce((text, phone) => text.replace(phone, '[teléfono]'), value);

const sanitizeText = (value: string): string => withoutPhones(
  value
    .replace(JSON_FRAGMENT, (_, chrome?: string, safari?: string) => `${chrome ?? safari}${SENTRY_REDACTED}`)
    .replace(QUERY_VALUE, `$1${SENTRY_REDACTED}`)
    .replace(ENCODED_QUERY_VALUE, `$1${SENTRY_REDACTED}`)
    .replace(BEARER_TOKEN, `Bearer ${SENTRY_REDACTED}`)
    .replace(SENSITIVE_TEXT_VALUE, `$1"${SENTRY_REDACTED}"`)
    .replace(ESCAPED_TRACKING_VALUE, `$1${SENTRY_REDACTED}$3`)
    .replace(TRACKING_PATH, `$1${SENTRY_REDACTED}`)
    .replace(EMAIL, '[email]'),
);

/**
 * Clona y filtra payloads antes de que salgan del navegador. Además de objetos
 * cubre el JSON serializado de Axios (`error.config.data`) y breadcrumbs HTTP.
 */
export const sanitizeSentryPayload = <T>(value: T): T => {
  const seen = new WeakMap<object, unknown>();

  const visit = (current: unknown, key?: string): unknown => {
    if (key && isSensitiveKey(key)) return SENTRY_REDACTED;
    if (typeof current === 'string') return sanitizeText(current);
    if (current === null || typeof current !== 'object') return current;
    if (current instanceof Date) return current;

    const known = seen.get(current);
    if (known) return known;

    if (Array.isArray(current)) {
      const copy: unknown[] = [];
      seen.set(current, copy);
      current.forEach((item) => copy.push(visit(item)));
      return copy;
    }

    const copy: Record<string, unknown> = {};
    seen.set(current, copy);
    Object.entries(current).forEach(([entryKey, entryValue]) => {
      copy[entryKey] = visit(entryValue, entryKey);
    });
    return copy;
  };

  return visit(value) as T;
};

/**
 * Crea una excepción reportable sin adjuntar el AxiosError original. En
 * particular, nunca viajan `config.data`, headers Authorization ni cookies.
 */
export const toSafeSentryError = (error: unknown): Error => {
  const source = error instanceof Error ? error : new Error(String(error));
  const safe = new Error(sanitizeText(source.message));
  safe.name = sanitizeText(source.name);
  if (source.stack) safe.stack = sanitizeText(source.stack);
  return safe;
};
