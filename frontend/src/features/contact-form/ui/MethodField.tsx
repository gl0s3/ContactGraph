import { useMemo } from "react";
import { TextInput } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import type { UseFormReturnType } from "@mantine/form";
import type { ContactFormValues } from "@/entities/contact";
import { validateMethod } from "../model/validateMethod";
import { PhoneField } from "./PhoneField";

const labels = {
  telegram: "Telegram",
  email: "Электронная почта",
};

export function MethodField({
  form,
  index,
  kind,
}: {
  form: UseFormReturnType<ContactFormValues>;
  index: number;
  kind?: string;
}) {
  const path = `contactMethods.${index}.value` as const;
  const value = form.useWatchValue(path) ?? "";
  const [settled, , { flush }] = useDebouncedValue(value, 280);
  const issue = useMemo(
    () => (settled ? validateMethod(kind, settled) : undefined),
    [kind, settled],
  );
  const input = form.getInputProps(path);
  const checked = settled === value && !!value;
  const error = input.error || (checked && issue);
  const props = {
    value,
    onChange: input.onChange,
    onBlur: flush,
    error,
    success:
      checked && !error && (kind === "telegram" || kind === "email" || kind === "phone")
        ? "Формат верный"
        : undefined,
  };
  if (kind === "phone") return <PhoneField {...props} />;
  return (
    <TextInput
      {...props}
      label={kind === "email" || kind === "telegram" ? labels[kind] : "Значение"}
      placeholder={kind === "telegram" ? "@username или t.me/username" : undefined}
      type={kind === "email" ? "email" : "text"}
      autoCorrect="off"
      autoCapitalize="none"
      spellCheck={false}
    />
  );
}
