import { useCallback, useEffect, useState } from "react";
import {
  contactToFormValues,
  createContact,
  deleteContact,
  emptyContactFormValues,
  fetchContacts,
  updateContact,
  type Contact,
  type ContactFormValues,
} from "@/entities/contact";

export function useContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [formValues, setFormValues] = useState<ContactFormValues>(emptyContactFormValues);
  const [formKey, setFormKey] = useState(0);

  const requestContacts = useCallback(
    () =>
      fetchContacts()
        .then((data) => {
          setContacts(data);
          setError("");
        })
        .catch((err) => {
          console.error("Ошибка загрузки:", err);
          setError("Не удалось загрузить контакты");
        })
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    void requestContacts();
  }, [requestContacts]);

  const loadContacts = useCallback(() => {
    setLoading(true);
    return requestContacts();
  }, [requestContacts]);

  const resetForm = useCallback(() => {
    setEditingId(null);
    setFormValues(emptyContactFormValues);
    setFormKey((k) => k + 1);
  }, []);

  const startEditing = useCallback((contact: Contact) => {
    setEditingId(contact.id);
    setFormValues(contactToFormValues(contact));
    setFormKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const saveContact = useCallback(
    async (values: ContactFormValues) => {
      setSaving(true);
      try {
        if (editingId === null) {
          await createContact(values);
        } else {
          await updateContact(editingId, values);
        }
        document.dispatchEvent(new CustomEvent("cg-action-effect", { detail: "success" }));
        resetForm();
        await loadContacts();
      } catch (err) {
        console.error("Ошибка сохранения:", err);
        setError(err instanceof Error ? err.message : "Не удалось сохранить контакт");
      } finally {
        setSaving(false);
      }
    },
    [editingId, loadContacts, resetForm],
  );

  const removeContact = useCallback(
    async (id: number) => {
      if (!window.confirm("Удалить контакт?")) return;
      try {
        await deleteContact(id);
        document.dispatchEvent(new CustomEvent("cg-action-effect", { detail: "delete" }));
        if (editingId === id) resetForm();
        await loadContacts();
      } catch (err) {
        console.error("Ошибка удаления:", err);
        setError("Не удалось удалить контакт");
      }
    },
    [editingId, loadContacts, resetForm],
  );

  return {
    contacts,
    loading,
    saving,
    error,
    editingId,
    formValues,
    formKey,
    loadContacts,
    startEditing,
    cancelEditing: resetForm,
    saveContact,
    removeContact,
  };
}
