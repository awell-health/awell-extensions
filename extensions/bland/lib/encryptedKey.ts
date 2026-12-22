import { omit } from 'lodash'
import { nonEmptyString } from './nonEmptyString'

/** Bland's header for a bring-your-own Twilio key, and its legacy "Other data" key. */
export const ENCRYPTED_KEY = 'encrypted_key'
export const REDACTED = '[REDACTED]'

/**
 * The Twilio encryption key for a call: the `twilioEncryptionKey` setting,
 * else the `encrypted_key` builders used to put in "Other data". Returns
 * `otherData` without `encrypted_key`, so the key never reaches the body.
 */
export const resolveEncryptedKey = ({
  setting,
  otherData,
}: {
  setting?: string
  otherData?: Record<string, unknown>
}): { encryptedKey?: string; otherData?: Record<string, unknown> } => ({
  encryptedKey: nonEmptyString(setting) ??
    nonEmptyString(otherData?.[ENCRYPTED_KEY]),
  otherData:
    otherData === undefined ? undefined : omit(otherData, ENCRYPTED_KEY),
})

const redactObject = (value: unknown): unknown =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  ENCRYPTED_KEY in value
    ? { ...value, [ENCRYPTED_KEY]: REDACTED }
    : value

/**
 * A copy of the raw action fields, safe to log: `otherData.encrypted_key`
 * is redacted whether `otherData` arrives as an object or a JSON string.
 */
export const redactEncryptedKey = (
  fields: Record<string, unknown>,
): Record<string, unknown> => {
  const { otherData } = fields
  if (typeof otherData === 'string') {
    try {
      const parsed: unknown = JSON.parse(otherData)
      const redacted = redactObject(parsed)
      return redacted === parsed
        ? fields
        : { ...fields, otherData: JSON.stringify(redacted) }
    } catch {
      // Unparseable, so the key can't be cut out on its own: drop it all.
      return otherData.includes(ENCRYPTED_KEY)
        ? { ...fields, otherData: `${REDACTED}: unparseable` }
        : fields
    }
  }
  const redacted = redactObject(otherData)
  return redacted === otherData ? fields : { ...fields, otherData: redacted }
}
