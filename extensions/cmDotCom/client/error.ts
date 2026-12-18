import { type ActivityEvent } from '@awell-health/extensions-core'
import { type AxiosError, isAxiosError } from 'axios'
import { isNil, isObject } from 'lodash'
import { z } from 'zod'
import { type MessageResponse, type MessageResponseBody } from './types'

const MessageResponseBodySchema = z.object({
  details: z.string(),
  /**
   * A quoted code still reports the real failure, but anything that is not a
   * number stays unmatched: `Number(null)` and `Number('')` are 0, which is
   * cm.com's *success* code, so coercing blindly would relabel an unrelated
   * proxy error as a successful-looking cm.com one.
   */
  errorCode: z.union([
    z.number(),
    z
      .string()
      .regex(/^-?\d+$/)
      .transform(Number),
  ]),
  /** Only `details` and `errorCode` decide whether this is a cm.com failure. */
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

  /**
   * cm.com leaves these null on some responses, and the per-recipient entries
   * carry no detail at all on others. Reporting those verbatim produced an
   * activity error reading "(undefined) undefined", so only entries that say
   * something are used; otherwise the top-level error is the better message.
   */
  const reportable = (body.messages ?? []).filter(
    (item) => !isNil(item.messageErrorCode) || !isNil(item.messageDetails),
  )

  if (reportable.length > 0) {
    return reportable.map((item) =>
      toActivityEvent(
        `(${String(item.messageErrorCode)}) ${String(item.messageDetails)}`,
      ),
    )
  }

  return [toActivityEvent(`(${body.errorCode}) ${body.details}`)]
}
