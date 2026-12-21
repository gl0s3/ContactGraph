import { SHORT_TEXT_LIMIT, SHORT_TEXT_ERROR } from "@/shared/model/limits";
import { isEmail } from "@mantine/form";
import { telegramUsername } from "@/entities/contact";
import { normalizePhone } from "./phone";

const emailError = "Введите корректный адрес электронной почты";
const checkEmail = isEmail(emailError);

export function validateMethod(kind: string | undefined, value: string): string | undefined {
  if (!value.trim()) return "Укажите значение";
  if (kind !== "date" && value.length > SHORT_TEXT_LIMIT) return SHORT_TEXT_ERROR;
  if (kind === "telegram" && (value !== value.trim() || !telegramUsername(value)))
    return "Введите имя Telegram из 5–32 символов, например @username";
  if (kind === "phone" && !normalizePhone(value)) return "Введите корректный номер телефона";
  if (kind === "email") {
    const email = value.trim();
    const [local, domain] = email.split("@");
    if (
      email.length > 254 ||
      checkEmail(email) ||
      local.length > 64 ||
      local.startsWith(".") ||
      local.endsWith(".") ||
      email.includes("..") ||
      domain
        .split(".")
        .some((part) => part.length > 63 || part.startsWith("-") || part.endsWith("-"))
    )
      return emailError;
  }
}
