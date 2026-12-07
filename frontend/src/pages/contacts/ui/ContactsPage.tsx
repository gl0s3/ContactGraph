import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Container, Text, Title, Group } from "@mantine/core";
import { fetchCategories, type CategoryType } from "@/entities/category";
import type { User } from "@/entities/session";
import { CategoryManager } from "@/features/category-management";
import { AccountMenu } from "@/widgets/account-menu";
import { ContactForm } from "@/features/contact-form";
import { ContactList } from "@/widgets/contact-list";
import { ContactGraph } from "@/widgets/contact-graph";
import { useContactsPage } from "../model/useContactsPage";
import { RelationForm } from "@/features/relation-form";
import { ThemeSwitcher } from "@/features/theme-switcher";

export function ContactsPage({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const page = useContactsPage();
  const [relationsVersion, setRelationsVersion] = useState(0);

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
        <Group>
          <AccountMenu user={user} onSignOut={onSignOut} />
          <ThemeSwitcher />
        </Group>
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
      <Group mb="md">
        <CategoryManager
          categories={categories}
          onChanged={async () => {
            await Promise.all([loadCategories(), page.loadContacts()]);
          }}
        />
      </Group>
      <ContactForm
        key={page.formKey}
        initialValues={page.formValues}
        categories={categories}
        isEditing={page.editingId !== null}
        saving={page.saving}
        onSubmit={(values) =>
          void page.saveContact({
            ...values,
            categoryIds:
              categoryStatus === "ready"
                ? values.categoryIds.filter((id) =>
                    categories.some((category) => String(category.id) === id),
                  )
                : values.categoryIds,
          })
        }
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
