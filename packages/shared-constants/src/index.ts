export const APP_NAME = 'SmartLead AI';
export const APP_DESCRIPTION =
  'Inteligencia comercial para descubrir, analizar y priorizar oportunidades de negocio.';
export const APP_VERSION = '0.2.0';

export const API_PREFIX = 'api/v1';

export const DEFAULT_PORTS = {
  web: 3000,
  api: 3001,
  worker: 8000,
  postgres: 5432,
  redis: 6379,
  ollama: 11434,
} as const;

/** Estados comerciales de un prospecto (seccion 5.8 del README). */
export const LEAD_STATUSES = [
  'new',
  'pending_analysis',
  'analyzed',
  'high_potential',
  'pending_contact',
  'contacted',
  'responded',
  'meeting',
  'proposal_sent',
  'customer',
  'not_interested',
  'discarded',
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** Equivalencia entre estados de la UI (minusculas) y el enum Prisma. */
export const LEAD_STATUS_TO_PRISMA: Record<LeadStatus, string> = {
  new: 'NEW',
  pending_analysis: 'PENDING_ANALYSIS',
  analyzed: 'ANALYZED',
  high_potential: 'HIGH_POTENTIAL',
  pending_contact: 'PENDING_CONTACT',
  contacted: 'CONTACTED',
  responded: 'RESPONDED',
  meeting: 'MEETING',
  proposal_sent: 'PROPOSAL_SENT',
  customer: 'CUSTOMER',
  not_interested: 'NOT_INTERESTED',
  discarded: 'DISCARDED',
};

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: 'Nuevo',
  pending_analysis: 'Pendiente de análisis',
  analyzed: 'Analizado',
  high_potential: 'Alto potencial',
  pending_contact: 'Pendiente de contacto',
  contacted: 'Contactado',
  responded: 'Respondió',
  meeting: 'Reunión',
  proposal_sent: 'Propuesta enviada',
  customer: 'Cliente',
  not_interested: 'No interesado',
  discarded: 'Descartado',
};

export const SOURCE_TYPES = [
  'WEBSITE',
  'DIRECTORIES',
  'SEARCH_ENGINE',
  'OFFICIAL_API',
  'SOCIAL_MEDIA',
  'MANUAL',
  'OTHER',
] as const;

export type SourceType = (typeof SOURCE_TYPES)[number];

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  WEBSITE: 'Sitio web',
  DIRECTORIES: 'Directorio comercial',
  SEARCH_ENGINE: 'Buscador',
  OFFICIAL_API: 'API oficial',
  SOCIAL_MEDIA: 'Red social (API oficial)',
  MANUAL: 'Carga manual',
  OTHER: 'Otra fuente',
};

export const PROPOSAL_STATUSES = [
  'DRAFT',
  'IN_REVIEW',
  'APPROVED',
  'SENT',
  'ACCEPTED',
  'REJECTED',
  'ARCHIVED',
] as const;

export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  DRAFT: 'Borrador',
  IN_REVIEW: 'En revisión',
  APPROVED: 'Aprobada',
  SENT: 'Enviada',
  ACCEPTED: 'Aceptada',
  REJECTED: 'Rechazada',
  ARCHIVED: 'Archivada',
};

export const CONTACT_TYPES = [
  'EMAIL',
  'PHONE',
  'WHATSAPP',
  'WEBSITE_FORM',
  'SOCIAL',
  'OTHER',
] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];

export const CONTACT_TYPE_LABELS: Record<ContactType, string> = {
  EMAIL: 'Correo electrónico',
  PHONE: 'Teléfono',
  WHATSAPP: 'WhatsApp',
  WEBSITE_FORM: 'Formulario web',
  SOCIAL: 'Red social',
  OTHER: 'Otro',
};

export const VERIFICATION_STATUSES = [
  'UNVERIFIED',
  'VERIFIED',
  'INVALID',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const VERIFICATION_STATUS_LABELS: Record<VerificationStatus, string> = {
  UNVERIFIED: 'Sin verificar',
  VERIFIED: 'Verificado',
  INVALID: 'Inválido',
};

export const COMMUNICATION_CHANNELS = [
  'EMAIL',
  'PHONE',
  'WHATSAPP',
  'LINKEDIN',
  'MEETING',
  'OTHER',
] as const;
export type CommunicationChannel = (typeof COMMUNICATION_CHANNELS)[number];

export const COMMUNICATION_CHANNEL_LABELS: Record<
  CommunicationChannel,
  string
> = {
  EMAIL: 'Correo electrónico',
  PHONE: 'Llamada',
  WHATSAPP: 'WhatsApp',
  LINKEDIN: 'LinkedIn',
  MEETING: 'Reunión',
  OTHER: 'Otro',
};

export const COMMUNICATION_DIRECTIONS = ['OUTBOUND', 'INBOUND'] as const;
export type CommunicationDirection = (typeof COMMUNICATION_DIRECTIONS)[number];

export const SUPPRESSION_TYPES = [
  'EMAIL',
  'DOMAIN',
  'PHONE',
  'CONTACT',
  'BUSINESS',
] as const;
export type SuppressionType = (typeof SUPPRESSION_TYPES)[number];

export const CAMPAIGN_STATUSES = [
  'DRAFT',
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'ARCHIVED',
] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  DRAFT: 'Borrador',
  ACTIVE: 'Activa',
  PAUSED: 'Pausada',
  COMPLETED: 'Completada',
  ARCHIVED: 'Archivada',
};

export const USER_ROLES = ['ADMIN', 'ANALYST', 'VIEWER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrador',
  ANALYST: 'Analista',
  VIEWER: 'Solo lectura',
};

export const AI_ANALYSIS_TYPES = [
  'CLASSIFICATION',
  'BUSINESS_DIAGNOSIS',
  'OPPORTUNITY_DETECTION',
  'PROPOSAL_DRAFT',
  'OTHER',
] as const;
export type AIAnalysisType = (typeof AI_ANALYSIS_TYPES)[number];

export const ANALYSIS_TYPES = [
  'DIGITAL_PRESENCE',
  'GENERAL',
  'COMMERCIAL_DIAGNOSIS',
  'OPPORTUNITY',
] as const;

export const CONFIDENCE_LEVELS = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number];

/** Servicios tecnologicos ofrecidos (seccion 1 del README). */
export const SERVICE_CATALOG = [
  'Desarrollo de software a medida',
  'Desarrollo de páginas y aplicaciones web',
  'Aplicaciones móviles',
  'Aplicaciones de escritorio',
  'Automatización de procesos empresariales',
  'Sistemas de gestión y administración',
  'Análisis de datos y Business Intelligence',
  'Integraciones entre plataformas y servicios',
  'Soluciones tecnológicas para pymes',
] as const;

/** Rango del scoring comercial explicable. */
export const SCORE_RANGE = { min: 0, max: 100 } as const;
export const DEFAULT_HIGH_POTENTIAL_THRESHOLD = 70;

export const PAGINATION_DEFAULTS = {
  page: 1,
  pageSize: 20,
  maxPageSize: 100,
} as const;

/** Servicios comprobados por el endpoint de salud del API. */
export const HEALTH_SERVICE_NAMES = [
  'database',
  'redis',
  'ollama',
  'worker',
] as const;

export const MAX_UPLOAD_BYTES = 1_000_000;
