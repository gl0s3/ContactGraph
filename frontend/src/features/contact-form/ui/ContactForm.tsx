import { useState, type ClipboardEvent } from "react";
import {
  Alert,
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
import { CheckIcon } from "@phosphor-icons/react";
import { getCountryCallingCode, type CountryCode } from "libphonenumber-js/max";
import { createCategory, randomCategoryColor, type CategoryType } from "@/entities/category";
import type { ContactFormValues } from "@/entities/contact";
import { getDefaultCountry, normalizePhone, parsePhone } from "../model/phone";

interface ContactFormProps {
  initialValues: ContactFormValues;
  categories: CategoryType[];
  categoriesReady: boolean;
  onCategoryCreated: (category: CategoryType) => void;
  isEditing: boolean;
  saving: boolean;
  onSubmit: (values: ContactFormValues) => Promise<void>;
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
  categoriesReady,
  onCategoryCreated,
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

  const [categorySearch, setCategorySearch] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const name = categorySearch.trim();
  const selectedDrafts = form.values.categoryIds.filter((id) => id.startsWith("new:"));
  const canCreate =
    categoriesReady &&
    name &&
    !categories.some((category) => category.name.toLowerCase() === name.toLowerCase()) &&
    !selectedDrafts.some((id) => id.slice(4).toLowerCase() === name.toLowerCase());
  const categoryOptions = [
    ...categories.map(({ id, name }) => ({ value: String(id), label: name })),
    ...selectedDrafts.map((id) => ({ value: id, label: id.slice(4) })),
    ...(canCreate ? [{ value: `new:${name}`, label: `Создать «${name}»` }] : []),
  ];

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

  async function submit({ phone, ...values }: typeof form.values) {
    const normalized = normalizePhone(phone.number, phone.country);
    if (saving || !normalized) return;

    setCategoryError("");
    const categoryIds = categoriesReady
      ? values.categoryIds.filter(
          (id) =>
            id.startsWith("new:") || categories.some((category) => String(category.id) === id),
        )
      : [...values.categoryIds];

    try {
      for (const [index, id] of categoryIds.entries()) {
        if (!id.startsWith("new:")) continue;
        const name = id.slice(4);
        const category =
          categories.find((item) => item.name.toLowerCase() === name.toLowerCase()) ??
          (await createCategory({ name, color: randomCategoryColor() }));
        onCategoryCreated(category);
        categoryIds[index] = String(category.id);
        form.setFieldValue("categoryIds", [...categoryIds]);
      }
    } catch (error) {
      setCategoryError(error instanceof Error ? error.message : "Не удалось создать категорию");
      return;
    }

    await onSubmit({ ...values, phone: normalized, email: values.email.trim(), categoryIds });
  }

  return (
    <Paper withBorder shadow="xs" radius="md" p="lg" mb="lg">
      <Title order={2} size="h4" mb="md">
        {isEditing ? "Редактировать контакт" : "Добавить контакт"}
      </Title>

      <form noValidate onSubmit={form.onSubmit(submit)}>
        {categoryError && (
          <Alert color="red" role="alert" mb="md">
            {categoryError}
          </Alert>
        )}
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          <TextInput
            label="Фамилия"
            autoComplete="family-name"
            {...form.getInputProps("lastName")}
          />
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
            label="Электронная почта"
            type="email"
            autoComplete="email"
            {...form.getInputProps("email")}
          />
          <TextInput
            label="Заметки"
            placeholder="Заметки"
            {...form.getInputProps("notes")}
          />
          <MultiSelect
            label="Категории"
            data={categoryOptions}
            placeholder="Выбери или создай категорию"
            searchValue={categorySearch}
            onSearchChange={setCategorySearch}
            disabled={form.submitting || saving}
            searchable
            clearable
            nothingFoundMessage="Категории не найдены"
            {...form.getInputProps("categoryIds")}
          />
        </SimpleGrid>

        <Group mt="md">
          <Button type="submit" disabled={saving || form.submitting}>
            {saving || form.submitting ? "Сохранение..." : isEditing ? "Сохранить" : "Добавить"}
          </Button>

          {isEditing && (
            <Button
              type="button"
              variant="default"
              onClick={onCancel}
              disabled={form.submitting || saving}
            >
              Отмена
            </Button>
          )}
        </Group>
      </form>
    </Paper>
  );
}