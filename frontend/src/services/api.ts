const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD
    ? 'https://datapilot-8thf.onrender.com'
    : 'http://127.0.0.1:8000')
).replace(/\/+$/, '')
export interface AuthUser {
  user_id: string
  username: string
  email: string
}
export interface AnalystVisualization {
  type: 'bar' | 'line' | 'scatter' | 'histogram'
  title: string
  x_column: string
  y_column: string | null
  group_by: string | null
  reason: string
}
export interface AuthResponse {
  access_token: string
  token_type: string
  user: AuthUser
}

export interface RegistrationStartResponse {
  message: string
  email: string
}

export interface Dataset {
  dataset_id: string
  filename: string
  row_count: number
  column_count: number
  created_at: string
}

export interface ProfileColumn {
  name: string
  original_dtype: string
  semantic_type:
    | 'numeric'
    | 'categorical'
    | 'datetime'
    | 'identifier'
    | 'text'
    | 'unknown'
  role:
    | 'measure'
    | 'dimension'
    | 'temporal_dimension'
    | 'identifier'
    | 'descriptive'
    | 'unknown'
  unique_values: number
  missing_values: number
  missing_percentage: number
  confidence: number
  quality_issues: string[]
}

export interface ProfileSummary {
  numeric_columns: number
  categorical_columns: number
  datetime_columns: number
  identifier_columns: number
  text_columns: number
}

export interface CandidateKey {
  column: string
  unique_values: number
  row_count: number
  evidence: string
}

export interface ForeignKeyRelationship {
  source_column: string
  target_column: string
  relationship_type: 'potential_foreign_key'
  matched_values: number
  source_unique_values: number
  coverage: number
  confidence: number
  evidence: string
}

export interface NumericCorrelation {
  column_1: string
  column_2: string
  relationship_type: 'numeric_correlation'
  correlation: number
  sample_size: number
  confidence: number
  evidence: string
}

export interface CategoricalAssociation {
  column_1: string
  column_2: string
  relationship_type: 'categorical_association'
  cramers_v: number
  sample_size: number
  confidence: number
  evidence: string
}

export interface SchemaRelationships {
  candidate_keys: CandidateKey[]
  potential_foreign_keys: ForeignKeyRelationship[]
  numeric_correlations: NumericCorrelation[]
  categorical_associations: CategoricalAssociation[]
}

export interface SchemaIntelligence {
  columns: Record<string, ProfileColumn>
  summary: ProfileSummary
  relationships: SchemaRelationships
}

export interface DatasetProfile {
  rows: number
  columns: number
  column_names: string[]
  data_types: Record<string, string>
  missing_values: Record<string, number>
  duplicate_rows: number
  statistics: Record<string, Record<string, number | null>>
  schema_intelligence: SchemaIntelligence
}

export interface DatasetDetails {
  dataset_id: string
  filename: string
  table_name: string
  row_count: number
  column_count: number
  profile: DatasetProfile
  created_at?: string
}

export interface UploadResponse {
  dataset_info: {
    dataset_id: string
    table_name: string
    row_count: number
    column_count: number
  }
  filename: string
  profile: DatasetProfile
}

export interface DatasetPreview {
  dataset_id: string
  columns: string[]
  limit: number
  offset: number
  rows: Record<string, unknown>[]
}

export interface QueryResults {
  columns: string[]
  rows: Record<string, unknown>[]
  row_count: number
}

export interface AIAnalystUnanswerableResponse {
  dataset_id: string
  question: string
  answerable: false
  reason: string
  generated_sql: null
  sql_explanation: null
  results: null
  visualization: null
}

export interface AIAnalystAnswerableResponse {
  dataset_id: string
  question: string
  answerable: true
  reason: null
  generated_sql: string
  sql_explanation: string
  answer: string | null
  key_insights: string[]
  visualization: AnalystVisualization | null
  interpretation_status: 'completed' | 'failed'
  interpretation_error: string | null
  results: QueryResults
}

export type AIAnalystResponse =
  | AIAnalystAnswerableResponse
  | AIAnalystUnanswerableResponse
