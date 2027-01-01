'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CONTACT_TYPES,
  CONTACT_TYPE_LABELS,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
  type ContactType,
  type VerificationStatus,
} from '@smartlead/shared-constants';
import type { ContactDto } from '@smartlead/shared-types';
import { Alert, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { CheckboxField, Field, Input, Select, Textarea } from '@/components/ui/form';
import { getErrorMessage } from '@/services/api';
import { createContact, updateContact } from '@/services/contacts.service';
import { fetchBusinesses } from '@/services/businesses.service';

type EditableContact = Pick<
  ContactDto,
  | 'id'
  | 'name'
  | 'role'
  | 'email'
  | 'phone'
  | 'type'
  | 'verificationStatus'
  | 'isPrimary'
  | 'notes'
> & { businessId?: string };

interface ContactFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact: EditableContact | null;
  fixedBusinessId?: string;
  fixedBusinessName?: string;
}

interface FormState {
  businessId: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  type: ContactType;
  verificationStatus: VerificationStatus;
  isPrimary: boolean;
  notes: string;
}

function initialState(contact: EditableContact | null, fixedBusinessId?: string): FormState {
  return {
    businessId: contact?.businessId ?? fixedBusinessId ?? '',
    name: contact?.name ?? '',
    role: contact?.role ?? '',
    email: contact?.email ?? '',
    phone: contact?.phone ?? '',
    type: contact?.type ?? 'EMAIL',
    verificationStatus: contact?.verificationStatus ?? 'UNVERIFIED',
    isPrimary: contact?.isPrimary ?? false,
    notes: contact?.notes ?? '',
  };
}

export function ContactFormDialog(props: ContactFormDialogProps) {
  const { open, onOpenChange, contact, fixedBusinessId, fixedBusinessName } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <ContactFormContent
          key={contact?.id ?? `new-${fixedBusinessId ?? ''}`}
          onOpenChange={onOpenChange}
          contact={contact}
          fixedBusinessId={fixedBusinessId}
          fixedBusinessName={fixedBusinessName}
        />
      ) : null}
    </Dialog>
  );
}

function ContactFormContent({
  onOpenChange,
  contact,
  fixedBusinessId,
  fixedBusinessName,
}: Omit<ContactFormDialogProps, 'open'>) {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<FormState>(() =>
    initialState(contact, fixedBusinessId),
  );
  const [localError, setLocalError] = React.useState<string | null>(null);

  const needsBusinessPicker = !contact && !fixedBusinessId;
  const businessesQuery = useQuery({
    queryKey: ['businesses', 'options'],
    queryFn: ({ signal }) =>
      fetchBusinesses({ page: 1, pageSize: 100, sortBy: 'name', sortOrder: 'asc' }, signal),
    enabled: needsBusinessPicker,
  });

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const email = form.email.trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error('El correo no tiene un formato válido.');
      }
      if (!form.name.trim() && !email && !form.phone.trim()) {
        throw new Error('Indica al menos nombre, correo o teléfono para el contacto.');
      }
      if (contact) {
        return updateContact(contact.id, {
          name: form.name.trim() || null,
          role: form.role.trim() || null,
          email: email || null,
          phone: form.phone.trim() || null,
          type: form.type,
          verificationStatus: form.verificationStatus,
          isPrimary: form.isPrimary,
          notes: form.notes.trim() || null,
        });
      }
      if (!form.businessId) {
        throw new Error('Selecciona el negocio al que pertenece el contacto.');
      }
      return createContact({
        businessId: form.businessId,
        name: form.name.trim() || null,
        role: form.role.trim() || null,
        email: email || null,
        phone: form.phone.trim() || null,
        type: form.type,
        verificationStatus: form.verificationStatus,
        isPrimary: form.isPrimary,
        notes: form.notes.trim() || null,
        source: { sourceType: 'MANUAL', provider: 'Registro manual' },
      });
    },
    onSuccess: async (saved) => {
      setLocalError(null);
      await queryClient.invalidateQueries({ queryKey: ['contacts'] });
      await queryClient.invalidateQueries({ queryKey: ['business', saved.businessId] });
      await queryClient.invalidateQueries({ queryKey: ['businesses'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onOpenChange(false);
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  return (
    <DialogContent
      title={contact ? 'Editar contacto' : 'Nuevo contacto'}
        description="Registra datos de contacto con su estado de verificación. Los contactos nunca se crean desde redes sociales sin autorización."
        size="md"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setLocalError(null);
            mutation.mutate();
          }}
        >
          {localError ? <Alert variant="error">{localError}</Alert> : null}

          {fixedBusinessName ? (
            <p className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-ink-400">
              Negocio: <span className="text-ink-200">{fixedBusinessName}</span>
            </p>
          ) : null}

          {needsBusinessPicker ? (
            <Field label="Negocio" required>
              <Select
                required
                value={form.businessId}
                onChange={(event) => update('businessId', event.target.value)}
              >
                <option value="">Selecciona un negocio</option>
                {(businessesQuery.data?.items ?? []).map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre">
              <Input
                maxLength={160}
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="Nombre de la persona"
              />
            </Field>
            <Field label="Cargo">
              <Input
                maxLength={120}
                value={form.role}
                onChange={(event) => update('role', event.target.value)}
                placeholder="Gerente, administrador…"
              />
            </Field>
            <Field label="Correo electrónico">
              <Input
                type="email"
                maxLength={254}
                value={form.email}
                onChange={(event) => update('email', event.target.value)}
                placeholder="contacto@empresa.co"
              />
            </Field>
            <Field label="Teléfono">
              <Input
                maxLength={60}
                value={form.phone}
                onChange={(event) => update('phone', event.target.value)}
                placeholder="+57 300 000 0000"
              />
            </Field>
            <Field label="Tipo de contacto">
              <Select
                value={form.type}
                onChange={(event) => update('type', event.target.value as ContactType)}
              >
                {CONTACT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {CONTACT_TYPE_LABELS[type]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Verificación">
              <Select
                value={form.verificationStatus}
                onChange={(event) =>
                  update('verificationStatus', event.target.value as VerificationStatus)
                }
              >
                {VERIFICATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {VERIFICATION_STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Notas">
            <Textarea
              rows={2}
              maxLength={2000}
              value={form.notes}
              onChange={(event) => update('notes', event.target.value)}
            />
          </Field>

          <CheckboxField
            label="Contacto principal del negocio"
            description="Se usará como referencia preferente en propuestas y comunicaciones."
            checked={form.isPrimary}
            onChange={(event) => update('isPrimary', event.target.checked)}
          />

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              {contact ? 'Guardar cambios' : 'Crear contacto'}
            </Button>
          </div>
      </form>
    </DialogContent>
  );
}
