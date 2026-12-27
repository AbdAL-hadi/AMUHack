const configuredBase = (import.meta.env.VITE_API_URL ?? '/api').trim().replace(/\/+$/, '')
export const liveDiscovery = configuredBase !== ''
const apiBase = configuredBase.endsWith('/api') ? configuredBase : configuredBase + '/api'

export class ApiError extends Error {
  constructor(public status: number) {
    super(status === 404 ? 'This record is unavailable.' :
      status === 503 ? 'The database is unavailable. Please try again.' :
      status === 0 ? 'Could not reach the QudsPath API. Check the connection and retry.' :
      'The QudsPath API could not complete the request.')
  }
}

export async function getJson<T>(path: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(apiBase + path, {
      headers:{ Accept:'application/json' },
      credentials:'include',
      signal:AbortSignal.timeout(12000),
    })
  } catch { throw new ApiError(0) }
  if (!response.ok) throw new ApiError(response.status)
  try { return await response.json() as T }
  catch { throw new ApiError(0) }
}

interface Page<T> {
  data: T[]
  total?: number
  meta?: { total?: number; pages?: number }
}

export async function readList<T>(path: string, paginated = false): Promise<T[]> {
  const limit = 50
  const records: T[] = []
  for (let page = 1; ; page++) {
    const url = paginated ? path + '?' + new URLSearchParams({ page:String(page),limit:String(limit) }) : path
    const result = await getJson<Page<T>>(url)
    if (!Array.isArray(result?.data)) throw new ApiError(502)
    records.push(...result.data)
    const pages = result.meta?.pages ?? Math.ceil((result.meta?.total ?? result.total ?? result.data.length) / limit)
    // Some directory pages omit inactive records, so use the backend's page count.
    if (!paginated || !Number.isSafeInteger(pages) || page >= pages) return records
  }
}
