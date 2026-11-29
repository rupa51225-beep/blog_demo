/**
 * Phone number validation, normalization, country, and Myanmar operator detection.
 * Supports Myanmar local/international numbers (09..., +959..., 959...)
 * as well as international E.164 numbers (+<countryCode><digits>, 7-15 digits).
 */

const COUNTRY_CODES = [
  ['95', 'Myanmar'],
  ['66', 'Thailand'],
  ['65', 'Singapore'],
  ['60', 'Malaysia'],
  ['84', 'Vietnam'],
  ['62', 'Indonesia'],
  ['63', 'Philippines'],
  ['855', 'Cambodia'],
  ['856', 'Laos'],
  ['81', 'Japan'],
  ['82', 'South Korea'],
  ['86', 'China'],
  ['91', 'India'],
  ['880', 'Bangladesh'],
  ['44', 'UK'],
  ['49', 'Germany'],
  ['33', 'France'],
  ['61', 'Australia'],
  ['1', 'US / Canada'],
];

export function detectMyanmarOperator(nationalDigits) {
  // nationalDigits starts with '9' (e.g. '9791234567' or '9989060065')
  if (!nationalDigits || !nationalDigits.startsWith('9')) return null;
  if (nationalDigits.length < 8 || nationalDigits.length > 10) return null;

  const prefix2 = nationalDigits.slice(0, 2);
  if (prefix2 === '97') return 'ATOM';
  if (prefix2 === '99') return 'Ooredoo';
  if (prefix2 === '96') return 'Mytel';
  if (prefix2 === '93') return 'MEC';
  if (['92', '94', '95', '98'].includes(prefix2)) return 'MPT';
  return null;
}

export function getPhoneInfo(rawPhone) {
  if (!rawPhone || typeof rawPhone !== 'string') {
    return { isValid: false, formatted: '', country: null, operator: null };
  }

  // Strip spaces, dashes, parentheses
  const cleaned = rawPhone.trim().replace(/[\s\-().]+/g, '');
  if (!cleaned) {
    return { isValid: false, formatted: '', country: null, operator: null };
  }

  // 1. Myanmar local format: 09xxxxxxxxx (9-11 digits total)
  if (/^09\d{7,9}$/.test(cleaned)) {
    const national = cleaned.slice(1); // starts with '9'
    const operator = detectMyanmarOperator(national);
    if (!operator) {
      return { isValid: false, formatted: cleaned, country: 'Myanmar', operator: null };
    }
    return {
      isValid: true,
      formatted: cleaned,
      country: 'Myanmar',
      operator,
    };
  }

  // 2. Myanmar without '+' : 959xxxxxxxxx
  if (/^959\d{7,9}$/.test(cleaned)) {
    const national = cleaned.slice(2);
    const operator = detectMyanmarOperator(national);
    if (!operator) {
      return { isValid: false, formatted: '+' + cleaned, country: 'Myanmar', operator: null };
    }
    return {
      isValid: true,
      formatted: '+' + cleaned,
      country: 'Myanmar',
      operator,
    };
  }

  // 3. International E.164 format: +<countryCode><number> (7 to 15 digits total)
  if (/^\+[1-9]\d{6,14}$/.test(cleaned)) {
    const digits = cleaned.slice(1);

    // Check Myanmar +95
    if (digits.startsWith('95')) {
      const national = digits.slice(2);
      const operator = detectMyanmarOperator(national);
      if (!operator) {
        return { isValid: false, formatted: cleaned, country: 'Myanmar', operator: null };
      }
      return {
        isValid: true,
        formatted: cleaned,
        country: 'Myanmar',
        operator,
      };
    }

    // Match known country codes (longest prefix first)
    const sorted = [...COUNTRY_CODES].sort((a, b) => b[0].length - a[0].length);
    const matched = sorted.find(([code]) => digits.startsWith(code));
    return {
      isValid: true,
      formatted: cleaned,
      country: matched ? matched[1] : 'International',
      operator: 'International',
    };
  }

  return { isValid: false, formatted: cleaned, country: null, operator: null };
}

export function validateAndFormatPhone(rawPhone) {
  return getPhoneInfo(rawPhone);
}
