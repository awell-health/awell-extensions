/** Bland's key for a bring-your-own Twilio account, as builders put it in "Other data". */
export const ENCRYPTED_KEY = 'encrypted_key'
export const REDACTED = '[REDACTED]'

/** `value` with a top-level `encrypted_key` redacted, safe to log. */
export const redactEncryptedKeyField = <T>(value: T): T => {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value) ||
    !(ENCRYPTED_KEY in value)
  ) {
    return value
  }
  const redacted: T = { ...value, [ENCRYPTED_KEY]: REDACTED }
  return redacted
}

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
      const redacted = redactEncryptedKeyField(parsed)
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
  const redacted = redactEncryptedKeyField(otherData)
  return redacted === otherData ? fields : { ...fields, otherData: redacted }
}
