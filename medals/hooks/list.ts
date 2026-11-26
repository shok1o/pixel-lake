import type { Id } from './art'

/** What is counted: how many times, or the most there has been. */
export type Metric =
  | 'turns'
  | 'edits'
  | 'commands'
  | 'long'
  | 'fleet'
  | 'fill'
  | 'limit'
  | 'nights'
  | 'mornings'
  | 'streak'
  | 'weekends'
  | 'closed'
  | 'timers'
  | 'cat'
  | 'frog'
  | 'fox'
  | 'taps'
  | 'secrets'
  | 'looks'
  | 'seasons'
  | 'newyear'
  | 'birthday'
  | 'won'

export type Rank = 'bronze' | 'silver' | 'gold'

export type Medal = {
  id: Id
  title: string
  about: string
  metric: Metric
  goal: number
  rank: Rank
  /** Not told of until it is won. */
  isHidden?: true
}

// In the order they stand on the shelf, seven to a board.
export const MEDALS: readonly Medal[] = [
  { id: 'first', title: 'Первый шаг', about: 'Первый ответ Claude', metric: 'turns', goal: 1, rank: 'bronze' },
  { id: 'turns100', title: 'Сто свитков', about: '100 ответов', metric: 'turns', goal: 100, rank: 'silver' },
  { id: 'turns1000', title: 'Тысяча троп', about: '1000 ответов', metric: 'turns', goal: 1000, rank: 'gold' },
  { id: 'edits50', title: 'Мастер кисти', about: '50 изменённых файлов', metric: 'edits', goal: 50, rank: 'silver' },
  { id: 'cmds200', title: 'Путь катаны', about: '200 команд', metric: 'commands', goal: 200, rank: 'silver' },
  { id: 'long', title: 'Марафон', about: 'Задача дольше 10 минут', metric: 'long', goal: 10, rank: 'bronze' },
  { id: 'fleet3', title: 'Флотилия', about: 'Три помощника сразу', metric: 'fleet', goal: 3, rank: 'silver' },

  { id: 'night', title: 'Ночная сова', about: 'Пять ночей после полуночи', metric: 'nights', goal: 5, rank: 'bronze' },
  { id: 'dawn', title: 'Жаворонок', about: 'Три утра до восьми', metric: 'mornings', goal: 3, rank: 'bronze' },
  { id: 'streak3', title: 'Три дня подряд', about: 'Заходить три дня подряд', metric: 'streak', goal: 3, rank: 'bronze' },
  { id: 'streak7', title: 'Неделя огня', about: 'Семь дней подряд', metric: 'streak', goal: 7, rank: 'silver' },
  { id: 'streak30', title: 'Путь самурая', about: 'Тридцать дней подряд', metric: 'streak', goal: 30, rank: 'gold' },
  { id: 'weekend', title: 'Без выходных', about: 'Четыре выходных дня', metric: 'weekends', goal: 4, rank: 'bronze' },
  { id: 'limit90', title: 'Тонкий серп', about: 'Лимит потрачен на 90%', metric: 'limit', goal: 90, rank: 'silver' },

  { id: 'task1', title: 'Первая галочка', about: 'Закрыть задачу на столе', metric: 'closed', goal: 1, rank: 'bronze' },
  { id: 'task25', title: 'Дарума', about: '25 закрытых задач', metric: 'closed', goal: 25, rank: 'silver' },
  { id: 'timer10', title: 'Десять помидоров', about: '10 таймеров до конца', metric: 'timers', goal: 10, rank: 'silver' },
  { id: 'fill90', title: 'Полная гирлянда', about: 'Контекст заполнен на 90%', metric: 'fill', goal: 90, rank: 'silver' },
  { id: 'cat', title: 'Друг кота', about: 'Погладить кота 10 раз', metric: 'cat', goal: 10, rank: 'bronze' },
  { id: 'frog', title: 'Лягушачий хор', about: 'Разбудить лягушку 10 раз', metric: 'frog', goal: 10, rank: 'bronze' },
  { id: 'fox', title: 'Лиса-проводник', about: 'Встретить лису у торий', metric: 'fox', goal: 1, rank: 'bronze' },

  { id: 'taps', title: 'Рябь на воде', about: '50 кликов по озеру', metric: 'taps', goal: 50, rank: 'bronze' },
  { id: 'looks', title: 'Три мира', about: 'Примерить все оформления', metric: 'looks', goal: 3, rank: 'bronze' },
  { id: 'seasons', title: 'Круглый год', about: 'Увидеть озеро во все времена года', metric: 'seasons', goal: 4, rank: 'silver' },
  { id: 'newyear', title: 'С Новым годом', about: 'Зайти 31 декабря или 1 января', metric: 'newyear', goal: 1, rank: 'silver' },
  { id: 'birthday', title: 'Мой день', about: 'Зайти в свой день рождения', metric: 'birthday', goal: 1, rank: 'silver' },
  { id: 'secret', title: 'Хранитель озера', about: 'Найти кота, лягушку, птицу, фонарь и лису за две минуты', metric: 'secrets', goal: 1, rank: 'gold', isHidden: true },
  { id: 'collector', title: 'Коллекционер', about: 'Собрать 20 достижений', metric: 'won', goal: 20, rank: 'gold' },
]

export const RANKS: Record<Rank, { name: string; color: string }> = {
  bronze: { name: 'бронза', color: '#c88a55' },
  silver: { name: 'серебро', color: '#c3c9d4' },
  gold: { name: 'золото', color: '#f7cf5b' },
}
