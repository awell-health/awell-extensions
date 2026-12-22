import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { BlandApiClient } from './client'

const clientFailingWith = (
  makeError: (config: InternalAxiosRequestConfig) => Error,
): BlandApiClient => {
  const sdk = new BlandApiClient({
    baseUrl: 'https://api.bland.ai/v1',
    apiKey: 'key',
  })
  // @ts-expect-error reaching into the private axios instance to stub the network
  sdk.client.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    throw makeError(config)
  }
  return sdk
}

const httpError =
  (status: number, data: unknown) => (config: InternalAxiosRequestConfig) =>
    new AxiosError(
      `Request failed with status code ${status}`,
      'ERR_BAD_REQUEST',
      config,
      null,
      { status, statusText: '', headers: {}, config, data },
    )

describe('BlandApiClient errors', () => {
  test('puts the status and Bland response body in the error message', async () => {
    const body = {
      status: 'error',
      message: 'Invalid parameters',
      errors: ['bad start_time'],
    }
    const sdk = clientFailingWith(httpError(400, body))

    await expect(
      sdk.sendCall({ phone_number: '+15555555555', task: 't' }),
    ).rejects.toThrow(
      `Bland API POST /calls failed with status 400: ${JSON.stringify(body)}`,
    )
  })

  test('caps a long non-JSON body at 500 characters', async () => {
    const html = `<html>${'x'.repeat(1000)}</html>`
    const sdk = clientFailingWith(httpError(502, html))

    const err = await sdk.getCallDetails({ call_id: 'abc' }).catch((e) => e)

    expect(err.message).toBe(
      `Bland API GET /calls/abc failed with status 502: ${html.slice(0, 500)}`,
    )
  })

  test('leaves errors without a response untouched', async () => {
    const sdk = clientFailingWith(
      (config) =>
        new AxiosError('connect ECONNREFUSED', 'ECONNREFUSED', config),
    )

    const err = await sdk.getCallDetails({ call_id: 'abc' }).catch((e) => e)

    expect(err.message).toBe('connect ECONNREFUSED')
    expect(err.code).toBe('ECONNREFUSED')
  })
})

const clientRespondingWith = (
  respond: (config: InternalAxiosRequestConfig) => Promise<any>,
): BlandApiClient => {
  const sdk = new BlandApiClient({
    baseUrl: 'https://api.bland.ai/v1',
    apiKey: 'key',
  })
  // @ts-expect-error reaching into the private axios instance to stub the network
  sdk.client.defaults.adapter = respond
  return sdk
}

describe('BlandApiClient errors keep secrets out', () => {
  const input = { phone_number: '+15555555555', task: 't' }

  test('redacts the API key and drops the raw request objects', async () => {
    const sdk = clientFailingWith((config) => {
      // What Node's http adapter attaches: the raw request with its header block.
      const request = {
        _header: `POST /v1/calls HTTP/1.1\r\nAuthorization: key\r\n`,
      }
      return new AxiosError(
        'Request failed with status code 400',
        'ERR_BAD_REQUEST',
        config,
        request,
        { status: 400, statusText: '', headers: {}, config, data: {}, request },
      )
    })

    const err = await sdk.sendCall(input).catch((e) => e)

    expect(err.config.headers.Authorization).toBe('[REDACTED]')
    expect(err.request).toBeUndefined()
    expect(err.response.request).toBeUndefined()
    expect(err.response.status).toBe(400)
    expect(JSON.stringify(err.toJSON())).not.toContain('Authorization: key')
  })

  test('redacts encrypted_key in the body of a failed request', async () => {
    const sdk = clientFailingWith(httpError(400, {}))

    const err = await sdk
      .sendCall({ ...input, encrypted_key: 'k1' } as any)
      .catch((e) => e)

    expect(JSON.parse(err.config.data)).toEqual({
      ...input,
      encrypted_key: '[REDACTED]',
    })
    expect(JSON.stringify(err.toJSON())).not.toContain('k1')
  })

  test('replaces a body that mentions encrypted_key other than as a top-level field', async () => {
    const sdk = clientFailingWith(httpError(400, {}))

    const err = await sdk.sendCall('encrypted_key=k1' as any).catch((e) => e)

    expect(err.config.data).toBe('[REDACTED]: request body')
  })

  test('leaves a failed request body without encrypted_key untouched', async () => {
    const sdk = clientFailingWith(httpError(400, {}))

    const err = await sdk.sendCall(input).catch((e) => e)

    expect(JSON.parse(err.config.data)).toEqual(input)
  })

  test('redacting a failed request does not change the key sent on the next one', async () => {
    const sent: Array<string | undefined> = []
    let fail = true
    const sdk = clientRespondingWith(async (config) => {
      sent.push(config.headers.Authorization as string | undefined)
      if (fail) {
        fail = false
        throw httpError(400, {})(config)
      }
      return { status: 200, statusText: 'OK', headers: {}, config, data: {} }
    })

    await sdk.getCallDetails({ call_id: 'a' }).catch(() => undefined)
    await sdk.getCallDetails({ call_id: 'b' })

    expect(sent).toEqual(['key', 'key'])
  })
})
