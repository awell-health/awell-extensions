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

describe('BlandApiClient sendCall encrypted_key header', () => {
  const input = { phone_number: '+15555555555', task: 't' }

  const capture = (): {
    sdk: BlandApiClient
    requests: InternalAxiosRequestConfig[]
  } => {
    const requests: InternalAxiosRequestConfig[] = []
    const sdk = clientRespondingWith(async (config) => {
      requests.push(config)
      return { status: 200, statusText: 'OK', headers: {}, config, data: {} }
    })
    return { sdk, requests }
  }

  test('sends the encrypted_key header when encryptedKey is given', async () => {
    const { sdk, requests } = capture()

    await sdk.sendCall(input, { encryptedKey: 'enc-123' })

    expect(requests[0].headers.encrypted_key).toBe('enc-123')
    expect(requests[0].data).not.toContain('enc-123')
  })

  test('omits encrypted_key when not given', async () => {
    const { sdk, requests } = capture()

    await sdk.sendCall(input)
    await sdk.sendCall(input, { encryptedKey: '' })

    expect(requests[0].headers.encrypted_key).toBeUndefined()
    expect(requests[1].headers.encrypted_key).toBeUndefined()
  })

  test('keeps the API key and encrypted_key out of a failed request error', async () => {
    const sdk = clientFailingWith((config) => {
      // What Node's http adapter attaches: the raw request with its header block.
      const request = {
        _header: `POST /v1/calls HTTP/1.1\r\nAuthorization: key\r\nencrypted_key: enc-123\r\n`,
      }
      return new AxiosError(
        'Request failed with status code 400',
        'ERR_BAD_REQUEST',
        config,
        request,
        { status: 400, statusText: '', headers: {}, config, data: {}, request },
      )
    })

    const err = await sdk
      .sendCall(input, { encryptedKey: 'enc-123' })
      .catch((e) => e)

    expect(err.config.headers.Authorization).toBe('[REDACTED]')
    expect(err.request).toBeUndefined()
    expect(err.response.request).toBeUndefined()
    expect(err.response.status).toBe(400)
    for (const secret of ['enc-123', 'Authorization: key']) {
      expect(JSON.stringify(err.toJSON())).not.toContain(secret)
      expect(JSON.stringify(err.config)).not.toContain(secret)
    }
  })

  test('redacts encrypted_key from the failed request config', async () => {
    const sdk = clientFailingWith(httpError(400, { status: 'error' }))

    const err = await sdk
      .sendCall(input, { encryptedKey: 'enc-123' })
      .catch((e) => e)

    expect(err.config.headers.encrypted_key).toBe('[REDACTED]')
    expect(JSON.stringify(err.toJSON())).not.toContain('enc-123')
  })
})

describe('BlandApiClient error request body', () => {
  test('redacts encrypted_key in the body of a failed request', async () => {
    const sdk = clientFailingWith(httpError(400, {}))

    const err = await sdk
      .sendCall({ phone_number: '+15555555555', task: 't', encrypted_key: 'k1' } as any)
      .catch((e) => e)

    expect(err.config.data).not.toContain('k1')
    expect(JSON.parse(err.config.data)).toEqual({
      phone_number: '+15555555555',
      task: 't',
      encrypted_key: '[REDACTED]',
    })
    expect(JSON.stringify(err.toJSON())).not.toContain('k1')
  })

  test('replaces a body that mentions encrypted_key other than as a top-level field', async () => {
    const sdk = clientFailingWith(httpError(400, {}))

    const err = await sdk
      .sendCall('encrypted_key=k1' as any)
      .catch((e) => e)

    expect(err.config.data).toBe('[REDACTED]: request body')
  })

  test('leaves a failed request body without encrypted_key untouched', async () => {
    const sdk = clientFailingWith(httpError(400, {}))

    const err = await sdk
      .sendCall({ phone_number: '+15555555555', task: 't' })
      .catch((e) => e)

    expect(JSON.parse(err.config.data)).toEqual({
      phone_number: '+15555555555',
      task: 't',
    })
  })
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
