'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProposalSummary } from '@smartlead/shared-types';
import { Alert, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { CheckboxField, Field, Select } from '@/components/ui/form';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { getErrorMessage } from '@/services/api';
import { fetchBusiness, fetchBusinesses } from '@/services/businesses.service';
import { fetchBusinessContacts } from '@/services/contacts.service';
import { generateProposal } from '@/services/proposals.service';

interface ProposalGenerateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fixedBusinessId?: string;
  fixedBusinessName?: string;
  onGenerated?: (proposal: ProposalSummary) => void;
}

export function ProposalGenerateDialog(props: ProposalGenerateDialogProps) {
  const { open, onOpenChange, fixedBusinessId, fixedBusinessName, onGenerated } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <ProposalGenerateContent
          key={fixedBusinessId ?? 'new'}
          onOpenChange={onOpenChange}
          fixedBusinessId={fixedBusinessId}
          fixedBusinessName={fixedBusinessName}
          onGenerated={onGenerated}
        />
      ) : null}
    </Dialog>
  );
}

function ProposalGenerateContent({
  onOpenChange,
  fixedBusinessId,
  fixedBusinessName,
  onGenerated,
}: Omit<ProposalGenerateDialogProps, 'open'>) {
  const queryClient = useQueryClient();
  const [businessId, setBusinessId] = React.useState(fixedBusinessId ?? '');
  const [contactId, setContactId] = React.useState('');
  const [tone, setTone] = React.useState<'profesional' | 'cercano' | 'directo'>(
    'profesional',
  );
  const [selectedOpportunityIds, setSelectedOpportunityIds] = React.useState<
    string[] | null
  >(null);
  const [localError, setLocalError] = React.useState<string | null>(null);

  const businessesQuery = useQuery({
    queryKey: ['businesses', 'options'],
    queryFn: ({ signal }) =>
      fetchBusinesses({ page: 1, pageSize: 100, sortBy: 'name', sortOrder: 'asc' }, signal),
    enabled: !fixedBusinessId,
  });
  const businessQuery = useQuery({
    queryKey: ['business', businessId],
    queryFn: ({ signal }) => fetchBusiness(businessId, signal),
    enabled: Boolean(businessId),
  });
  const contactsQuery = useQuery({
    queryKey: ['business', businessId, 'contacts'],
    queryFn: ({ signal }) => fetchBusinessContacts(businessId, signal),
    enabled: Boolean(businessId),
  });

  const opportunities = (businessQuery.data?.opportunities ?? []).filter(
    (opportunity) => opportunity.isActive,
  );
  const selectedOpportunities =
    selectedOpportunityIds ?? opportunities.map((opportunity) => opportunity.id);

  function updateBusiness(value: string) {
    setBusinessId(value);
    setContactId('');
    setSelectedOpportunityIds(null);
  }

  function toggleOpportunity(id: string) {
    setSelectedOpportunityIds((current) => {
      const selected = current ?? opportunities.map((opportunity) => opportunity.id);
      return selected.includes(id)
        ? selected.filter((item) => item !== id)
        : [...selected, id];
    });
  }

  const mutation = useMutation({
    mutationFn: () => {
      if (!businessId) {
        throw new Error('Selecciona el negocio para la propuesta.');
      }
      return generateProposal({
        businessId,
        contactId: contactId || null,
        tone,
        ...(selectedOpportunities.length > 0
          ? { opportunityIds: selectedOpportunities }
          : {}),
      });
    },
    onSuccess: async (proposal) => {
      setLocalError(null);
      await queryClient.invalidateQueries({ queryKey: ['proposals'] });
      await queryClient.invalidateQueries({ queryKey: ['business', proposal.businessId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onOpenChange(false);
      onGenerated?.(proposal);
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  return (
    <DialogContent
      title="Generar propuesta"
        description="Se usa Ollama si está disponible y configurado; si no, se genera un borrador determinista con la evidencia del análisis. Revisa y edita siempre antes de enviar."
        size="lg"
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

          {businessId ? (
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-ink-400">
              Negocio:{' '}
              <span className="text-ink-200">
                {fixedBusinessName ?? businessQuery.data?.name ?? 'Cargando…'}
              </span>
            </div>
          ) : (
            <Field label="Negocio" required>
              <Select
                required
                value={businessId}
                onChange={(event) => updateBusiness(event.target.value)}
              >
                <option value="">Selecciona un negocio</option>
                {(businessesQuery.data?.items ?? []).map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contacto destinatario">
              <Select
                value={contactId}
                onChange={(event) => setContactId(event.target.value)}
                disabled={!businessId}
              >
                <option value="">Sin contacto específico</option>
                {(contactsQuery.data ?? []).map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.name ?? contact.email ?? contact.phone ?? 'Contacto'}
                    {contact.email ? ` · ${contact.email}` : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tono" hint="Se pasa al modelo como preferencia de redacción.">
              <Select
                value={tone}
                onChange={(event) =>
                  setTone(event.target.value as 'profesional' | 'cercano' | 'directo')
                }
              >
                <option value="profesional">Profesional</option>
                <option value="cercano">Cercano</option>
                <option value="directo">Directo</option>
              </Select>
            </Field>
          </div>

          <fieldset className="space-y-2.5 rounded-xl border border-white/[0.06] p-4">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
              Oportunidades a incluir
            </legend>
            {!businessId ? (
              <p className="text-xs text-ink-500">
                Elige primero un negocio para ver sus oportunidades activas.
              </p>
            ) : opportunities.length === 0 ? (
              <p className="text-xs leading-relaxed text-ink-500">
                Este negocio no tiene oportunidades activas. Se generará la propuesta con la
                información disponible; ejecuta antes el análisis para enriquecerla.
              </p>
            ) : (
              opportunities.map((opportunity) => (
                <CheckboxField
                  key={opportunity.id}
                  label={opportunity.title}
                  description={`${opportunity.suggestedService} · evidencia: ${opportunity.evidence}`}
                  checked={selectedOpportunities.includes(opportunity.id)}
                  onChange={() => toggleOpportunity(opportunity.id)}
                />
              ))
            )}
          </fieldset>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending || !businessId}>
              {mutation.isPending ? <Spinner /> : null}
              Generar borrador
            </Button>
          </div>
      </form>
    </DialogContent>
  );
}
