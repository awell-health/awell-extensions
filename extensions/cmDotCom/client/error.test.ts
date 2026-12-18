import { type AxiosError } from 'axios'
import { createAxiosError } from '@/tests'
import { isSmsError, smsErrorToActivityEvent } from './error'
import { type MessageResponse, type MessageResponseBody } from './types'

/**
 * Deliberately no `jest.mock('axios')` here: these tests depend on a real
 * AxiosError, and on the real `isAxiosError` the guard uses to recognise one.
 */
const cmError = (body: unknown): AxiosError<MessageResponseBody> =>
  createAxiosError(
    400,
    'Bad Request',
    JSON.stringify(body),
  ) as AxiosError<MessageResponseBody>

describe('isSmsError', () => {
  test('recognises a cm.com error returned by axios', () => {
    expect(
      isSmsError(
        cmError({ details: 'No account found', errorCode: 101, messages: [] }),
      ),
    ).toBe(true)
  })

  /** The shape the ReadMe SDK used to throw, kept working for the existing mocks. */
  test('recognises the legacy `data` shape', () => {
    expect(
      isSmsError({
        data: { details: 'No account found', errorCode: 101, messages: [] },
      }),
    ).toBe(true)
  })

  test('does not match a transport error carrying no cm.com body', () => {
    expect(isSmsError(new Error('connect ECONNREFUSED'))).toBe(false)
  })

  test('does not match an axios error whose body is not from cm.com', () => {
    expect(isSmsError(cmError({ some: 'other error' }))).toBe(false)
  })

  /**
   * `Number(null)` is 0, which is cm.com's success code. Coercing blindly would
   * relabel an unrelated gateway error as a cm.com failure reading "(0) ...".
   */
  test.each([null, '', [], true])(
    'does not match a body whose errorCode is %p',
    (errorCode) => {
      expect(
        isSmsError(cmError({ details: 'Gateway timeout', errorCode })),
      ).toBe(false)
    },
  )

  test('tolerates an errorCode sent as a string', () => {
    expect(
      isSmsError(
        cmError({
          details: 'No account found',
          errorCode: '101',
          messages: [],
        }),
      ),
    ).toBe(true)
  })

  /** The previous implementation threw a TypeError on each of these. */
  test.each([null, undefined, 'error', 42])('does not throw on %p', (value) => {
    expect(() => isSmsError(value)).not.toThrow()
    expect(isSmsError(value)).toBe(false)
  })
})

describe('smsErrorToActivityEvent', () => {
  test('reports the top-level cm.com error', () => {
    const error = cmError({
      details: 'No account found for the given authentication/credentials',
      errorCode: 101,
      messages: [],
    })

    expect(smsErrorToActivityEvent(error)).toEqual([
      expect.objectContaining({
        error: {
          category: 'SERVER_ERROR',
          message:
            '(101) No account found for the given authentication/credentials',
        },
      }),
    ])
  })

  test('reports per-message errors when the gateway returns them', () => {
    const error = cmError({
      details: 'Created 1 message(s)',
      errorCode: 0,
      messages: [
        { messageDetails: 'Invalid recipient', messageErrorCode: 201 },
        { messageDetails: 'Invalid sender', messageErrorCode: 202 },
      ],
    })

    expect(
      smsErrorToActivityEvent(error).map((event) => event.error?.message),
    ).toEqual(['(201) Invalid recipient', '(202) Invalid sender'])
  })

  /**
   * `messages` is extra detail, not what identifies a cm.com failure. A shape we
   * do not recognise must not cost us the error the gateway actually reported.
   */
  test('falls back to the top-level error when `messages` is unrecognisable', () => {
    const error = cmError({
      details: 'No account found',
      errorCode: 101,
      messages: [{ unexpected: 'shape' }, 'not even an object'],
    })

    expect(isSmsError(error)).toBe(true)
    expect(smsErrorToActivityEvent(error)).toEqual([
      expect.objectContaining({
        error: { category: 'SERVER_ERROR', message: '(101) No account found' },
      }),
    ])
  })

  /**
   * cm.com's per-recipient entries do not always carry a code or a description.
   * Reporting those verbatim produced "(undefined) undefined" on the activity.
   */
  test('falls back to the top-level error when `messages` carries no detail', () => {
    const error = cmError({
      details: 'No account found for the given authentication/credentials',
      errorCode: 101,
      messages: [{ to: '+32470000000', status: 'Rejected', parts: 0 }],
    })

    expect(smsErrorToActivityEvent(error)).toEqual([
      expect.objectContaining({
        error: {
          category: 'SERVER_ERROR',
          message:
            '(101) No account found for the given authentication/credentials',
        },
      }),
    ])
  })

  test('keeps the entries that do carry detail', () => {
    const error = cmError({
      details: 'Created 1 message(s)',
      errorCode: 0,
      messages: [
        { messageDetails: 'Invalid recipient', messageErrorCode: 201 },
        { to: '+32470000000', status: 'Accepted' },
      ],
    })

    expect(
      smsErrorToActivityEvent(error).map((event) => event.error?.message),
    ).toEqual(['(201) Invalid recipient'])
  })

  test('reports the legacy `data` shape the same way', () => {
    const error = {
      data: { details: 'No account found', errorCode: 101, messages: [] },
    } as MessageResponse

    expect(smsErrorToActivityEvent(error)).toEqual([
      expect.objectContaining({
        error: {
          category: 'SERVER_ERROR',
          message: '(101) No account found',
        },
      }),
    ])
  })
})
