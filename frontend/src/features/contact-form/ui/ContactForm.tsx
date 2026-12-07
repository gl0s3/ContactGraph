import { useState, type ClipboardEvent } from "react";
import {
  Button,
  Group,
  MultiSelect,
  Paper,
  PhoneInput,
  SimpleGrid,
  Text,
  TextInput,
  Title,
  type PhoneInputCountryData,
} from "@mantine/core";
import { isEmail, useForm } from "@mantine/form";
import { createCategory, randomCategoryColor, type Category } from "@/entities/category";
import { CheckIcon } from "@phosphor-icons/react";
import { getCountryCallingCode, type CountryCode } from "libphonenumber-js/max";
import type { ContactFormValues } from "@/entities/contact";
import { getDefaultCountry, normalizePhone, parsePhone } from "../model/phone";

interface ContactFormProps {
  initialValues: ContactFormValues;
  categories: Category[];
  isEditing: boolean;
  saving: boolean;
  onSubmit: (values: ContactFormValues) => void;
  onCancel: () => void;
}

interface PhoneValue {
  number: string;
  country: CountryCode | undefined;
}

const countryNames = new Intl.DisplayNames("ru", { type: "region" });
const validateEmail = isEmail("Введите корректный адрес электронной почты");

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

export function ContactForm({
  initialValues,
  categories,
  isEditing,
  saving,
  onSubmit,
  onCancel,
}: ContactFormProps) {
  const [defaultCountry] = useState(
    () => parsePhone(initialValues.phone)?.country ?? getDefaultCountry(navigator.languages),
  );
  const form = useForm<Omit<ContactFormValues, "phone"> & { phone: PhoneValue }>({
    initialValues: {
      ...initialValues,
      phone: { number: initialValues.phone, country: defaultCountry },
    },
    validateInputOnChange: ["name", "phone", "email"],
    validateInputOnBlur: ["name", "phone", "email"],
    validate: {
      name: (value) => (value.trim() ? null : "Введите имя"),
      phone: ({ number, country }) => {
        if (!number || number === (country && "+" + getCountryCallingCode(country))) {
          return "Введите номер телефона";
        }

        return normalizePhone(number, country)
          ? null
          : "Введите корректный номер для выбранной страны";
      },
      email: (value) => (value.trim() ? validateEmail(value.trim()) : null),
    },
  });
  const [newNames, setNewNames] = useState<string[]>([]);
  const phone = form.values.phone;
  const phoneIsValid = normalizePhone(phone.number, phone.country);
  const phoneInput = form.getInputProps("phone");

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
      form.setFieldValue("phone", { number: pastedPhone.number, country: pastedPhone.country });
    }
  }

  async function handleSubmit({ phone, ...values }: typeof form.values) {
    if (saving) return;

    const normalized = normalizePhone(phone.number, phone.country);
    if (!normalized) return;

    const categoryIds: string[] = [];
    for (const value of values.categoryIds) {
      if (value.startsWith("new:")) {
        const created = await createCategory(value.slice(4), randomCategoryColor());
        categoryIds.push(String(created.id));
      } else {
        categoryIds.push(value);
      }
    }

    onSubmit({
      ...values,
      phone: normalized,
      email: values.email.trim(),
      categoryIds,
    });
  }
  return (
    <Paper withBorder shadow="xs" radius="md" p="lg" mb="lg">
      <Title order={2} size="h4" mb="md">
        {isEditing ? "Редактировать контакт" : "Добавить контакт"}
      </Title>

      <form noValidate onSubmit={form.onSubmit(handleSubmit)}>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          <TextInput
            label="Имя"
            autoComplete="given-name"
            withAsterisk
            required
            {...form.getInputProps("name")}
          />
          <PhoneInput
            label="Телефон"
            withAsterisk
            required
            autoComplete="tel"
            defaultCountry={defaultCountry.toLowerCase()}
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
            onChange={(number, { country }) =>
              form.setFieldValue("phone", {
                number,
                country: country ? (country.iso2.toUpperCase() as CountryCode) : undefined,
              })
            }
            onPaste={handlePhonePaste}
            onFocus={phoneInput.onFocus}
            onBlur={phoneInput.onBlur}
            error={phoneInput.error}
            success={
              phoneIsValid && !phoneInput.error ? (
                <Group component="span" display="inline-flex" gap={4} role="status">
                  <CheckIcon size={16} aria-hidden="true" />
                  Номер телефона корректен
                </Group>
              ) : undefined
            }
          />
          <TextInput
            label="Фамилия"
            autoComplete="family-name"
            {...form.getInputProps("lastName")}
          />
          <TextInput
            label="Электронная почта"
            type="email"
            autoComplete="email"
            {...form.getInputProps("email")}
          />
          <TextInput placeholder="Заметки" aria-label="Заметки" {...form.getInputProps("notes")} />
          <MultiSelect
            label="Категории"
            placeholder="Выбери или создай категорию"
            searchable
            data={[
              ...categories.map((c) => ({ value: String(c.id), label: c.name })),
              ...newNames.map((name) => ({ value: `new:${name}`, label: name })),
            ]}
            onCreate={(query) => {
              const name = query.trim();
              const existing = categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
              if (existing) return { value: String(existing.id), label: existing.name };

              setNewNames((prev) => (prev.includes(name) ? prev : [...prev, name]));
              return { value: `new:${name}`, label: name };
            }}
            {...form.getInputProps("categoryIds")}
          />
        </SimpleGrid>

        <Group mt="md">
          <Button type="submit" disabled={saving}>
            {saving ? "Сохранение..." : isEditing ? "Сохранить" : "Добавить"}
          </Button>

          {isEditing && (
            <Button type="button" variant="default" onClick={onCancel}>
              Отмена
            </Button>
          )}
        </Group>
      </form>
    </Paper>
  );
}
