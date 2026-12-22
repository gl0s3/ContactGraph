import { SHORT_TEXT_ERROR, SHORT_TEXT_LIMIT } from "@/shared/model/limits";
import { playActionEffect } from "@/shared/ui/arcade-effects";
import { useState } from "react";
import {
  Alert,
  Anchor,
  Button,
  Container,
  Group,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { isEmail, useForm } from "@mantine/form";
import { login, register, type AuthResult } from "@/entities/session";
import { ThemeSwitcher } from "@/features/theme-switcher";

const validateEmail = isEmail("Введите корректный адрес электронной почты");

export function AuthPage({ onSuccess }: { onSuccess: (result: AuthResult) => void }) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const form = useForm({
    initialValues: { name: "", email: "", password: "", confirmPassword: "" },
    validateInputOnChange: true,
    validateInputOnBlur: true,
    validate: {
      name: (value) => {
        if (!isRegistering) return null;
        if (!value.trim()) return "Введите имя";
        if (!/\p{L}/u.test(value)) return "Укажите хотя бы одну букву";
        return value.length <= SHORT_TEXT_LIMIT ? null : SHORT_TEXT_ERROR;
      },
      email: (value) => validateEmail(value.trim()),
      password: (value) => {
        if (!value.trim()) return "Введите пароль";
        if (isRegistering && value.length < 8) return "Введите не менее 8 символов";
        if (isRegistering && new TextEncoder().encode(value).length > 128)
          return "Пароль слишком длинный";
        return null;
      },
      confirmPassword: (value, values) => {
        if (!isRegistering) return null;
        if (!value) return "Повторите пароль";
        return value === values.password ? null : "Пароли не совпадают";
      },
    },
    onValuesChange: () => setError(""),
  });

  form.watch("password", () => {
    if (isRegistering && form.isTouched("confirmPassword")) form.validateField("confirmPassword");
  });

  async function submit({ name, email, password }: typeof form.values) {
    if (submitting) return;
    setError("");
    setSubmitting(true);
    try {
      const credentials = { email: email.trim(), password };
      const result = isRegistering
        ? await register({ ...credentials, name: name.trim() })
        : await login(credentials);
      playActionEffect("success");
      onSuccess(result);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Не удалось выполнить запрос");
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode() {
    if (submitting) return;
    setIsRegistering(!isRegistering);
    form.setValues({ password: "", confirmPassword: "" });
    form.clearErrors();
  }

  return (
    <Container component="main" className="auth-page" size="sm">
      <Group justify="center" wrap="nowrap" mb="xl">
        <ThemeSwitcher />
      </Group>

      <Stack gap={0} maw={430} mx="auto">
        <Title ta="center" order={1}>
          {isRegistering ? "Создайте аккаунт" : "С возвращением!"}
        </Title>
        <Text c="dimmed" size="sm" ta="center" mt="xs">
          {isRegistering ? "Уже есть аккаунт?" : "Ещё нет аккаунта?"}{" "}
          <Anchor
            component="button"
            type="button"
            size="sm"
            disabled={submitting}
            onClick={switchMode}
          >
            {isRegistering ? "Войти" : "Зарегистрироваться"}
          </Anchor>
        </Text>

        <Paper withBorder shadow="md" p={{ base: "md", sm: "xl" }} mt="xl" radius="md">
          <form method="post" noValidate onSubmit={form.onSubmit(submit)}>
            <Stack gap="md">
              {isRegistering && (
                <TextInput
                  label="Имя"
                  autoComplete="name"
                  maxLength={SHORT_TEXT_LIMIT}
                  required
                  {...form.getInputProps("name")}
                />
              )}
              <TextInput
                label="Электронная почта"
                placeholder="name@example.com"
                type="email"
                autoComplete="email"
                required
                {...form.getInputProps("email")}
              />
              <PasswordInput
                key={isRegistering ? "new-password" : "current-password"}
                label="Пароль"
                description={isRegistering ? "Не менее 8 символов" : undefined}
                autoComplete={isRegistering ? "new-password" : "current-password"}
                visibilityToggleButtonProps={{ "aria-label": "Показать или скрыть пароль" }}
                required
                {...form.getInputProps("password")}
              />
              {isRegistering && (
                <PasswordInput
                  label="Повторите пароль"
                  autoComplete="new-password"
                  visibilityToggleButtonProps={{
                    "aria-label": "Показать или скрыть повтор пароля",
                  }}
                  required
                  {...form.getInputProps("confirmPassword")}
                />
              )}
              {error && (
                <Alert color="red" role="alert">
                  {error}
                </Alert>
              )}
              <Button type="submit" fullWidth loading={submitting}>
                {isRegistering ? "Создать аккаунт" : "Войти"}
              </Button>
            </Stack>
          </form>
        </Paper>
      </Stack>
    </Container>
  );
}
