'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Save, Trash2 } from 'lucide-react';
import {
  PROPOSAL_STATUSES,
  PROPOSAL_STATUS_LABELS,
  type ProposalStatus,
} from '@smartlead/shared-constants';
import type { ProposalSummary } from '@smartlead/shared-types';
import { Alert, ErrorState, LoadingState, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CopyButton } from '@/components/ui/copy-button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { useAuth } from '@/features/auth/auth-gate';
import { getErrorMessage } from '@/services/api';
import {
  deleteProposal,
  fetchProposal,
  updateProposal,
} from '@/services/proposals.service';

interface ProposalDialogProps {
  proposalId: string | null;
  onClose: () => void;
}

export function ProposalDialog({ proposalId, onClose }: ProposalDialogProps) {
  const query = useQuery({
    queryKey: ['proposal', proposalId],
    queryFn: ({ signal }) => fetchProposal(proposalId as string, signal),
    enabled: Boolean(proposalId),
  });

  const proposal = query.data;

  return (
    <Dialog open={Boolean(proposalId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={proposal ? proposal.title : 'Propuesta'}
        description={
          proposal
            ? `Negocio: ${proposal.business?.name ?? proposal.businessId}${
                proposal.contact
                  ? ` · Contacto: ${proposal.contact.name ?? proposal.contact.email ?? 'sin nombre'}`
                  : ''
              }`
            : 'Detalle de la propuesta'
        }
        size="lg"
      >
        {query.isPending ? (
          <LoadingState label="Cargando propuesta…" />
        ) : query.isError ? (
          <ErrorState
            message={getErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : proposal ? (
          <ProposalEditor key={proposal.id} proposal={proposal} onClose={onClose} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ProposalEditor({
  proposal,
  onClose,
}: {
  proposal: ProposalSummary;
  onClose: () => void;
}) {
  const { canWrite } = useAuth();
  const queryClient = useQueryClient();
  const [title, setTitle] = React.useState(proposal.title);
  const [content, setContent] = React.useState(proposal.content);
  const [status, setStatus] = React.useState<ProposalStatus>(proposal.status);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (title.trim().length < 2) {
        throw new Error('El título debe tener al menos 2 caracteres.');
      }
      if (content.trim().length < 10) {
        throw new Error('El contenido debe tener al menos 10 caracteres.');
      }
      return updateProposal(proposal.id, {
        title: title.trim(),
        content: content.trim(),
        status,
      });
    },
    onSuccess: async (saved) => {
      setLocalError(null);
      setNotice(
        saved.editedByUser
          ? 'Cambios guardados. La propuesta queda marcada como editada por el usuario.'
          : 'Cambios guardados.',
      );
      await queryClient.invalidateQueries({ queryKey: ['proposal', proposal.id] });
      await queryClient.invalidateQueries({ queryKey: ['proposals'] });
      await queryClient.invalidateQueries({ queryKey: ['business', saved.businessId] });
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteProposal(proposal.id),
    onSuccess: async () => {
      setConfirmDelete(false);
      await queryClient.invalidateQueries({ queryKey: ['proposals'] });
      await queryClient.invalidateQueries({ queryKey: ['business', proposal.businessId] });
      onClose();
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  const mailtoHref = proposal.contact?.email
    ? `mailto:${encodeURIComponent(proposal.contact.email)}?subject=${encodeURIComponent(
        title,
      )}&body=${encodeURIComponent(content)}`
    : null;

  return (
    <>
      <div className="space-y-4">
        {localError ? <Alert variant="error">{localError}</Alert> : null}
        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {proposal.editedByUser && proposal.aiAnalysisId ? (
          <p className="rounded-lg border border-sky-400/15 bg-sky-400/[0.04] px-3 py-2 text-xs text-sky-200">
            Borrador generado con IA y editado por el usuario. Verifica cifras y
            afirmaciones antes de enviarla.
          </p>
        ) : proposal.aiAnalysisId ? (
          <p className="rounded-lg border border-sky-400/15 bg-sky-400/[0.04] px-3 py-2 text-xs text-sky-200">
            Borrador generado con IA local (Ollama). Verifica cifras y afirmaciones
            antes de enviarla.
          </p>
        ) : (
          <p className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-ink-400">
            Generada con plantilla determinista basada en la evidencia del análisis.
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
          <Field label="Título" required>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              disabled={!canWrite}
              maxLength={200}
            />
          </Field>
          <Field label="Estado">
            <Select
              value={status}
              onChange={(event) => setStatus(event.target.value as ProposalStatus)}
              disabled={!canWrite}
            >
              {PROPOSAL_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {PROPOSAL_STATUS_LABELS[value]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Contenido" required hint="Máximo 30.000 caracteres.">
          <Textarea
            rows={14}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            disabled={!canWrite}
            maxLength={30000}
            className="font-mono text-[13px] leading-relaxed"
          />
        </Field>

        {status === 'SENT' && !proposal.sentAt ? (
          <p className="text-xs text-ink-500">
            Al guardar con estado «Enviada» se registrará la fecha de envío. El envío real
            lo realizas desde tu cliente de correo.
          </p>
        ) : null}
        {proposal.sentAt ? (
          <p className="text-xs text-ink-500">
            Marcada como enviada el {new Date(proposal.sentAt).toLocaleString('es-CO')}.
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
          <div className="flex flex-wrap gap-2">
            <CopyButton text={`${title}\n\n${content}`} label="Copiar propuesta" />
            {mailtoHref ? (
              <Button asChild variant="secondary" size="sm">
                <a href={mailtoHref}>
                  <Mail aria-hidden="true" />
                  Abrir en correo
                </a>
              </Button>
            ) : (
              <span className="self-center text-[11px] text-ink-500">
                Asocia un contacto con correo para abrir en tu cliente.
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {canWrite ? (
              <>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 aria-hidden="true" />
                  Eliminar
                </Button>
                <Button
                  size="sm"
                  onClick={() => saveMutation.mutate()}
                  disabled={saveMutation.isPending}
                >
                  {saveMutation.isPending ? (
                    <Spinner />
                  ) : (
                    <Save aria-hidden="true" />
                  )}
                  Guardar cambios
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Eliminar propuesta"
        description={`Se eliminará permanentemente la propuesta "${proposal.title}".`}
        confirmLabel="Eliminar propuesta"
        isPending={deleteMutation.isPending}
        error={deleteMutation.isError ? getErrorMessage(deleteMutation.error) : null}
        onConfirm={() => deleteMutation.mutate()}
      />
    </>
  );
}
