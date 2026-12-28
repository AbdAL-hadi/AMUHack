const configuredBase = (import.meta.env.VITE_API_URL ?? '/api').trim().replace(/\/+$/, '')
export const liveDiscovery = configuredBase !== ''
export const apiBase = configuredBase.endsWith('/api') ? configuredBase : configuredBase + '/api'

export class ApiError extends Error {
  constructor(public status: number) {
    super(status === 404 ? 'This record is unavailable.' :
      status === 503 ? 'The database is unavailable. Please try again.' :
      status === 0 ? 'Could not reach the PalestinePath API. Check the connection and retry.' :
      'The PalestinePath API could not complete the request.')
  }
}

export async function requestJson<T>(path: string, method: 'GET' | 'POST' | 'PATCH' = 'GET', body?: object, timeout = 12000): Promise<T> {
  let response: Response
  try {
    response = await fetch(apiBase + path, {
      method,
      headers:{ Accept:'application/json', ...(body && { 'Content-Type':'application/json' }) },
      body:body && JSON.stringify(body),
      cache:'no-store',
      credentials:'include',
      signal:AbortSignal.timeout(timeout),
    })
  } catch { throw new ApiError(0) }
  if (!response.ok) throw new ApiError(response.status)
  if (response.status === 204) return undefined as T
  try { return await response.json() as T }
  catch { throw new ApiError(0) }
}

export function getJson<T>(path:string) {
  return requestJson<T>(path)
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

