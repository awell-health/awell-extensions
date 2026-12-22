import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'

/** What was sent, copied before the client's error redaction can touch it. */
export interface SentRequest {
  headers: Record<string, unknown>
  data: string
}

/**
 * Test helper: replaces the network for every BlandApiClient created until
 * `restore` is called, so a test can run an action through the real client.
 * Each request is recorded; `failWith` makes Bland reject it with that status.
 */
export const stubBlandHttp = ({
  data = {},
  failWith,
}: { data?: unknown; failWith?: number } = {}): {
  requests: SentRequest[]
  restore: () => void
} => {
  const original = axios.defaults.adapter
  const requests: SentRequest[] = []
  axios.defaults.adapter = async (
    config: InternalAxiosRequestConfig,
  ): Promise<AxiosResponse> => {
    requests.push({
      headers: { ...config.headers.toJSON() },
      data: String(config.data),
    })
    const response = { status: failWith ?? 200, statusText: '', headers: {}, config, data }
    if (failWith !== undefined) {
      throw new AxiosError(
        `Request failed with status code ${failWith}`,
        'ERR_BAD_REQUEST',
        config,
        { _header: JSON.stringify(config.headers) },
        response,
      )
    }
    return response
  }
  return {
    requests,
    restore: () => {
      axios.defaults.adapter = original
    },
  }
}
