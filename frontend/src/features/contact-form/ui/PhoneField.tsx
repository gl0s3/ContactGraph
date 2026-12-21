import { SHORT_TEXT_LIMIT } from "@/shared/model/limits";
import { useState, type ClipboardEvent, type ReactNode } from "react";
import { Group, PhoneInput, Text, type PhoneInputCountryData } from "@mantine/core";
import { getCountryCallingCode, type CountryCode } from "libphonenumber-js/max";
import { parsePhone } from "../model/phone";
const countryNames = new Intl.DisplayNames("ru", { type: "region" });

function getCountryLabel(country: PhoneInputCountryData) {
  return countryNames.of(country.iso2.toUpperCase()) ?? country.name;
}

function renderFlag(country: PhoneInputCountryData | null) {
  if (!country) return null;

  const flag = Array.from(country.iso2.toUpperCase(), (letter) =>
    String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65),
  ).join("");

  return <span aria-hidden="true">{flag}</span>;
}

function resolveCountry(value: string) {
  return parsePhone(value)?.country?.toLowerCase();
}

export function PhoneField({
  value,
  onChange,
  onBlur,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  error?: ReactNode;
}) {
  const [country, setCountry] = useState<CountryCode | undefined>(
    () => parsePhone(value)?.country ?? "RU",
  );
  const phone = { number: value, country };

  function handlePhonePaste(event: ClipboardEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const text = event.clipboardData.getData("text");
    const pastedPhone = parsePhone(text, phone.country);
    const replacesNumber = input.selectionStart === 0 && input.selectionEnd === input.value.length;
    const dialCode = phone.country && "+" + getCountryCallingCode(phone.country);
    const hasOnlyDialCode = !phone.number || phone.number === dialCode;

    if (
      pastedPhone?.country &&
      !pastedPhone.ext &&
      pastedPhone.isValid() &&
      (replacesNumber || hasOnlyDialCode || /^\s*(\+|00)/.test(text))
    ) {
      event.preventDefault();
      setCountry(pastedPhone.country);
      onChange(pastedPhone.number);
    }
  }

  return (
    <PhoneInput
      label="Телефон"
      autoComplete="tel"
      maxLength={SHORT_TEXT_LIMIT}
      defaultCountry="ru"
      comboboxProps={{ keepMounted: false }}
      placeholder={phone.country && "+" + getCountryCallingCode(phone.country)}
      withCountryAutoDetect
      resolveCountry={resolveCountry}
      renderFlag={renderFlag}
      getCountryLabel={getCountryLabel}
      renderCountryOption={(country) => (
        <Group gap="xs" justify="space-between" wrap="nowrap">
          <Group gap="xs" wrap="nowrap">
            {renderFlag(country)}
            <span>{getCountryLabel(country)}</span>
          </Group>
          <Text component="span" size="xs" c="dimmed">
            +{country.dialCode}
          </Text>
        </Group>
      )}
      selectCountryLabel="Выбрать страну"
      searchPlaceholder="Найти страну"
      nothingFoundMessage="Страны не найдены"
      value={phone.number}
      onChange={(number, { country }) => {
        setCountry(country ? (country.iso2.toUpperCase() as CountryCode) : undefined);
        onChange(number);
      }}
      onPaste={handlePhonePaste}
      error={error}
      onBlur={onBlur}
    />
  );
}
