import { CheckIcon, GraphIcon } from "@phosphor-icons/react";
import { emptyContactFormValues } from "@/entities/contact";
import { useTypes } from "@/features/type-management/useTypes";
import { useCallback, useEffect, useState } from "react";
import {
  Affix,
  Notification,
  Alert,
  Modal,
  Button,
  AppShell,
  Box,
  ThemeIcon,
  Title,
  Group,
} from "@mantine/core";
import { fetchCategories, type CategoryType } from "@/entities/category";
import type { User } from "@/entities/session";
import { AccountMenu } from "@/widgets/account-menu";
import { ContactForm } from "@/features/contact-form";
import { ContactCard, ContactList } from "@/widgets/contact-list";
import { ContactGraph } from "@/widgets/contact-graph";
import { useContactsPage } from "../model/useContactsPage";
import { RelationForm } from "@/features/relation-form";
import { ThemeSwitcher } from "@/features/theme-switcher";

const pageWidth = { base: "94%", sm: "92%", lg: "88%" };

export function ContactsPage({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const page = useContactsPage();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = page.contacts.find((c) => c.id === selectedId);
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

  const methods = useTypes("/contact-method-types");
  const dates = useTypes("/important-date-types");
  const renderForm = (editing: boolean) => (
    <ContactForm
      key={editing ? page.editingId : page.formKey}
      methods={methods}
      dates={dates}
      saveError={editing === (page.editingId !== null) ? page.saveError : ""}
      onCategoriesChanged={async () => {
        await Promise.all([loadCategories(), page.loadContacts()]);
      }}
      initialValues={editing ? page.formValues : emptyContactFormValues}
      categories={categories}
      isEditing={editing}
      saving={page.saving || (!editing && page.editingId !== null)}
      categoriesReady={categoryStatus === "ready"}
      onCategoryCreated={(category) =>
        setCategories((current) =>
          current.some(({ id }) => id === category.id) ? current : [...current, category],
        )
      }
      onSubmit={page.saveContact}
      onCancel={page.cancelEditing}
    />
  );
  return (
    <AppShell header={{ height: 68 }}>
      {page.created && (
        <Affix position={{ top: 80, right: 12 }} zIndex={150}>
          <Notification
            role="status"
            color="teal"
            icon={<CheckIcon />}
            title="Контакт добавлен"
            withBorder
            maw="min(24rem, 92vw)"
            style={{ overflowWrap: "anywhere" }}
            onClose={() => page.setCreated(null)}
          >
            {page.created.name} {page.created.lastName}
            <Button
              ml="xs"
              size="compact-xs"
              variant="subtle"
              onClick={() => {
                setSelectedId(page.created!.id);
                page.setCreated(null);
              }}
            >
              Открыть карточку
            </Button>
          </Notification>
        </Affix>
      )}
      <AppShell.Header>
        <Group justify="space-between" h="100%" w={pageWidth} mx="auto" wrap="nowrap" gap="xs">
          <Group gap="xs" wrap="nowrap">
            <ThemeIcon size="lg" visibleFrom="xs">
              <GraphIcon size={22} weight="bold" />
            </ThemeIcon>
            <Title order={1} size="h3">
              ContactGraph
            </Title>
          </Group>
          <Group gap="sm" wrap="nowrap">
            <ThemeSwitcher />
            <AccountMenu user={user} onSignOut={onSignOut} />
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Main className="contacts-main">
        <Box className="contacts-content" w={pageWidth} mx="auto">
          {categoryStatus === "error" && (
            <Alert color="red" role="alert" mb="md">
              Не удалось загрузить категории.{" "}
              <Button variant="subtle" onClick={() => void loadCategories()}>
                Повторить
              </Button>
            </Alert>
          )}
          {renderForm(false)}
          {page.editingId !== null && (
            <Modal
              opened
              title="Карточка контакта"
              size="xl"
              onClose={() => {
                if (!page.saving) page.cancelEditing();
              }}
            >
              {renderForm(true)}
            </Modal>
          )}
          <Modal opened={!!selected} title="Карточка контакта" onClose={() => setSelectedId(null)}>
            {selected && (
              <ContactCard
                contact={selected}
                onEdit={(contact) => {
                  setSelectedId(null);
                  page.startEditing(contact);
                }}
                onDelete={(id) => void page.removeContact(id)}
              />
            )}
          </Modal>

          <RelationForm
            selfId={-user.id}
            contacts={page.contacts}
            onChanged={() => setRelationsVersion((v) => v + 1)}
          />

          <ContactGraph
            onView={(c) => setSelectedId(c.id)}
            selfId={-user.id}
            contacts={page.contacts}
            relationsVersion={relationsVersion}
          />

          <ContactList
            onView={(c) => setSelectedId(c.id)}
            contacts={page.contacts}
            loading={page.loading}
            error={page.error}
            onRefresh={() => void page.loadContacts()}
            onEdit={page.startEditing}
            onDelete={(id) => void page.removeContact(id)}
          />
        </Box>
      </AppShell.Main>
    </AppShell>
  );
}
