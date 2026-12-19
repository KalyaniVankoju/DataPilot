
const API_BASE_URL = 'http://127.0.0.1:8000'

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

async function request<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, options)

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

  getDataset: (id: string) =>
    request<DatasetDetails>(`/datasets/${id}`),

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
    request<Record<string, unknown>>(
      `/datasets/${id}/ask`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      }
    ),

  investigate: (id: string, question: string) =>
    request<Record<string, unknown>>(
      `/datasets/${id}/investigate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      }
    ),
}
