import type {
  AIAnalysisType,
  CampaignStatus,
  CommunicationChannel,
  CommunicationDirection,
  ConfidenceLevel,
  ContactType,
  LeadStatus,
  ProposalStatus,
  SourceType,
  SuppressionType,
  UserRole,
  VerificationStatus,
} from '@smartlead/shared-constants';

export type {
  AIAnalysisType,
  CampaignStatus,
  CommunicationChannel,
  CommunicationDirection,
  ConfidenceLevel,
  ContactType,
  LeadStatus,
  ProposalStatus,
  SourceType,
  SuppressionType,
  UserRole,
  VerificationStatus,
} from '@smartlead/shared-constants';

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type HealthServiceName =
  | 'database'
  | 'redis'
  | 'ollama'
  | 'worker';
export type ServiceHealthStatus =
  | 'up'
  | 'down'
  | 'degraded'
  | 'not_configured';
export type SystemHealthStatus = 'ok' | 'degraded';

export interface ServiceHealth {
  name: HealthServiceName;
  status: ServiceHealthStatus;
  latencyMs: number | null;
  detail: string;
}

/** Respuesta de `GET /api/v1/health`. */
export interface SystemHealthResponse {
  status: SystemHealthStatus;
  service: string;
  version: string;
  timestamp: string;
  services: ServiceHealth[];
}

/** Metricas principales del dashboard (seccion 5.1 del README). */
export interface DashboardMetrics {
  totalBusinesses: number;
  analyzedBusinesses: number;
  pendingProspects: number;
  highPotentialProspects: number;
  contactableProspects: number;
  generatedProposals: number;
  managedCommunications: number;
}

export interface ActivityPoint {
  /** Fecha ISO corta (YYYY-MM-DD). */
  date: string;
  label: string;
  businesses: number;
  analyses: number;
  proposals: number;
}

export interface DashboardOverview {
  metrics: DashboardMetrics;
  activity: ActivityPoint[];
  isPreview: boolean;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  error?: string;
  timestamp: string;
  path: string;
}

export type Score = number & { readonly __brand?: 'LeadScore' };

export function isScoreInRange(value: number): value is Score {
  return Number.isFinite(value) && value >= 0 && value <= 100;
}

// ---------------------------------------------------------------------------
// Autenticacion y usuarios
// ---------------------------------------------------------------------------

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt?: string;
}

export interface AuthSessionResponse {
  user: AuthUser;
  expiresAt: string;
}

