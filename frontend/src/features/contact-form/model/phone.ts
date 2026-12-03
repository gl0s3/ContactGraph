import {
  isSupportedCountry,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/max";

export function getDefaultCountry(locales: readonly string[]): CountryCode {
  for (const locale of locales) {
    try {
      const { region } = new Intl.Locale(locale);
      if (region && isSupportedCountry(region)) return region;
    } catch {
      // Skip malformed locale tags and check the next language preference.
    }
  }

  return "RU";
}

export function parsePhone(value: string, country?: CountryCode) {
  return parsePhoneNumberFromString(value.trim().replace(/^00/, "+"), {
    defaultCountry: country,
    extract: false,
  });
}

export function normalizePhone(value: string, country: CountryCode | undefined) {
  const phone = parsePhone(value, country);
  if (country && phone?.country === country && !phone.ext && phone.isValid()) {
    return phone.number;
  }

  return undefined;
}
