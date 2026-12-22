import axios, { type AxiosResponse, type AxiosInstance } from 'axios'
import {
  type SendCallResponseType,
  type SendCallInputType,
  type GetCallDetailsInputType,
  type GetCallDetailsResponseType,
  type StopActiveCallInputType,
  type StopActiveCallResponseType,
  type SendSmsInputType,
  type SendSmsResponseType,
  type CreateSmsConversationInputType,
  type CreateSmsConversationResponseType,
} from './schema'
import {
  ENCRYPTED_KEY,
  REDACTED,
  redactEncryptedKeyField,
} from '../lib/encryptedKey'

const SECRET_HEADERS = ['Authorization', ENCRYPTED_KEY] as const

/**
 * `data` with a top-level encrypted_key redacted. A body that mentions
 * encrypted_key anywhere else, or isn't JSON, is replaced whole.
 */
const redactRequestBody = (data: string): string => {
  try {
    const parsed: unknown = JSON.parse(data)
    const redacted = redactEncryptedKeyField(parsed)
    if (redacted !== parsed) {
      return JSON.stringify(redacted)
    }
  } catch {}
  return `${REDACTED}: request body`
}

export class BlandApiClient {
  private readonly client: AxiosInstance

  constructor({ baseUrl, apiKey }: { baseUrl: string; apiKey: string }) {
    this.client = axios.create({
      baseURL: baseUrl,
      headers: {
        Authorization: apiKey,
        'Content-Type': 'application/json',
      },
    })
    // Bland explains a rejection in the response body; axios's default message drops it.
    this.client.interceptors.response.use(undefined, async (error) => {
      if (axios.isAxiosError(error)) {
        // Errors get logged whole. Keep the API key and the Twilio key out:
        // redact them in the request config and drop the raw request objects,
        // whose header block carries both.
        for (const header of SECRET_HEADERS) {
          if (error.config?.headers?.[header] !== undefined) {
            error.config.headers[header] = REDACTED
          }
        }
        error.request = undefined
        // sendCallWithPathway can still send encrypted_key in the body.
        if (
          typeof error.config?.data === 'string' &&
          error.config.data.includes(ENCRYPTED_KEY)
        ) {
          error.config.data = redactRequestBody(error.config.data)
        }
        if (error.response !== undefined) {
          error.response.request = undefined
          const { status, data } = error.response
          const body = typeof data === 'string' ? data : JSON.stringify(data)
          // Capped so a gateway HTML error page can't flood the activity feed.
          error.message = `Bland API ${error.config?.method?.toUpperCase() ?? ''} ${error.config?.url ?? ''} failed with status ${status}: ${String(body).slice(0, 500)}`
        }
      }
      return await Promise.reject(error)
    })
  }

  /**
   * @param options.encryptedKey Bland's key for a bring-your-own Twilio
   * account. Sent only as the `encrypted_key` header, never in the body.
   */
  async sendCall(
    input: SendCallInputType,
    options: { encryptedKey?: string } = {},
  ): Promise<AxiosResponse<SendCallResponseType>> {
    const { encryptedKey } = options
    const response = await this.client.post<SendCallResponseType>(
      `/calls`,
      input,
      encryptedKey !== undefined && encryptedKey !== ''
        ? { headers: { [ENCRYPTED_KEY]: encryptedKey } }
        : undefined,
    )

    return response
  }

  async getCallDetails(
    input: GetCallDetailsInputType
  ): Promise<AxiosResponse<GetCallDetailsResponseType>> {
    const response = await this.client.get<GetCallDetailsResponseType>(
      `/calls/${input.call_id}`
    )

    return response
  }

  async sendSms(
    input: SendSmsInputType
  ): Promise<AxiosResponse<SendSmsResponseType>> {
    const response = await this.client.post<SendSmsResponseType>(
      `/sms/send`,
      input
    )

    return response
  }

  async createSmsConversation(
    input: CreateSmsConversationInputType
  ): Promise<AxiosResponse<CreateSmsConversationResponseType>> {
    const response = await this.client.post<CreateSmsConversationResponseType>(
      `/sms/create`,
      input
    )

    return response
  }

  async stopActiveCall(
    input: StopActiveCallInputType
  ): Promise<AxiosResponse<StopActiveCallResponseType>> {
    const response = await this.client.post<StopActiveCallResponseType>(
      `/calls/${input.call_id}/stop`
    )

    return response
  }
}
