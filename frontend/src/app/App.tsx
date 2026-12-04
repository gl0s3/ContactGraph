import { MantineProvider } from "@mantine/core";
import "@mantine/core/styles.css";
import "./styles/global.css";
import { AuthPage } from "@/pages/auth";
import { ContactsPage } from "@/pages/contacts";

export default function App() {
  return (
    <MantineProvider defaultColorScheme="auto">
      {/^\/auth\/?$/.test(window.location.pathname) ? <AuthPage /> : <ContactsPage />}
    </MantineProvider>
  );
}
