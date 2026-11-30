import { Container, Text, Title } from "@mantine/core";
import { ContactForm } from "@/features/contact-form";
import { ContactList } from "@/widgets/contact-list";
import { ContactGraph } from "@/widgets/contact-graph";
import { useContactsPage } from "../model/useContactsPage";

export function ContactsPage() {
  const page = useContactsPage();

  return (
    <Container size="md" py="xl">
      <Title order={1}>ContactGraph</Title>
      <Text c="dimmed" mb="xl">
        Управление контактами
      </Text>

      <ContactForm
        key={page.formKey}
        initialValues={page.formValues}
        isEditing={page.editingId !== null}
        saving={page.saving}
        onSubmit={page.saveContact}
        onCancel={page.cancelEditing}
      />

      <ContactList
        contacts={page.contacts}
        loading={page.loading}
        error={page.error}
        onRefresh={() => void page.loadContacts()}
        onEdit={page.startEditing}
        onDelete={(id) => void page.removeContact(id)}
      />
      
      <ContactGraph contacts={page.contacts} />
    </Container>
  );
}