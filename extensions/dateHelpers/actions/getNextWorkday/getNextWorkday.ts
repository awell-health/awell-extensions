import { type Action } from '@awell-health/extensions-core'
import { Category } from '@awell-health/extensions-core'
import { type settings } from '../../settings'
import { dataPoints, fields, FieldsValidationSchema } from './config'
import { isUsFederalHoliday } from '../../../../src/utils'

export const getNextWorkday: Action<
  typeof fields,
  typeof settings,
  keyof typeof dataPoints
> = {
  key: 'getNextWorkday',
  title: 'Get Next Workday',
  description:
    'Get the next US Federal workday (Defaults to America/Chicago time zone)',
  category: Category.WORKFLOW,
  fields,
  dataPoints,
  previewable: true,
  onEvent: async ({ payload, onComplete, onError, helpers }) => {
    helpers.log({ fields: payload.fields }, 'Processing getNextWorkday')

    try {
      const { referenceDate: referenceDateInput, includeReferenceDate } =
        FieldsValidationSchema.parse(payload.fields)

      const toZonedStartOfDay = (date: Date, tz: string): Date => {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          year: 'numeric',
          month: 'numeric',
          day: 'numeric',
        })
          .formatToParts(date)
          .reduce<{
            year: number
            month: number
            day: number
          }>(
            (acc, part) => {
              if (part.type === 'year') acc.year = parseInt(part.value, 10)
              if (part.type === 'month') acc.month = parseInt(part.value, 10)
              if (part.type === 'day') acc.day = parseInt(part.value, 10)
              return acc
            },
            { year: 0, month: 0, day: 0 },
          )
        return new Date(
          Date.UTC(parts.year, parts.month - 1, parts.day, 0, 0, 0),
        )
      }

      // Use provided timezone if present, default from validation schema is America/Chicago
      const { timezone } = FieldsValidationSchema.parse(payload.fields)
      const referenceDate = toZonedStartOfDay(
        referenceDateInput ?? new Date(),
        timezone,
      )

      const SUNDAY = 0
      const SATURDAY = 6
      const isWeekend = (date: Date): boolean => {
        return date.getUTCDay() === SUNDAY || date.getUTCDay() === SATURDAY
      }
      // US federal holidays (observed) plus Christmas Eve
      const isHoliday = (date: Date): boolean =>
        isUsFederalHoliday(date.toISOString().slice(0, 10))

      const referenceDateIsWeekday = (referenceDate: Date): boolean =>
        !isWeekend(referenceDate) && !isHoliday(referenceDate)

      // If reference date is a weekday and we should *not* include it, move forward by one day (in timezone)
      const refIsWeekday = referenceDateIsWeekday(referenceDate)
      if (!includeReferenceDate && refIsWeekday) {
        referenceDate.setUTCDate(referenceDate.getUTCDate() + 1)
      }

      // If resultDate is a weekend, keep moving forward to the next weekday
      while (!referenceDateIsWeekday(referenceDate)) {
        referenceDate.setUTCDate(referenceDate.getUTCDate() + 1)
      }

      const nextWorkday = referenceDate.toISOString()

      helpers.log(
        {
          referenceDate: referenceDateInput,
          includeReferenceDate,
          nextWorkday,
          referenceDateIsWeekday: refIsWeekday,
        },
        'Calculated next workday',
      )

      await onComplete({
        data_points: {
          nextWorkday,
          referenceDateIsWeekday: String(refIsWeekday),
        },
      })
    } catch (err) {
      helpers.log({ err }, 'error', err as Error)
      const error = err as Error
      await onError({
        events: [
          {
            date: new Date().toISOString(),
            text: { en: error.message },
            error: {
              category: 'SERVER_ERROR',
              message: error.message,
            },
          },
        ],
      })
    }
  },
}
