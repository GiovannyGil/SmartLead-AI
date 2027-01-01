import {
  LEAD_STATUS_LABELS,
  type LeadStatus,
  type VerificationStatus,
  type ConfidenceLevel,
  type ProposalStatus,
  type CampaignStatus,
} from '@smartlead/shared-constants';
import { Badge, type BadgeVariant } from './badge';

const LEAD_VARIANTS: Record<LeadStatus, BadgeVariant> = {
  new: 'neutral',
  pending_analysis: 'warning',
  analyzed: 'info',
  high_potential: 'signal',
  pending_contact: 'info',
  contacted: 'info',
  responded: 'info',
  meeting: 'warning',
  proposal_sent: 'warning',
  customer: 'signal',
  not_interested: 'danger',
  discarded: 'neutral',
};

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  return <Badge variant={LEAD_VARIANTS[status] ?? 'neutral'}>{LEAD_STATUS_LABELS[status] ?? status}</Badge>;
}

export function ScoreBadge({
  score,
  className,
}: {
  score: number | null | undefined;
  className?: string;
}) {
  if (score === null || score === undefined) {
    return <Badge variant="neutral" className={className}>Sin score</Badge>;
  }
  const variant: BadgeVariant = score >= 70 ? 'signal' : score >= 40 ? 'warning' : 'neutral';
  return (
    <Badge variant={variant} className={className}>
      <span className="font-semibold tabular-nums">{score}</span>
      <span className="opacity-70">/100</span>
    </Badge>
  );
}

export function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  const labels: Record<ConfidenceLevel, string> = {
    HIGH: 'Confianza alta',
    MEDIUM: 'Confianza media',
    LOW: 'Confianza baja',
  };
  const variants: Record<ConfidenceLevel, BadgeVariant> = {
    HIGH: 'signal',
    MEDIUM: 'warning',
    LOW: 'neutral',
  };
  return <Badge variant={variants[level]}>{labels[level]}</Badge>;
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const labels: Record<VerificationStatus, string> = {
    VERIFIED: 'Verificado',
    UNVERIFIED: 'Sin verificar',
    INVALID: 'Inválido',
  };
  const variants: Record<VerificationStatus, BadgeVariant> = {
    VERIFIED: 'signal',
    UNVERIFIED: 'neutral',
    INVALID: 'danger',
  };
  return <Badge variant={variants[status]}>{labels[status]}</Badge>;
}

export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  const labels: Record<ProposalStatus, string> = {
    DRAFT: 'Borrador',
    IN_REVIEW: 'En revisión',
    APPROVED: 'Aprobada',
    SENT: 'Enviada',
    ACCEPTED: 'Aceptada',
    REJECTED: 'Rechazada',
    ARCHIVED: 'Archivada',
  };
  const variants: Record<ProposalStatus, BadgeVariant> = {
    DRAFT: 'neutral',
    IN_REVIEW: 'warning',
    APPROVED: 'info',
    SENT: 'info',
    ACCEPTED: 'signal',
    REJECTED: 'danger',
    ARCHIVED: 'neutral',
  };
  return <Badge variant={variants[status]}>{labels[status]}</Badge>;
}

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  const labels: Record<CampaignStatus, string> = {
    DRAFT: 'Borrador',
    ACTIVE: 'Activa',
    PAUSED: 'Pausada',
    COMPLETED: 'Completada',
    ARCHIVED: 'Archivada',
  };
  const variants: Record<CampaignStatus, BadgeVariant> = {
    DRAFT: 'neutral',
    ACTIVE: 'signal',
    PAUSED: 'warning',
    COMPLETED: 'info',
    ARCHIVED: 'neutral',
  };
  return <Badge variant={variants[status]}>{labels[status]}</Badge>;
}

export function BooleanFlag({ value }: { value: boolean | null | undefined }) {
  if (value === null || value === undefined) {
    return <Badge variant="neutral">No verificable</Badge>;
  }
  return value ? (
    <Badge variant="signal">Detectado</Badge>
  ) : (
    <Badge variant="neutral">No detectado</Badge>
  );
}