export interface AuthSetupStatus {
  needsSetup: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  actor?: { id: string; email: string; name: string | null } | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: JsonValue | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Negocios, categorias y ubicaciones
// ---------------------------------------------------------------------------

export interface CategoryRef {
  id: string;
  name: string;
  slug: string;
}

export interface BusinessCategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  parentId: string | null;
  parent?: CategoryRef | null;
  children?: CategoryRef[];
  businessesCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface BusinessLocationDto {
  id?: string;
  label: string | null;
  addressLine: string | null;
  city: string | null;
  department: string | null;
  country: string;
  latitude: number | null;
  longitude: number | null;
  isPrimary: boolean;
}

export interface BusinessSourceDto {
  id: string;
  businessId?: string;
  sourceType: SourceType;
  provider: string | null;
  sourceUrl: string | null;
  externalId: string | null;
  rawData?: JsonValue | null;
  notes: string | null;
  collectedAt: string;
  createdAt?: string;
}

export interface BusinessContactDto {
  id: string;
  name: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  type: ContactType;
  verificationStatus: VerificationStatus;
  isPrimary: boolean;
  notes: string | null;
  suppressed?: boolean;
}

export interface LeadScoreDto {
  id: string;
  businessId: string;
  score: number;
  classification?: 'low' | 'medium' | 'high';
  factors: ScoringFactor[];
  explanation: string;
  isCurrent: boolean;
  calculatedAt: string;
}

export interface ScoringFactor {
  key: string;
  label: string;
  points: number;
  maxPoints: number;
  reason: string;
  evidence?: string[];
}

export interface ScoreResult {
  score: number;
  classification: 'low' | 'medium' | 'high';
  factors: ScoringFactor[];
  explanation: string;
  disclaimer: string;
  calculatedAt?: string;
}

export interface ScoringWeights {
  opportunities: number;
  informationQuality: number;
  digitalPresence: number;
  contactability: number;
  serviceCompatibility: number;
  needEvidence: number;
  highPotentialThreshold: number;
}

export interface MlReadinessResponse {
  ready: boolean;
  totalBusinesses: number;
  labeledOutcomes: number;
  positiveOutcomes: number;
  minimumSamples: number;
  reasons: string[];
}

export interface DigitalPresenceDto {
  id: string;
  businessId: string;
  inspectedUrl: string;
  reachable: boolean | null;
  httpsEnabled: boolean | null;
  responsive: boolean | null;
  mobileFriendly: boolean | null;
  hasContactInfo: boolean | null;
  hasForms: boolean | null;
  hasCatalog: boolean | null;
  hasOnlineMenu: boolean | null;
  hasReservations: boolean | null;
  hasOnlineOrders: boolean | null;
  performanceScore: number | null;
  accessibilityScore: number | null;
  detectedTechnologies: string[];
  evidence: JsonValue | null;
  inspectedAt: string;
  createdAt?: string;
}

export interface BusinessAnalysisDto {
  id: string;
  businessId: string;
  business?: { id: string; name: string };
  analysisType: string;
  status: string;
  result: JsonValue | null;
  error: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt?: string;
  opportunities?: OpportunityDto[];
}

export interface OpportunityDto {
  id: string;
  businessId: string;
  analysisId: string | null;
  title: string;
  description: string;
  evidence: string;
  suggestedService: string;
  potentialBenefit: string;
  confidence: ConfidenceLevel;
  missingInformation: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface AIAnalysisDto {
  id: string;
  businessId: string | null;
  business?: { id: string; name: string } | null;
  modelConfigurationId: string | null;
  type: AIAnalysisType;
  status: string;
  prompt: string | null;
  response: JsonValue | null;
  error: string | null;
  durationMs: number | null;
  createdAt: string;
  completedAt: string | null;
}

export interface BusinessSummary {
  id: string;
  name: string;
  normalizedName: string | null;
  description: string | null;
  website: string | null;
  domain: string | null;
  leadStatus: LeadStatus;
  internalNotes?: string | null;
  dedupFingerprint: string | null;
  dedupConfidence: number | null;
  duplicateOfId: string | null;
  categoryId: string | null;
  category: CategoryRef | null;
  locations: BusinessLocationDto[];
  currentScore: LeadScoreDto | null;
  opportunitiesCount: number;
  contactsCount: number;
  sourcesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessDetail extends Omit<BusinessSummary, 'currentScore'> {
  internalNotes: string | null;
  sources: BusinessSourceDto[];
  digitalPresence: DigitalPresenceDto[];
  analyses: BusinessAnalysisDto[];
  opportunities: OpportunityDto[];
  leadScores: LeadScoreDto[];
  contacts: BusinessContactDto[];
  proposals: ProposalSummary[];
  communications: CommunicationDto[];
  possibleDuplicates: Array<{
    id: string;
    name: string;
    dedupConfidence: number | null;
    leadStatus: LeadStatus;
  }>;
  currentScore: LeadScoreDto | null;
}

export interface BusinessListQuery {
  q?: string;
  status?: LeadStatus | '';
  categoryId?: string;
  city?: string;
  department?: string;
  country?: string;
  hasWebsite?: boolean;
  hasContact?: boolean;
  hasScore?: boolean;
  scoreMin?: number;
  scoreMax?: number;
  sortBy?: 'name' | 'createdAt' | 'updatedAt' | 'score' | 'leadStatus';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface BusinessListResponse
  extends PaginatedResponse<BusinessSummary> {}

export interface BusinessUpsertInput {
  name: string;
  description?: string | null;
  website?: string | null;
  leadStatus?: LeadStatus;
  internalNotes?: string | null;
  categoryId?: string | null;
  location?: {
    label?: string | null;
    addressLine?: string | null;
    city?: string | null;
    department?: string | null;
    country?: string;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
  source?: {
    sourceType?: SourceType;
    provider?: string | null;
    sourceUrl?: string | null;
    notes?: string | null;
  } | null;
  contact?: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    type?: ContactType;
    notes?: string | null;
  } | null;
}

export interface DuplicateCheckResponse {
  duplicate: {
    id: string;
    name: string;
    domain: string | null;
    leadStatus: LeadStatus;
    score: number | null;
  } | null;
  confidence: number;
  reasons: string[];
}

// ---------------------------------------------------------------------------
// Descubrimiento y ejecuciones
// ---------------------------------------------------------------------------

export interface DiscoveredBusiness {
  externalId?: string;
  sourceType: SourceType;
  provider: string;
  sourceUrl?: string | null;
  name: string;
  description?: string | null;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  addressLine?: string | null;
  city?: string | null;
  department?: string | null;
  country?: string;
  latitude?: number | null;
  longitude?: number | null;
  categoryName?: string | null;
  rawData?: JsonValue | null;
  notes?: string | null;
  usageRestrictions?: string | null;
}

export interface SearchFilterInput {
  country?: string;
  department?: string;
  city?: string;
  municipality?: string;
  categoryId?: string;
  subcategoryId?: string;
  keywords?: string;
  establishmentType?: string;
  hasWebsite?: boolean;
  hasSocial?: boolean;
  hasContactChannels?: boolean;
  digitalPresence?: string[];
  sources?: string[];
  manualEntries?: string;
  limit?: number;
}

export interface ConnectorInfo {
  id: string;
  name: string;
  description: string;
  sourceType: SourceType;
  available: boolean;
  reason?: string | null;
  attribution?: string | null;
}

export interface ScrapingJobDto {
  id: string;
  executionId: string;
  sourceType: SourceType;
  connector: string;
  query: JsonValue | null;
  status: 'PENDING' | 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  progress: number;
  attempts: number;
  maxAttempts: number;
  error: string | null;
  result: JsonValue | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SearchExecutionDto {
  id: string;
  searchId: string;
  search?: { id: string; name: string };
  status: 'PENDING' | 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  progress: number;
  foundCount: number;
  error: string | null;
  stats: JsonValue | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  jobs: ScrapingJobDto[];
}

export interface SearchDto {
  id: string;
  name: string;
  description: string | null;
  isSaved: boolean;
  filters: SearchFilterInput;
  createdAt: string;
  updatedAt: string;
  latestExecution?: SearchExecutionDto | null;
  executionsCount?: number;
}

export interface SearchUpsertInput {
  name: string;
  description?: string | null;
  isSaved?: boolean;
  filters: SearchFilterInput;
}
// ---------------------------------------------------------------------------
// Inteligencia artificial y analisis
// ---------------------------------------------------------------------------

export interface ModelConfigurationDto {
  id: string;
  name: string;
  provider: string;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number | null;
  timeoutMs: number;
  isActive: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ModelConfigurationInput {
  name: string;
  baseUrl?: string;
  model: string;
  temperature?: number;
  maxTokens?: number | null;
  timeoutMs?: number;
  isActive?: boolean;
  isDefault?: boolean;
}

export interface AIStatusResponse {
  available: boolean;
  baseUrl: string;
  configuredModel: string;
  installedModels: string[];
  activeConfig: ModelConfigurationDto | null;
  detail: string;
}

export interface AIOpportunityDraft {
  title: string;
  description: string;
  evidence: string;
  suggestedService: string;
  potentialBenefit: string;
  confidence: ConfidenceLevel;
  missingInformation: string[];
}

export interface AIAnalysisResponse {
  analysisId: string;
  businessAnalysisId: string | null;
  aiAnalysisId: string;
  type: AIAnalysisType;
  summary: string | null;
  classification: string | null;
  informationSufficiency: 'insufficient' | 'partial' | 'sufficient' | null;
  opportunities: OpportunityDto[];
  missingInformation: string[];
  model: string;
  durationMs: number;
}

// ---------------------------------------------------------------------------
// Contactos, comunicaciones y exclusiones
// ---------------------------------------------------------------------------

export interface ContactDto {
  id: string;
  businessId: string;
  business?: { id: string; name: string; leadStatus?: LeadStatus };
  name: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  type: ContactType;
  verificationStatus: VerificationStatus;
  isPrimary: boolean;
  notes: string | null;
  suppressed?: boolean;
  sources?: Array<{
    id: string;
    sourceType: SourceType;
    provider: string | null;
    sourceUrl: string | null;
    usageRestrictions: string | null;
    notes: string | null;
    collectedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ContactListQuery {
  q?: string;
  businessId?: string;
  type?: ContactType | '';
  verificationStatus?: VerificationStatus | '';
  page?: number;
  pageSize?: number;
}

export interface ContactInput {
  businessId?: string;
  name?: string | null;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  type?: ContactType;
  verificationStatus?: VerificationStatus;
  isPrimary?: boolean;
  notes?: string | null;
  source?: {
    sourceType?: SourceType;
    provider?: string | null;
    sourceUrl?: string | null;
    usageRestrictions?: string | null;
    notes?: string | null;
  } | null;
}

export interface CommunicationDto {
  id: string;
  businessId: string;
  business?: { id: string; name: string };
  contactId: string | null;
  contact?: { id: string; name: string | null; email: string | null; phone: string | null } | null;
  proposalId: string | null;
  proposal?: { id: string; title: string } | null;
  channel: CommunicationChannel;
  direction: CommunicationDirection;
  subject: string | null;
  content: string | null;
  outcome: string | null;
  notes: string | null;
  occurredAt: string;
  createdAt: string;
  updatedAt?: string;
  history?: Array<{
    id: string;
    event: string;
    detail: string | null;
    occurredAt: string;
  }>;
}

export interface CommunicationInput {
  businessId: string;
  contactId?: string | null;
  proposalId?: string | null;
  channel: CommunicationChannel;
  direction?: CommunicationDirection;
  subject?: string | null;
  content?: string | null;
  outcome?: string | null;
  notes?: string | null;
  occurredAt?: string;
}

export interface SuppressionDto {
  id: string;
  type: SuppressionType;
  value: string;
  normalizedValue: string;
  reason: string | null;
  source: string | null;
  isActive: boolean;
  createdAt: string;
  releasedAt: string | null;
}

export interface SuppressionInput {
  type: SuppressionType;
  value: string;
  reason?: string | null;
  source?: string | null;
}

export interface SuppressionCheckResponse {
  suppressed: boolean;
  match: SuppressionDto | null;
}

// ---------------------------------------------------------------------------
// Propuestas y campanas
// ---------------------------------------------------------------------------

export interface ProposalSummary {
  id: string;
  businessId: string;
  business?: { id: string; name: string };
  contactId: string | null;
  contact?: { id: string; name: string | null; email: string | null; phone: string | null } | null;
  ownerId: string | null;
  aiAnalysisId: string | null;
  title: string;
  content: string;
  status: ProposalStatus;
  editedByUser: boolean;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProposalListQuery {
  q?: string;
  businessId?: string;
  status?: ProposalStatus | '';
  page?: number;
  pageSize?: number;
}

export interface ProposalInput {
  businessId?: string;
  contactId?: string | null;
  title?: string;
  content?: string;
  status?: ProposalStatus;
}

export interface ProposalGenerateInput {
  businessId: string;
  contactId?: string | null;
  opportunityIds?: string[];
  tone?: 'profesional' | 'cercano' | 'directo';
}

export interface CampaignDto {
  id: string;
  name: string;
  description: string | null;
  status: CampaignStatus;
  filter: JsonValue | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
  businessesCount: number;
  statistics: {
    total: number;
    byLeadStatus: Record<string, number>;
    contacted: number;
    responded: number;
    proposals: number;
    customers: number;
  };
}

export interface CampaignDetail extends CampaignDto {
  businesses: Array<{
    businessId: string;
    addedAt: string;
    business: BusinessSummary;
  }>;
}

export interface CampaignInput {
  name: string;
  description?: string | null;
  status?: CampaignStatus;
  filter?: JsonValue | null;
}
// ---------------------------------------------------------------------------
// Configuracion y auditoria
// ---------------------------------------------------------------------------

export interface ProviderInfo extends ConnectorInfo {
  enabled: boolean;
  configurable: boolean;
}

export interface AppSettingsResponse {
  scoring: ScoringWeights;
  providers: Record<string, boolean>;
  connectors: ProviderInfo[];
  app: {
    version: string;
    nodeEnv: string;
    webUrl: string;
    workerUrl: string;
    ollamaBaseUrl: string;
  };
}

export interface ScoringWeightsInput {
  opportunities?: number;
  informationQuality?: number;
  digitalPresence?: number;
  contactability?: number;
  serviceCompatibility?: number;
  needEvidence?: number;
  highPotentialThreshold?: number;
}
