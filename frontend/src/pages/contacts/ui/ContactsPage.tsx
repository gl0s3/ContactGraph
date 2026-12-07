import { useState } from "react";
import { Anchor, Container, Text, Title, Group } from "@mantine/core";
import { ContactForm } from "@/features/contact-form";
import { ContactList } from "@/widgets/contact-list";
import { ContactGraph } from "@/widgets/contact-graph";
import { useContactsPage } from "../model/useContactsPage";
import { RelationForm } from "@/features/relation-form";
import { ThemeSwitcher } from "@/features/theme-switcher";

export function ContactsPage() {
  const page = useContactsPage();
  const [relationsVersion, setRelationsVersion] = useState(0);

  return (
    <Container size="md" py="xl">
      <Group justify="space-between">
        <Title order={1}>ContactGraph</Title>
        <Group>
          <Anchor href="/auth">Войти</Anchor>
          <ThemeSwitcher />
        </Group>
      </Group>
      <Text c="dimmed" mb="xl">
        Управление контактами
      </Text>

      <ContactForm
        key={page.formKey}
        initialValues={page.formValues}
        categories={page.categories}
        isEditing={page.editingId !== null}
        saving={page.saving}
        onSubmit={page.saveContact}
        onCancel={page.cancelEditing}
      />

      <RelationForm contacts={page.contacts} onCreated={() => setRelationsVersion((v) => v + 1)} />

      <ContactList
        contacts={page.contacts}
        loading={page.loading}
        error={page.error}
        onRefresh={() => void page.loadContacts()}
        onEdit={page.startEditing}
        onDelete={(id) => void page.removeContact(id)}
      />

      <ContactGraph contacts={page.contacts} relationsVersion={relationsVersion} />
    </Container>
  );
}
