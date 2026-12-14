import { useState } from "react";
import {
  Alert,
  Button,
  Group,
  MultiSelect,
  Paper,
  SimpleGrid,
  Select,
  Textarea,
  Stack,
  TextInput,
  Title,
} from "@mantine/core";
import { CategoryManager } from "@/features/category-management";
import { TypeManager } from "@/features/type-management/TypeManager";
import type { useTypes } from "@/features/type-management/useTypes";
import { isEmail, useForm } from "@mantine/form";
import { PhoneField } from "./PhoneField";
import { createCategory, randomCategoryColor, type CategoryType } from "@/entities/category";
import { telegramUsername, methodLabel, type ContactFormValues } from "@/entities/contact";
import { normalizePhone } from "../model/phone";

interface ContactFormProps {
  methods: ReturnType<typeof useTypes>;
  dates: ReturnType<typeof useTypes>;
  saveError: string;
  initialValues: ContactFormValues;
  categories: CategoryType[];
  categoriesReady: boolean;
  onCategoriesChanged: () => Promise<void>;
  onCategoryCreated: (category: CategoryType) => void;
  isEditing: boolean;
  saving: boolean;
  onSubmit: (values: ContactFormValues) => Promise<void>;
  onCancel: () => void;
}

const validateEmail = isEmail("Введите корректный адрес электронной почты");

export function ContactForm({
  methods,
  dates,
  saveError,
  initialValues,
  categories,
  categoriesReady,
  onCategoriesChanged,
  onCategoryCreated,
  isEditing,
  saving,
  onSubmit,
  onCancel,
}: ContactFormProps) {
  const methodNames = new Map(
    methods.items.map((type) => [String(type.id), type.name.toLowerCase()]),
  );
  const form = useForm<ContactFormValues>({
    initialValues,
    validateInputOnChange: ["name"],
    validate: (values) => {
      const errors: Record<string, string> = {};
      if (!values.name.trim()) errors.name = "Введите имя";
      for (const field of ["contactMethods", "importantDates"] as const) {
        values[field].forEach((row, index) => {
          const path = `${field}.${index}`;
          if (!row.typeId) errors[`${path}.typeId`] = "Выберите тип";
          const kind = field === "contactMethods" ? methodNames.get(row.typeId) : "date";
          const value = row.value.trim();
          if (!value) errors[`${path}.value`] = "Укажите значение";
          else if (kind === "telegram" && !telegramUsername(value))
            errors[`${path}.value`] = "Введите имя Telegram из 5–32 символов, например @username";
          else if (kind === "phone" && !normalizePhone(value))
            errors[`${path}.value`] = "Введите корректный номер телефона";
          else if (kind === "email" && (value.length > 254 || validateEmail(value)))
            errors[`${path}.value`] = "Введите корректный адрес электронной почты";
        });
      }
      return errors;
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

  async function submit(values: ContactFormValues) {
    if (saving) return;
    const contactMethods = values.contactMethods.map((method) =>
      methodNames.get(method.typeId) === "phone"
        ? { ...method, value: normalizePhone(method.value) ?? method.value }
        : method,
    );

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

    await onSubmit({
      ...values,
      contactMethods,
      categoryIds,
    });
  }

  return (
    <>
      <Group mb="md">
        <CategoryManager categories={categories} onChanged={onCategoriesChanged} />
        {(["contactMethods", "importantDates"] as const).map((field) => {
          const isDate = field === "importantDates";
          return (
            <TypeManager
              key={field}
              title={isDate ? "Типы важных дат" : "Типы способов связи"}
              path={isDate ? "/important-date-types" : "/contact-method-types"}
              types={isDate ? dates : methods}
              onRemove={(id) => {
                form.values[field].forEach((row, i) => {
                  if (row.typeId === String(id)) form.setFieldValue(`${field}.${i}.typeId`, "");
                });
              }}
            />
          );
        })}
      </Group>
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
              label="Имя"
              autoComplete="given-name"
              withAsterisk
              required
              {...form.getInputProps("name")}
            />
            <TextInput
              label="Фамилия"
              autoComplete="family-name"
              {...form.getInputProps("lastName")}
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
            <TextInput
              label="Отчество"
              autoComplete="additional-name"
              {...form.getInputProps("secondName")}
            />
            <TextInput label="Адрес" {...form.getInputProps("address")} />
            <Textarea label="Заметки" {...form.getInputProps("notes")} />
          </SimpleGrid>

          {(["contactMethods", "importantDates"] as const).map((field) => {
            const isDate = field === "importantDates";
            const types = isDate ? dates : methods;
            return (
              <Stack key={field} mt="md" gap="xs">
                <Title order={3} size="h5">
                  {isDate ? "Важные даты" : "Способы связи"}
                </Title>
                {types.error && (
                  <Alert color="red">
                    {types.error}{" "}
                    <Button variant="subtle" onClick={types.reload}>
                      Повторить
                    </Button>
                  </Alert>
                )}
                {form.values[field].map((row, i) => {
                  const kind = isDate ? "date" : methodNames.get(row.typeId);
                  const valueProps = form.getInputProps(`${field}.${i}.value`);
                  return (
                    <Group className="detail-row" align="end" key={i}>
                      <Select
                        label={isDate ? "Тип даты" : "Способ связи"}
                        data={types.items.map((t) => ({
                          value: String(t.id),
                          label: isDate ? t.name : methodLabel(t.name),
                        }))}
                        searchable
                        {...form.getInputProps(`${field}.${i}.typeId`)}
                        onChange={(id) => {
                          form.setFieldValue(`${field}.${i}.typeId`, id ?? "");
                          form.clearFieldError(`${field}.${i}.value`);
                        }}
                      />
                      {kind === "phone" ? (
                        <PhoneField
                          value={row.value}
                          onChange={valueProps.onChange}
                          error={valueProps.error}
                        />
                      ) : (
                        <TextInput
                          label={
                            isDate
                              ? "Дата"
                              : kind === "telegram"
                                ? "Telegram"
                                : kind === "email"
                                  ? "Электронная почта"
                                  : "Значение"
                          }
                          placeholder={
                            kind === "telegram" ? "@username или t.me/username" : undefined
                          }
                          type={isDate ? "date" : kind === "email" ? "email" : "text"}
                          {...valueProps}
                        />
                      )}
                      {isDate && (
                        <TextInput
                          label="Примечание"
                          {...form.getInputProps(`${field}.${i}.notes`)}
                        />
                      )}
                      <Button
                        variant="subtle"
                        color="red"
                        onClick={() => form.removeListItem(field, i)}
                      >
                        Убрать
                      </Button>
                    </Group>
                  );
                })}
                <Group>
                  <Button
                    variant="light"
                    disabled={!isDate && !methods.items.length}
                    onClick={() =>
                      form.insertListItem(field, {
                        typeId: isDate
                          ? ""
                          : String(
                              methods.items.find((t) => t.name.toLowerCase() === "telegram")?.id ??
                                "",
                            ),
                        value: "",
                        notes: "",
                      })
                    }
                  >
                    {isDate ? "Добавить дату" : "Добавить способ связи"}
                  </Button>
                </Group>
              </Stack>
            );
          })}
          {saveError && (
            <Alert color="red" role="alert" mt="md">
              {saveError}
            </Alert>
          )}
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
    </>
  );
}
