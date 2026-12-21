import { redactEncryptedKey, resolveEncryptedKey } from './encryptedKey'

describe('resolveEncryptedKey', () => {
  it('uses the setting over otherData.encrypted_key and strips it from otherData', () => {
    expect(
      resolveEncryptedKey({
        setting: 'from-setting',
        otherData: { encrypted_key: 'legacy-1', foo: 'bar' },
      }),
    ).toEqual({ encryptedKey: 'from-setting', otherData: { foo: 'bar' } })
  })

  it.each([undefined, '', '  '])(
    'falls back to otherData.encrypted_key when the setting is %p',
    (setting) => {
      expect(
        resolveEncryptedKey({
          setting,
          otherData: { encrypted_key: 'legacy-1', foo: 'bar' },
        }),
      ).toEqual({ encryptedKey: 'legacy-1', otherData: { foo: 'bar' } })
    },
  )

  it('returns no key when neither is set', () => {
    expect(resolveEncryptedKey({ otherData: { foo: 'bar' } })).toEqual({
      encryptedKey: undefined,
      otherData: { foo: 'bar' },
    })
    expect(resolveEncryptedKey({})).toEqual({
      encryptedKey: undefined,
      otherData: undefined,
    })
  })

  it.each(['', '  ', 123, null])(
    'drops a blank or non-string otherData.encrypted_key (%p) and sends no key',
    (value) => {
      expect(
        resolveEncryptedKey({ otherData: { encrypted_key: value, foo: 'bar' } }),
      ).toEqual({ encryptedKey: undefined, otherData: { foo: 'bar' } })
    },
  )

  it('trims the key', () => {
    expect(
      resolveEncryptedKey({ otherData: { encrypted_key: ' legacy-1 ' } })
        .encryptedKey,
    ).toBe('legacy-1')
  })

  it('does not mutate the input otherData', () => {
    const otherData = { encrypted_key: 'legacy-1' }
    resolveEncryptedKey({ otherData })
    expect(otherData).toEqual({ encrypted_key: 'legacy-1' })
  })
})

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
