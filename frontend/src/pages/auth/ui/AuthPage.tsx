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
import { ThemeSwitcher } from "@/features/theme-switcher";

const validateEmail = isEmail("Введите корректный адрес электронной почты");

export function AuthPage() {
  const [isRegistering, setIsRegistering] = useState(false);
  const [showStatus, setShowStatus] = useState(false);
  const form = useForm({
    initialValues: { email: "", password: "", confirmPassword: "" },
    validateInputOnBlur: true,
    validate: {
      email: (value) => validateEmail(value.trim()),
      password: (value) => {
        if (!value.trim()) return "Введите пароль";
        if (isRegistering && value.length < 8) return "Введите не менее 8 символов";
        return null;
      },
      confirmPassword: (value, values) => {
        if (!isRegistering) return null;
        if (!value) return "Повторите пароль";
        return value === values.password ? null : "Пароли не совпадают";
      },
    },
    onValuesChange: () => setShowStatus(false),
  });

  function switchMode() {
    setIsRegistering(!isRegistering);
    form.setValues({ password: "", confirmPassword: "" });
    form.clearErrors();
  }

  return (
    <Container component="main" size={460} py="xl">
      <Group justify="space-between" mb={40}>
        <Anchor href="/" fw={600}>
          ContactGraph
        </Anchor>
        <ThemeSwitcher />
      </Group>

      <Title ta="center" order={1}>
        {isRegistering ? "Создайте аккаунт" : "С возвращением!"}
      </Title>
      <Text c="dimmed" size="sm" ta="center" mt="xs">
        {isRegistering ? "Уже есть аккаунт?" : "Ещё нет аккаунта?"}{" "}
        <Anchor component="button" type="button" size="sm" onClick={switchMode}>
          {isRegistering ? "Войти" : "Зарегистрироваться"}
        </Anchor>
      </Text>

      <Paper withBorder shadow="md" p={{ base: "md", sm: "xl" }} mt="xl" radius="md">
        <form method="post" noValidate onSubmit={form.onSubmit(() => setShowStatus(isRegistering))}>
          <Stack gap="md">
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
                visibilityToggleButtonProps={{ "aria-label": "Показать или скрыть повтор пароля" }}
                required
                {...form.getInputProps("confirmPassword")}
              />
            )}
            {showStatus && (
              <Alert color="blue" role="status">
                Регистрация пока недоступна. Сервер авторизации ещё не подключён.
              </Alert>
            )}
            <Button type="submit" fullWidth>
              {isRegistering ? "Создать аккаунт" : "Войти"}
            </Button>
          </Stack>
        </form>
      </Paper>
    </Container>
  );
}
