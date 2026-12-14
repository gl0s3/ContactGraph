import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";

export function parsePhone(value: string, country?: CountryCode) {
  return parsePhoneNumberFromString(value.trim().replace(/^00/, "+"), {
    defaultCountry: country,
    extract: false,
  });
}

export function normalizePhone(value: string, country?: CountryCode) {
  const phone = parsePhone(value, country);
  if (phone && (!country || phone.country === country) && !phone.ext && phone.isValid()) {
    return phone.number;
  }

  return undefined;
}
