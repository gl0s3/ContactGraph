import {
  createTheme,
  Modal,
  Alert,
  Button,
  Center,
  Container,
  Loader,
  MantineProvider,
  Stack,
} from "@mantine/core";
import { useEffect } from "react";
import "@mantine/core/styles.css";
import "./styles/global.css";
import { AuthPage } from "@/pages/auth";
import { ContactsPage } from "@/pages/contacts";
import { ArcadeEffects } from "@/shared/ui/arcade-effects";
import { useSession } from "./useSession";

const theme = createTheme({
  primaryColor: "indigo",
  defaultRadius: "md",
  components: {
    Modal: Modal.extend({
      defaultProps: { centered: true, overlayProps: { backgroundOpacity: 0.35, blur: 2 } },
    }),
  },
});

function AppContent() {
  const { session, signIn, signOut, retry } = useSession();

  useEffect(() => {
    const authPath = /^\/auth\/?$/.test(window.location.pathname);
    if (session.status === "guest" && !authPath) window.history.replaceState(null, "", "/auth");
    if (session.status === "authenticated" && authPath) window.history.replaceState(null, "", "/");
  }, [session.status]);

  if (session.status === "authenticated") {
    return <ContactsPage user={session.user} onSignOut={signOut} />;
  }
  if (session.status === "guest") return <AuthPage onSuccess={signIn} />;
  if (session.status === "error") {
    return (
      <Container size="xs" py="xl">
        <Stack>
          <Alert color="red" role="alert">
            Не удалось проверить сессию
          </Alert>
          <Button onClick={retry}>Повторить</Button>
          <Button variant="default" onClick={signOut}>
            Выйти из аккаунта
          </Button>
        </Stack>
      </Container>
    );
  }
  return (
    <Center py="xl">
      <Loader aria-label="Проверка сессии" />
    </Center>
  );
}

export default function App() {
  return (
    <MantineProvider theme={theme} defaultColorScheme="auto">
      <AppContent />
      <ArcadeEffects />
    </MantineProvider>
  );
}
