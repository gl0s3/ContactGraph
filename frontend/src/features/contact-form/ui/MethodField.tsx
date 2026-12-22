import { SHORT_TEXT_LIMIT } from "@/shared/model/limits";
import { TextInput } from "@mantine/core";
import type { UseFormReturnType } from "@mantine/form";
import type { ContactFormValues } from "@/entities/contact";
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
  const input = form.getInputProps(path);
  const props = {
    value: input.value,
    onChange: input.onChange,
    onBlur: input.onBlur,
    error: input.error,
  };
  if (kind === "phone") return <PhoneField {...props} />;
  return (
    <TextInput
      {...props}
      maxLength={SHORT_TEXT_LIMIT}
      label={kind === "email" || kind === "telegram" ? labels[kind] : "Значение"}
      placeholder={kind === "telegram" ? "@username или t.me/username" : undefined}
      type={kind === "email" ? "email" : "text"}
      autoCorrect="off"
      autoCapitalize="none"
      spellCheck={false}
    />
  );
}
