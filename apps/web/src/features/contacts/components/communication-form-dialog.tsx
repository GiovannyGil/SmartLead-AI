'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  COMMUNICATION_CHANNELS,
  COMMUNICATION_CHANNEL_LABELS,
  type CommunicationChannel,
  type CommunicationDirection,
} from '@smartlead/shared-constants';
import type { CommunicationDto } from '@smartlead/shared-types';
import { Alert, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { getErrorMessage } from '@/services/api';
import { fetchBusinesses } from '@/services/businesses.service';
import {
  createCommunication,
  fetchBusinessContacts,
  updateCommunication,
} from '@/services/contacts.service';

interface CommunicationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  communication: CommunicationDto | null;
  fixedBusinessId?: string;
  fixedBusinessName?: string;
}

interface FormState {
  businessId: string;
  contactId: string;
  channel: CommunicationChannel;
  direction: CommunicationDirection;
  subject: string;
  content: string;
  outcome: string;
  notes: string;
  occurredAt: string;
}

function toLocalInput(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
}

function initialState(
  communication: CommunicationDto | null,
  fixedBusinessId?: string,
): FormState {
  return {
    businessId: communication?.businessId ?? fixedBusinessId ?? '',
    contactId: communication?.contactId ?? '',
    channel: communication?.channel ?? 'EMAIL',
    direction: communication?.direction ?? 'OUTBOUND',
    subject: communication?.subject ?? '',
    content: communication?.content ?? '',
    outcome: communication?.outcome ?? '',
    notes: communication?.notes ?? '',
    occurredAt: toLocalInput(communication?.occurredAt),
  };
}

export function CommunicationFormDialog(props: CommunicationFormDialogProps) {
  const { open, onOpenChange, communication, fixedBusinessId, fixedBusinessName } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <CommunicationFormContent
          key={communication?.id ?? `new-${fixedBusinessId ?? ''}`}
          onOpenChange={onOpenChange}
          communication={communication}
          fixedBusinessId={fixedBusinessId}
          fixedBusinessName={fixedBusinessName}
        />
      ) : null}
    </Dialog>
  );
}

function CommunicationFormContent({
  onOpenChange,
  communication,
  fixedBusinessId,
  fixedBusinessName,
}: Omit<CommunicationFormDialogProps, 'open'>) {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<FormState>(() =>
    initialState(communication, fixedBusinessId),
  );
  const [localError, setLocalError] = React.useState<string | null>(null);

  const needsBusinessPicker = !communication && !fixedBusinessId;
  const businessesQuery = useQuery({
    queryKey: ['businesses', 'options'],
    queryFn: ({ signal }) =>
      fetchBusinesses({ page: 1, pageSize: 100, sortBy: 'name', sortOrder: 'asc' }, signal),
    enabled: needsBusinessPicker,
  });
  const contactsQuery = useQuery({
    queryKey: ['business', form.businessId, 'contacts'],
    queryFn: ({ signal }) => fetchBusinessContacts(form.businessId, signal),
    enabled: Boolean(form.businessId),
  });

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const mutation = useMutation({
    mutationFn: async () => {
      if (!form.businessId) {
        throw new Error('Selecciona el negocio de la comunicación.');
      }
      const occurredAt = form.occurredAt
        ? new Date(form.occurredAt).toISOString()
        : undefined;
      const payload = {
        channel: form.channel,
        direction: form.direction,
        subject: form.subject.trim() || null,
        content: form.content.trim() || null,
        outcome: form.outcome.trim() || null,
        notes: form.notes.trim() || null,
        ...(occurredAt ? { occurredAt } : {}),
      };
      if (communication) {
        return updateCommunication(communication.id, payload);
      }
      return createCommunication({
        businessId: form.businessId,
        contactId: form.contactId || null,
        ...payload,
      });
    },
    onSuccess: async (saved) => {
      setLocalError(null);
      await queryClient.invalidateQueries({ queryKey: ['communications'] });
      await queryClient.invalidateQueries({ queryKey: ['business', saved.businessId] });
      await queryClient.invalidateQueries({ queryKey: ['businesses'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onOpenChange(false);
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  return (
    <DialogContent
      title={communication ? 'Editar comunicación' : 'Registrar comunicación'}
        description="Los envíos salientes se bloquean si el negocio, contacto, correo, dominio o teléfono están en la lista de exclusión."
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
                onChange={(event) => {
                  update('businessId', event.target.value);
                  update('contactId', '');
                }}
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
            <Field label="Canal" required>
              <Select
                value={form.channel}
                onChange={(event) =>
                  update('channel', event.target.value as CommunicationChannel)
                }
              >
                {COMMUNICATION_CHANNELS.map((channel) => (
                  <option key={channel} value={channel}>
                    {COMMUNICATION_CHANNEL_LABELS[channel]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Dirección" required>
              <Select
                value={form.direction}
                onChange={(event) =>
                  update('direction', event.target.value as CommunicationDirection)
                }
              >
                <option value="OUTBOUND">Saliente (nosotros contactamos)</option>
                <option value="INBOUND">Entrante (el prospecto respondió)</option>
              </Select>
            </Field>
            <Field label="Contacto asociado">
              <Select
                value={form.contactId}
                onChange={(event) => update('contactId', event.target.value)}
                disabled={!form.businessId}
              >
                <option value="">Sin contacto específico</option>
                {(contactsQuery.data ?? []).map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.name ?? contact.email ?? contact.phone ?? 'Contacto'}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Fecha y hora">
              <Input
                type="datetime-local"
                value={form.occurredAt}
                onChange={(event) => update('occurredAt', event.target.value)}
              />
            </Field>
            <Field label="Asunto" className="sm:col-span-2">
              <Input
                maxLength={300}
                value={form.subject}
                onChange={(event) => update('subject', event.target.value)}
                placeholder="Presentación de servicios"
              />
            </Field>
            <Field label="Contenido o resumen" className="sm:col-span-2">
              <Textarea
                rows={4}
                maxLength={10000}
                value={form.content}
                onChange={(event) => update('content', event.target.value)}
              />
            </Field>
            <Field label="Resultado">
              <Input
                maxLength={500}
                value={form.outcome}
                onChange={(event) => update('outcome', event.target.value)}
                placeholder="Solicitó información, agendó llamada…"
              />
            </Field>
            <Field label="Notas internas">
              <Input
                maxLength={2000}
                value={form.notes}
                onChange={(event) => update('notes', event.target.value)}
              />
            </Field>
          </div>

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
              {communication ? 'Guardar cambios' : 'Registrar comunicación'}
            </Button>
          </div>
      </form>
    </DialogContent>
  );
}
