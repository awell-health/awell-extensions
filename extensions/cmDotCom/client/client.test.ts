import axios from 'axios'
import { CmClient } from './client'

jest.mock('axios')
const postMock = axios.post as unknown as jest.Mock

describe('CmClient.sendSms', () => {
  const client = new CmClient({ productToken: 'product-token' })

  const send = async () =>
    await client.sendSms({
      from: 'Awell',
      to: '+32470000000',
      message: 'Please complete your survey',
      reference: 'activity-id',
    })

  beforeEach(() => {
    postMock.mockReset()
    postMock.mockResolvedValue({
      data: { details: 'Created 1 message(s)', errorCode: 0, messages: [] },
    })
  })

  test('posts to the cm.com gateway with JSON headers', async () => {
    await send()

    expect(postMock).toHaveBeenCalledTimes(1)
    const [url, , config] = postMock.mock.calls[0]
    expect(url).toBe('https://gw.messaging.cm.com/v1.0/message')
    expect(config.headers).toEqual({
      'Content-Type': 'application/json',
      Accept: 'application/json',
    })
  })

  /**
   * This body is the contract cm.com's gateway accepts. It was previously built by
   * a generated SDK; these assertions are what stops it drifting now that we build
   * it by hand.
   */
  test('sends the message envelope cm.com expects', async () => {
    await send()

    expect(postMock.mock.calls[0][1]).toEqual({
      messages: {
        authentication: { productToken: 'product-token' },
        msg: [
          {
            from: 'Awell',
            body: { type: 'auto', content: 'Please complete your survey' },
            reference: 'activity-id',
            to: [{ number: '+32470000000' }],
            allowedChannels: ['SMS'],
            minimumNumberOfMessageParts: 1,
            maximumNumberOfMessageParts: 8,
          },
        ],
      },
    })
  })

  /**
   * Called out separately from the envelope assertion above because dropping
   * these two is silent: cm.com stops concatenating and truncates anything over
   * 160 characters rather than returning an error.
   */
  test('sets the multipart bounds cm.com needs for long messages', async () => {
    await send()

    const [msg] = postMock.mock.calls[0][1].messages.msg
    expect(msg.minimumNumberOfMessageParts).toBe(1)
    expect(msg.maximumNumberOfMessageParts).toBe(8)
  })

  test('returns the gateway response', async () => {
    const response = await send()

    expect(response.data.errorCode).toBe(0)
  })

  test('rejects when the gateway rejects', async () => {
    postMock.mockRejectedValue(new Error('Request failed with status code 400'))

    await expect(send()).rejects.toThrow('Request failed with status code 400')
  })

  /**
   * cm.com authenticates from the request body, and axios hands that body back
   * on the error as `config.data`. `sendSms` logs the whole error, so without
   * this the product token is written to the logs on every gateway failure.
   */
  test('does not leave the product token on a rejected request', async () => {
    // axios points `response.config` at the very same object as `config`.
    const config = {
      data: JSON.stringify({
        messages: { authentication: { productToken: 'product-token' } },
      }),
    }
    const rejection = Object.assign(
      new Error('Request failed with status code 400'),
      {
        config,
        response: {
          status: 400,
          data: { details: 'No account found' },
          config,
        },
      },
    )
    postMock.mockRejectedValue(rejection)

    const thrown = await send().catch((err) => err)

    expect(JSON.stringify(thrown.config)).not.toContain('product-token')
    expect(thrown.response.config.data).toBeUndefined()
    // the gateway's own response must survive, so the error stays reportable
    expect(thrown.response.data.details).toBe('No account found')
  })
})
