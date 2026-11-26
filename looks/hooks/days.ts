import type { Lake } from '../types'

/** A day of any year: month 1 to 12. */
export type Day = { month: number; day: number }

const STEMS = ['январ', 'феврал', 'март', 'апрел', 'ма', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр']
const NAMES = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
const LONG = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

const isDay = (month: number, day: number) => month >= 1 && month <= 12 && day >= 1 && day <= (LONG[month - 1] ?? 0)

/** `21.06`, `21 июня`: the day, or nothing. */
export function parseDay(text: string): Day | undefined {
  const dotted = /^(\d{1,2})[./-](\d{1,2})(?:[./-]\d{2,4})?$/.exec(text)
  const named = /^(\d{1,2})\s+([а-яё]+)$/.exec(text)
  const day = Number(dotted?.[1] ?? named?.[1] ?? 0)
  const month = dotted ? Number(dotted[2]) : named ? STEMS.findIndex(stem => (named[2] ?? '').startsWith(stem)) + 1 : 0

  return isDay(month, day) ? { month, day } : undefined
}

export const sayDay = ({ month, day }: Day) => `${day} ${NAMES[month - 1] ?? ''}`

/** A day kept in the store, whatever an older version left there. */
export function keptDay(value: unknown): Day | undefined {
  const { month, day } = (value ?? {}) as Partial<Day>

  return typeof month === 'number' && typeof day === 'number' && isDay(month, day) ? { month, day } : undefined
}

/** True on the day; one born on the 29th of February keeps the 28th in a short year. */
export function isOn(date: Date, { month, day }: Day): boolean {
  const year = date.getFullYear()
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const on = month === 2 && day === 29 && !isLeap ? 28 : day

  return date.getMonth() + 1 === month && date.getDate() === on
}

/** How the lake is dressed, and whether there are fireworks over it. */
export function festivalOf(date: Date, birthday: Day | undefined): Pick<Lake, 'decor' | 'feast'> {
  if (birthday !== undefined && isOn(date, birthday)) {
    return { decor: 'birthday', feast: 2 }
  }
  const month = date.getMonth() + 1
  const day = date.getDate()
  const hour = date.getHours()
  const isFeast = (month === 12 && day === 31 && hour >= 18) || (month === 1 && day === 1 && hour < 4)

  return {
    decor: (month === 12 && day >= 25) || (month === 1 && day <= 7) ? 'newyear' : 'none',
    feast: isFeast ? 1 : 0,
  }
}
