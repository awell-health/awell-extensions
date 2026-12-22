import { redactEncryptedKey } from './encryptedKey'

describe('redactEncryptedKey', () => {
  it('redacts encrypted_key in an object otherData', () => {
    expect(
      redactEncryptedKey({
        phoneNumber: '+1555',
        otherData: { encrypted_key: 'legacy-1', foo: 'bar' },
      }),
    ).toEqual({
      phoneNumber: '+1555',
      otherData: { encrypted_key: '[REDACTED]', foo: 'bar' },
    })
  })

  it('redacts encrypted_key in a JSON-string otherData', () => {
    const redacted = redactEncryptedKey({
      otherData: '{"encrypted_key":"legacy-1","foo":"bar"}',
    })
    expect(JSON.stringify(redacted)).not.toContain('legacy-1')
    expect(JSON.parse(redacted.otherData as string)).toEqual({
      encrypted_key: '[REDACTED]',
      foo: 'bar',
    })
  })

  it('redacts the whole otherData when it is not valid JSON but mentions encrypted_key', () => {
    const redacted = redactEncryptedKey({
      otherData: '{"encrypted_key":"legacy-1",}',
    })
    expect(JSON.stringify(redacted)).not.toContain('legacy-1')
  })

  it('leaves fields without encrypted_key untouched and does not mutate input', () => {
    const fields = { otherData: { encrypted_key: 'legacy-1' }, a: 1 }
    expect(redactEncryptedKey({ a: 1, otherData: 'not json' })).toEqual({
      a: 1,
      otherData: 'not json',
    })
    redactEncryptedKey(fields)
    expect(fields.otherData.encrypted_key).toBe('legacy-1')
  })
})