export interface AIAnalystAnswerableResponse {
  dataset_id: string
  question: string
  answerable: true
  reason: null
  generated_sql: string
  sql_explanation: string
  answer: string | null
  key_insights: string[]
  visualization: AnalystVisualization | null
  interpretation_status: 'completed' | 'failed'
  interpretation_error: string | null
  results: QueryResults
}
export interface InvestigationFinding {
  step_id: number
  objective: string
  sql: string | null
  explanation: string | null
  results: QueryResults | null

  // AI-generated interpretation
  title: string | null
  interpretation: string | null
  significance: string | null
  limitations: string[]
}
export interface SuggestedQuestion {
  label: string
  question: string
}

export interface DatasetSuggestionsResponse {
  dataset_id: string
  analyst_questions: SuggestedQuestion[]
  investigation_objectives: string[]
}
export interface IncompleteInvestigationStep {
  step_id: number
  objective: string
  status: 'failed' | 'not_attempted'
  reason: string | null
}

export interface InvestigationReport {
  investigation_title: string

  status:
    | 'completed'
    | 'partially_completed'
    | 'failed'
    | 'unanswerable'

  summary: string

  // AI-generated report summary
  executive_summary: string | null
  interpretation_status:
    | 'completed'
    | 'failed'
    | 'not_attempted'

  steps_completed: number
  steps_failed: number
  steps_not_attempted: number

  findings: InvestigationFinding[]
  incomplete_steps: IncompleteInvestigationStep[]

  limitations: string[]
  reason: string | null
  generated_at: string | null
}

export interface InvestigationResponse {
  dataset_id: string
  question: string
  investigation: InvestigationReport
}

export interface MissingValueIssue {
  column: string
  missing_count: number
  missing_percentage: number
}

export interface ConstantColumnIssue {
  column: string
  unique_values: number
}

export interface OutlierIssue {
  column: string
  outlier_count: number
  lower_bound: number
  upper_bound: number
}

export interface DataQualityOverview {
  total_rows: number
  total_columns: number
  total_missing_values: number
  duplicate_rows: number
  columns_with_missing_values: number
  constant_columns: number
  columns_with_outliers: number
}

export interface DataQualityReport {
  overview: DataQualityOverview
  missing_values: MissingValueIssue[]
  duplicate_rows: number
  constant_columns: ConstantColumnIssue[]
  outliers: OutlierIssue[]
}

export interface DatasetQualityResponse {
  dataset_id: string
  quality_report: DataQualityReport
}

export interface QualityRecommendation {
  issue_type: string
  column: string | null
  severity: 'Low' | 'Medium' | 'High'
  finding: string
  explanation: string
  potential_impact: string
  recommendation: string
  action_required: boolean
}

export interface QualityRecommendationReport {
  summary: string
  recommendations: QualityRecommendation[]
}

export interface QualityRecommendationResponse {
  dataset_id: string
  ai_quality_recommendations: QualityRecommendationReport
}

export interface EDAOverview {
  total_rows: number
  total_columns: number
  numeric_columns: number
  categorical_columns: number
  datetime_columns: number
  identifier_columns: number
  text_columns: number
}

export interface NumericStatistics {
  mean: number | null
  median: number | null
  standard_deviation: number | null
  variance: number | null
  minimum: number | null
  maximum: number | null
  q1: number | null
  q3: number | null
}

export interface NumericDistribution {
  skewness: number | null
  unique_values: number
  unique_percentage: number
  is_constant: boolean
}

export interface OutlierAnalysis {
  method: string
  lower_bound: number | null
  upper_bound: number | null
  potential_outliers: number
  outlier_percentage: number
}

export interface NumericColumnEDA {
  column: string
  observations: number
  missing_values: number
  statistics: NumericStatistics
  distribution: NumericDistribution
  outlier_analysis: OutlierAnalysis
  status: string
}

export interface CategoricalValue {
  value: string
  count: number
  percentage: number
}

export interface CategoricalColumnEDA {
  column: string
  observations: number
  missing_values: number
  unique_values: number
  status: string
  value_distribution: CategoricalValue[]
  dominant_value: string | null
  dominant_value_percentage: number | null
}

