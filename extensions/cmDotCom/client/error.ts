import { type ActivityEvent } from '@awell-health/extensions-core'
import { type AxiosError, isAxiosError } from 'axios'
import { isNil, isObject } from 'lodash'
import { z } from 'zod'
import { type MessageResponse, type MessageResponseBody } from './types'

const MessageResponseBodySchema = z.object({
  details: z.string(),
  // Coerced, so a cm.com response that quotes the code still reports the real
  // failure instead of degrading to a generic server error.
  errorCode: z.coerce.number(),
  /**
   * Only `details` and `errorCode` decide whether this is a cm.com failure.
   * `messages` adds per-recipient detail when it is there, so an unexpected
   * shape falls back to the top-level error rather than losing it altogether.
   */
  messages: z
    .array(
      z.object({
        messageDetails: z.string().nullish(),
        messageErrorCode: z.coerce.number().nullish(),
      }),
    )
    .nullish()
    .catch(undefined),
})

export type SmsError = MessageResponse | AxiosError<MessageResponseBody>

/**
 * cm.com reports failures in the response body. Reach that body whether the error
 * came from axios (`error.response.data`) or from the older ReadMe SDK, which put
 * it directly on `error.data`.
 */
const extractResponseBody = (
  error: unknown,
): z.infer<typeof MessageResponseBodySchema> | undefined => {
  const body = isAxiosError(error)
    ? error.response?.data
    : isObject(error) && 'data' in error
      ? error.data
      : undefined

  if (isNil(body)) return undefined

  const parseResult = MessageResponseBodySchema.safeParse(body)
  return parseResult.success ? parseResult.data : undefined
}

export const isSmsError = (error: unknown): error is SmsError =>
  !isNil(extractResponseBody(error))

const toActivityEvent = (message: string): ActivityEvent => ({
  date: new Date().toISOString(),
  text: { en: message },
  error: {
    category: 'SERVER_ERROR',
    message,
  },
})

export const smsErrorToActivityEvent = (error: SmsError): ActivityEvent[] => {
  const body = extractResponseBody(error)

  if (isNil(body)) return []

  if (!isNil(body.messages) && body.messages.length > 0) {
    return body.messages.map((errorItem) =>
      toActivityEvent(
        // cm.com leaves these null on some responses; String keeps the message
        // formatting identical to what this extension has always produced.
        `(${String(errorItem.messageErrorCode)}) ${String(errorItem.messageDetails)}`,
      ),
    )
  }

  return [toActivityEvent(`(${body.errorCode}) ${body.details}`)]
}
