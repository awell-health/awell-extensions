import axios, { type AxiosError } from 'axios'
import { isNil } from 'lodash'
import {
  type MessageRequest,
  type MessageResponse,
  type MessageResponseBody,
} from './types'

/**
 * cm.com's messaging gateway.
 *
 * This used to be reached through the ReadMe `api` SDK, which downloaded cm.com's
 * OpenAPI spec at runtime. That registry entry was removed by cm.com and started
 * returning 404, which broke every send. We post to the gateway directly instead.
 */
const CM_GATEWAY_URL = 'https://gw.messaging.cm.com/v1.0/message'

export class CmClient {
  private readonly _productToken: string

  constructor({ productToken }: { productToken: string }) {
    this._productToken = productToken
  }

  readonly sendSms = async ({
    from,
    to,
    message,
    reference,
  }: MessageRequest): Promise<MessageResponse> => {
    try {
      return await this._post({ from, to, message, reference })
    } catch (err) {
      /**
       * cm.com authenticates from the request body, and axios hands the
       * serialized body back on the error as `config.data`. The action logs the
       * whole error, so leaving it there writes the product token to the logs.
       * `response.config` is the same object, so clearing it once covers both.
       */
      const config = (err as AxiosError).config
      if (!isNil(config?.data)) config.data = undefined
      throw err
    }
  }

  private readonly _post = async ({
    from,
    to,
    message,
    reference,
  }: MessageRequest): Promise<MessageResponse> => {
    return await axios.post<MessageResponseBody>(
      CM_GATEWAY_URL,
      {
        messages: {
          authentication: { productToken: this._productToken },
          msg: [
            {
              from,
              body: {
                type: 'auto',
                content: message,
              },
              reference,
              to: [
                {
                  number: to,
                },
              ],
              allowedChannels: ['SMS'],
              /**
               * Messages longer than 160 characters are only delivered whole if
               * they are sent as a multipart message. Without these two, cm.com
               * does not concatenate and long messages are cut short.
               */
              minimumNumberOfMessageParts: 1,
              maximumNumberOfMessageParts: 8,
            },
          ],
        },
      },
      {
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
      },
    )
  }
}