export type EDAColumnAnalysis =
  | NumericColumnEDA
  | CategoricalColumnEDA

export interface DatasetEDA {
  dataset_overview: EDAOverview
  column_analysis: Record<string, EDAColumnAnalysis>
  relationships: SchemaRelationships
}

export interface DatasetInsight {
  category: string
  title: string
  columns: string[]
  finding: string
  evidence: string
  significance: string
}

export interface InsightRecommendation {
  priority: 'Low' | 'Medium' | 'High'
  recommendation: string
  rationale: string
}

export interface AIInsightsReport {
  executive_summary: string
  key_findings: DatasetInsight[]
  relationship_insights: DatasetInsight[]
  distribution_insights: DatasetInsight[]
  anomaly_observations: DatasetInsight[]
  recommendations: InsightRecommendation[]
  limitations: string[]
  statistical_validation: {
  valid: boolean
  checks: {
    check: string
    passed: boolean
  }[]
  issues: string[]
}
}

export interface AIInsightsResponse {
  dataset_id: string
  ai_insights: AIInsightsReport
}


async function request<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const token = localStorage.getItem('datapilot_token')

  const headers = new Headers(options?.headers)

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    let message = 'Something went wrong'

    try {
      const error = await response.json()
      message = error.detail || message
    } catch {
      message = response.statusText || message
    }

    throw new Error(message)
  }

  return response.json()
}

export const api = {
  health: () =>
    request<{ status: string }>('/health'),

  getDatasets: (limit = 100, offset = 0) =>
    request<{ limit: number; offset: number; datasets: Dataset[] }>(
      `/datasets?limit=${limit}&offset=${offset}`
    ),
      getDatasetSuggestions: (id: string) =>
    request<DatasetSuggestionsResponse>(
      `/datasets/${id}/suggestions`,
      { method: 'POST' }
    ),
generateAIInsights: (id: string) =>
  request<AIInsightsReport>(
    `/datasets/${id}/insights`,
    { method: 'POST' }
  ),
  register: (username: string, email: string, password: string) =>
  request<RegistrationStartResponse>('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password }),
  }),

verifyEmail: (email: string, otp: string) =>
  request<AuthResponse>('/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp }),
  }),

resendVerification: (email: string) =>
  request<RegistrationStartResponse>('/auth/resend-verification', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  }),

  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }),
googleLogin: (credential: string) =>
  request<AuthResponse>('/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  }),

googleLink: (credential: string) =>
  request<{ message: string }>('/auth/google/link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  }),
  getGoogleStatus: () =>
  request<{ connected: boolean }>('/auth/google/status'),
  getCurrentUser: () =>
    request<AuthUser>('/auth/me'),
  getDataset: (id: string) =>
    request<DatasetDetails>(`/datasets/${id}`),
getEDA: (id: string) =>
  request<DatasetEDA>(`/datasets/${id}/eda`),
  uploadDataset: (file: File, hasHeader = true) => {
    const formData = new FormData()
    formData.append('file', file)

    return request<UploadResponse>(
      `/upload?has_header=${hasHeader}`,
      {
        method: 'POST',
        body: formData,
      }
    )
  },

  getPreview: (id: string, limit = 10, offset = 0) =>
    request<DatasetPreview>(
      `/datasets/${id}/preview?limit=${limit}&offset=${offset}`
    ),

  getQuality: (id: string) =>
    request<DatasetQualityResponse>(
      `/datasets/${id}/quality`
    ),
    generateQualityRecommendations: (id: string) =>
    request<QualityRecommendationResponse>(
      `/datasets/${id}/quality/recommendations`,
      { method: 'POST' }
    ),

  deleteDataset: (id: string) =>
    request<{ message: string; dataset_id: string }>(
      `/datasets/${id}`,
      { method: 'DELETE' }
    ),
    askQuestion: (id: string, question: string) =>
    request<AIAnalystResponse>(
      `/datasets/${id}/ask`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      }
    ),

  investigate: (id: string, question: string) =>
    request<InvestigationResponse>(
      `/datasets/${id}/investigate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      }
    ),
  }
