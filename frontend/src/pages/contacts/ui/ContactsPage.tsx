import { CheckIcon } from "@phosphor-icons/react";
import { useTypes } from "@/features/type-management/useTypes";
import { useCallback, useEffect, useState } from "react";
import { Affix, Notification, Alert, Modal, Button, Box, Group } from "@mantine/core";
import { fetchCategories, type CategoryType } from "@/entities/category";
import type { User } from "@/entities/session";
import { AccountMenu } from "@/widgets/account-menu";
import { contactName } from "@/entities/contact";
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
  const [relationOpen, setRelationOpen] = useState(false);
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
  const editing = page.editingId !== null;
  return (
    <Box component="main" className="contacts-main" mih="100dvh">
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
            {contactName(page.created)}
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
      <Box className="contacts-content" w={pageWidth} mx="auto">
        <Group justify="flex-end" wrap="nowrap" gap="md" mb="lg">
          <ThemeSwitcher
            onContactsChanged={async () => {
              methods.reload();
              dates.reload();
              await Promise.all([loadCategories(), page.loadContacts()]);
            }}
          />
          <AccountMenu user={user} onSignOut={onSignOut} />
        </Group>
        {categoryStatus === "error" && (
          <Alert color="red" role="alert" mb="md">
            Не удалось загрузить категории.{" "}
            <Button variant="subtle" onClick={() => void loadCategories()}>
              Повторить
            </Button>
          </Alert>
        )}
        {page.formOpen && (
          <Modal
            opened
            title={editing ? "Редактировать контакт" : "Добавить контакт"}
            classNames={{ content: "winter-panel" }}
            size="xl"
            onClose={() => {
              if (!page.saving) page.cancelEditing();
            }}
          >
            <ContactForm
              methods={methods}
              dates={dates}
              saveError={page.saveError}
              onCategoriesChanged={async () => {
                await Promise.all([loadCategories(), page.loadContacts()]);
              }}
              initialValues={page.formValues}
              categories={categories}
              editingId={page.editingId}
              contacts={page.contacts}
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
          </Modal>
        )}
        <Modal opened={!!selected} title="Карточка контакта" onClose={() => setSelectedId(null)}>
          {selected && (
            <ContactCard
              contact={selected}
              onEdit={(contact) => {
                setSelectedId(null);
                page.openForm(contact);
              }}
              onDelete={(id) => void page.removeContact(id)}
            />
          )}
        </Modal>

        <ContactGraph
          categories={categories}
          onAddContact={() => page.openForm()}
          onAddRelation={() => setRelationOpen(true)}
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
          onEdit={page.openForm}
          onDelete={(id) => void page.removeContact(id)}
        />

        {relationOpen && (
          <RelationForm
            selfId={-user.id}
            contacts={page.contacts}
            onChanged={() => setRelationsVersion((v) => v + 1)}
            onClose={() => setRelationOpen(false)}
          />
        )}
      </Box>
    </Box>
  );
}
