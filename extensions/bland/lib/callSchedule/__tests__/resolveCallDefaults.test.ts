import { DEFAULT_BLAND_TIMEZONE, resolveCallDefaults } from '../resolveCallDefaults'
import { settings, SettingsValidationSchema } from '../../../settings'

describe('resolveCallDefaults', () => {
  describe('timezone', () => {
    it('uses the field over the setting', () => {
      expect(
        resolveCallDefaults({
          fieldTimezone: 'America/New_York',
          settings: { defaultTimezone: 'America/Chicago' },
        }).timeZone,
      ).toBe('America/New_York')
    })

    it('falls back to the setting when the field is an empty string', () => {
      expect(
        resolveCallDefaults({
          fieldTimezone: '',
          settings: { defaultTimezone: 'America/Chicago' },
        }).timeZone,
      ).toBe('America/Chicago')
    })

    it("falls back to Bland's default when neither is set", () => {
      expect(DEFAULT_BLAND_TIMEZONE).toBe('America/Los_Angeles')
      expect(resolveCallDefaults({ settings: {} }).timeZone).toBe(
        'America/Los_Angeles',
      )
    })

    it('says when the timezone fell back to the default', () => {
      expect(resolveCallDefaults({ settings: {} }).timeZoneIsDefault).toBe(true)
      expect(
        resolveCallDefaults({ settings: { defaultTimezone: 'America/Chicago' } })
          .timeZoneIsDefault,
      ).toBe(false)
    })

    it('skips a whitespace-only field and a non-string Other data timezone', () => {
      expect(
        resolveCallDefaults({
          fieldTimezone: '   ',
          otherData: { timezone: 123 },
          settings: { defaultTimezone: 'America/Chicago' },
        }).timeZone,
      ).toBe('America/Chicago')
    })

    it('returns the name ICU uses for an aliased timezone', () => {
      expect(
        resolveCallDefaults({
          fieldTimezone: 'America/Indiana/Indianapolis',
          settings: {},
        }).timeZone,
      ).toBe(
        new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/Indiana/Indianapolis',
        }).resolvedOptions().timeZone,
      )
    })

    it('throws on an invalid timezone', () => {
      expect(() =>
        resolveCallDefaults({ settings: { defaultTimezone: 'Mars/Olympus' } }),
      ).toThrow(/Invalid timezone/)
    })
  })

  describe('dispatch hours', () => {
    const settingHours = '{"start":"09:00","end":"17:00"}'

    it('uses a non-empty field over the setting', () => {
      expect(
        resolveCallDefaults({
          fieldDispatchHours: { start: '08:00', end: '18:00' },
          settings: { defaultDispatchHours: settingHours },
        }).dispatchHours,
      ).toEqual({ start: '08:00', end: '18:00' })
    })

    it('falls back to the setting when the field is an empty object', () => {
      expect(
        resolveCallDefaults({
          fieldDispatchHours: {},
          settings: { defaultDispatchHours: settingHours },
        }).dispatchHours,
      ).toEqual({ start: '09:00', end: '17:00' })
    })

    it('is undefined when neither is set', () => {
      expect(resolveCallDefaults({ settings: {} }).dispatchHours).toBeUndefined()
    })

    it('throws naming the setting when defaultDispatchHours is not JSON', () => {
      expect(() =>
        resolveCallDefaults({ settings: { defaultDispatchHours: 'not json' } }),
      ).toThrow(/defaultDispatchHours/)
    })
  })
})

describe('Bland settings', () => {
  it('exposes the scheduling and Twilio settings, all optional', () => {
    expect(settings.defaultTimezone.required).toBe(false)
    expect(settings.defaultDispatchHours.required).toBe(false)
    expect(settings.twilioEncryptionKey.required).toBe(false)
  })

  it('obfuscates only the Twilio encryption key', () => {
    expect(settings.twilioEncryptionKey.obfuscated).toBe(true)
    expect(settings.defaultTimezone.obfuscated).toBe(false)
    expect(settings.defaultDispatchHours.obfuscated).toBe(false)
  })

  it('keeps the new settings when validating', () => {
    const values = {
      apiKey: 'k',
      defaultTimezone: 'America/Chicago',
      defaultDispatchHours: '{"start":"09:00","end":"17:00"}',
      twilioEncryptionKey: 'enc-123',
    }
    expect(SettingsValidationSchema.parse(values)).toEqual(values)
  })

  it('validates without the new settings', () => {
    expect(SettingsValidationSchema.parse({ apiKey: 'k' })).toEqual({
      apiKey: 'k',
    })
  })
})
