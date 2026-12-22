/** `value` trimmed, or `undefined` when it isn't a string or is blank. */
export const nonEmptyString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
