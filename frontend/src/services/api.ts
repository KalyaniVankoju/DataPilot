
const API_BASE_URL = 'http://127.0.0.1:8000'

export interface Dataset {
  dataset_id: string
  filename: string
  row_count: number
  column_count: number
  created_at: string
}

export interface DatasetDetails {
  dataset_id: string
  filename: string
  table_name: string
  row_count: number
  column_count: number
  profile: Record<string, unknown>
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
  profile: Record<string, unknown>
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
    request<{
      dataset_id: string
      columns: string[]
      limit: number
      offset: number
      rows: Record<string, unknown>[]
    }>(
      `/datasets/${id}/preview?limit=${limit}&offset=${offset}`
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
