import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Container, Text, Title, Group } from "@mantine/core";
import { fetchCategories, type CategoryType } from "@/entities/category";
import type { User } from "@/entities/session";
import { SettingsMenu } from "@/features/settings-menu";
import { ContactForm } from "@/features/contact-form";
import { ContactList } from "@/widgets/contact-list";
import { ContactGraph } from "@/widgets/contact-graph";
import { RelationForm } from "@/features/relation-form";
import { useContactsPage } from "../model/useContactsPage";

export function ContactsPage({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const page = useContactsPage();
  const [relationsVersion, setRelationsVersion] = useState(0);
  const [relationFormOpen, setRelationFormOpen] = useState(false);
  const contactFormRef = useRef<HTMLDivElement>(null);

  const [categories, setCategories] = useState<CategoryType[]>([]);
  const [categoryStatus, setCategoryStatus] = useState<"loading" | "ready" | "error">("loading");

  const loadCategories = useCallback(
    () =>
      fetchCategories()
        .then((data) => {
          setCategories(data);
          setCategoryStatus("ready");
        })
        .catch(() => setCategoryStatus("error")),
    [],
  );

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  return (
    <Container size="md" py="xl">
      <Group justify="space-between">
        <Title order={1}>ContactGraph</Title>
        <SettingsMenu
          user={user}
          categories={categories}
          onCategoriesChanged={async () => {
            await Promise.all([loadCategories(), page.loadContacts()]);
          }}
          onSignOut={onSignOut}
        />
      </Group>
      <Text c="dimmed" mb="xl">
        Управление контактами
      </Text>

      {categoryStatus === "error" && (
        <Alert color="red" role="alert" mb="md">
          Не удалось загрузить категории.{" "}
          <Button variant="subtle" onClick={() => void loadCategories()}>
            Повторить
          </Button>
        </Alert>
      )}

      <div ref={contactFormRef}>
        <ContactForm
          key={page.formKey}
          initialValues={page.formValues}
          categories={categories}
          isEditing={page.editingId !== null}
          saving={page.saving}
          categoriesReady={categoryStatus === "ready"}
          onCategoryCreated={(category) =>
            setCategories((current) =>
              current.some(({ id }) => id === category.id) ? current : [...current, category],
            )
          }
          onSubmit={page.saveContact}
          onCancel={page.cancelEditing}
        />
      </div>

      <ContactList
        contacts={page.contacts}
        loading={page.loading}
        error={page.error}
        onRefresh={() => void page.loadContacts()}
        onEdit={page.startEditing}
        onDelete={(id) => void page.removeContact(id)}
      />

      <ContactGraph
        contacts={page.contacts}
        categories={categories}
        relationsVersion={relationsVersion}
        onAddContact={() =>
          contactFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
        onAddRelation={() => setRelationFormOpen(true)}
      />

      <RelationForm
        contacts={page.contacts}
        opened={relationFormOpen}
        onClose={() => setRelationFormOpen(false)}
        onCreated={() => setRelationsVersion((v) => v + 1)}
      />
    </Container>
  );
}