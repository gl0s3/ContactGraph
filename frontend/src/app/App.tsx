import { MantineProvider } from "@mantine/core";
import "@mantine/core/styles.css";
import "./styles/global.css";
import { ContactsPage } from "@/pages/contacts";

export default function App() {
  return (
    <MantineProvider defaultColorScheme="auto">
      <ContactsPage />
    </MantineProvider>
  );
}