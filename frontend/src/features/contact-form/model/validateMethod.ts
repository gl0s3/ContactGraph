import { SHORT_TEXT_LIMIT, SHORT_TEXT_ERROR } from "@/shared/model/limits";
import { isEmail } from "@mantine/form";
import { telegramUsername } from "@/entities/contact";
import { normalizePhone } from "./phone";

const emailError = "Введите корректный адрес электронной почты";
const checkEmail = isEmail(emailError);

export function validateMethod(kind: string | undefined, value: string): string | undefined {
  if (!value.trim()) return "Укажите значение";
  if (value.length > SHORT_TEXT_LIMIT) return SHORT_TEXT_ERROR;
  if (kind === "telegram" && (value !== value.trim() || !telegramUsername(value)))
    return "Имя Telegram от 5 до 32 символов";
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

export function validateDate(value: string) {
  if (!value) return "Укажите дату";
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  ) return "Некорректная дата";
}
