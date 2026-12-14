import { playActionEffect } from "@/shared/ui/arcade-effects";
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

  const [created, setCreated] = useState<Contact | null>(null);
  const [saveError, setSaveError] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formValues, setFormValues] = useState<ContactFormValues>(emptyContactFormValues);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (!created) return;
    const timeout = window.setTimeout(() => setCreated(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [created]);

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
    setSaveError("");
    setEditingId(null);
    setFormValues(emptyContactFormValues);
  }, []);

  const startEditing = useCallback((contact: Contact) => {
    setEditingId(contact.id);
    setFormValues(contactToFormValues(contact));
    setSaveError("");
  }, []);

  const saveContact = useCallback(
    async (values: ContactFormValues) => {
      setSaveError("");
      setCreated(null);
      setSaving(true);
      try {
        if (editingId === null) {
          const saved = await createContact(values);
          setCreated(saved);
          setContacts((current) => [saved, ...current.filter((c) => c.id !== saved.id)]);
          setFormKey((k) => k + 1);
        } else {
          await updateContact(editingId, values);
        }
        playActionEffect("success");
        resetForm();
        await loadContacts();
      } catch (err) {
        console.error("Ошибка сохранения:", err);
        setSaveError(err instanceof Error ? err.message : "Не удалось сохранить контакт");
      } finally {
        setSaving(false);
      }
    },
    [editingId, loadContacts, resetForm],
  );

  const removeContact = useCallback(
    async (id: number) => {
      try {
        await deleteContact(id);
        setCreated((current) => (current?.id === id ? null : current));
        playActionEffect("delete");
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
    created,
    setCreated,
    loading,
    saveError,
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
