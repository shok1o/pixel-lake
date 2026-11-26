<p align="center">
  <img src="assets/banner.png" alt="Pixel Lake: пиксельное озеро для Claude Code" width="100%">
</p>

<h3 align="center">Тихое пиксельное озеро в Японии вокруг твоего Claude</h3>

<p align="center">
  Пять модов для Claude Code: живой фон, стол, сторож, медали и полка скиллов.<br>
  Каждый ставится отдельно, так что бери только то, что нравится.
</p>

<p align="center">
  <img src="looks/.claude-plugin/icon.svg" width="44" alt="looks">&nbsp;&nbsp;
  <img src="desk/.claude-plugin/icon.svg" width="44" alt="desk">&nbsp;&nbsp;
  <img src="guard/.claude-plugin/icon.svg" width="44" alt="guard">&nbsp;&nbsp;
  <img src="medals/.claude-plugin/icon.svg" width="44" alt="medals">&nbsp;&nbsp;
  <img src="arsenal/.claude-plugin/icon.svg" width="44" alt="arsenal">
</p>

---

## Что внутри

| | Мод | Что делает | Команда |
|:-:|---|---|---|
| <img src="looks/.claude-plugin/icon.svg" width="32"> | **looks** · оформление | Живое пиксельное озеро вместо фона, сообщения в мягком «тумане», кот на веранде над полем ввода | `/look` |
| <img src="desk/.claude-plugin/icon.svg" width="32"> | **desk** · стол | Панель сбоку: задачи, заметки и таймер фокуса. Всё сохраняется между сессиями | `/desk` |
| <img src="guard/.claude-plugin/icon.svg" width="32"> | **guard** · сторож | Спрашивает тебя, прежде чем Claude запустит команду, которая удаляет, перезаписывает или не отменяется | `/guard` |
| <img src="medals/.claude-plugin/icon.svg" width="32"> | **medals** · медали | Полка из 28 достижений: за работу, за отдых и за прогулки по озеру | `/medals` |
| <img src="arsenal/.claude-plugin/icon.svg" width="32"> | **arsenal** · полка скиллов | Все твои скиллы как предметы на стеллаже: уровни, избранное и понятное описание каждого | `/arsenal` |

## Озеро живёт

<img src="assets/moments.png" alt="Озеро в разные моменты: лодочки, северное сияние, Новый год, день рождения" width="100%">

Это не просто картинка: озеро следит за тем, как идёт работа.

- 🏮 **Цепочка фонариков** показывает, сколько памяти разговора уже занято.
- 🌙 **Луна** тает вместе с пятичасовым лимитом.
- ⛵ **Бумажные лодочки** — помощники Claude, которые работают прямо сейчас.
- 🪟 **Окна пагоды и фонари у тропинки** загораются от его действий.
- 🐟 За каждый изменённый файл в воде появляется **рыбка**, при ошибке идёт **дождь**, а после ответа в небо улетают **фонарики**.
- 🐈 **Кот, лягушка, птица, фонарь, лиса у ворот и сова** отзываются, если на них нажать.
- ✨ А ещё на озере спрятан **секрет**. Найдёшь?

На Новый год озеро наряжается само. В день рождения тоже, если сказать когда: `/look день рождения 21 июня`.

## Времена года

<img src="assets/seasons.png" alt="Осенний вечер, осенняя ночь, зимний день и зимний вечер" width="100%">

Весна, лето, осень и зима сменяют друг друга сами, по календарю. Светлая тема приложения — это день на озере, тёмная — вечер, а ночь и рассвет приходят по часам. Время года можно выбрать и самому: `/look зима`, а `/look авто` вернёт календарь.

## Кот на веранде

<img src="assets/veranda.png" alt="Кот на веранде над полем ввода" width="100%">

Над полем ввода стоит деревянная веранда с чаем, бонсаем и фонарём. Пока Claude работает, кот бегает по доскам, а когда всё готово, спит на подушке.

## Медали

<img src="assets/medals.png" alt="Полка медалей" width="100%">

28 медалей: за первые шаги и сотни ходов, за ночную работу и рассвет, за дни подряд и за прогулки по озеру. Если стоит и озеро, новую медаль встречает салют.

## Полка скиллов

<img src="assets/arsenal.png" alt="Полка скиллов: стеллаж и список" width="100%">

Все скиллы Claude стоят на стеллаже как предметы, и чем чаще пользуешься скиллом, тем выше его уровень. Нажми на предмет, и простыми словами узнаешь, для чего он, что делает и в чём его плюс.

Новые скиллы встают на полку сами, а понятное описание для них пишет Claude. Это небольшой запрос из твоего лимита, и за сессию их бывает не больше десяти.

## Как поставить

В Claude Code в терминале, по строчке на каждый мод, который хочешь:

```
/plugin install looks --marketplace shok1o/pixel-lake
/plugin install desk --marketplace shok1o/pixel-lake
/plugin install guard --marketplace shok1o/pixel-lake
/plugin install medals --marketplace shok1o/pixel-lake
/plugin install arsenal --marketplace shok1o/pixel-lake
```

На вопрос `Add marketplace?` ответь `y`, потом выбери, куда ставить. Лучше всего `user`: тогда моды будут во всех сессиях.

Из обычной командной строки то же самое выглядит так: `claude plugin install looks --marketplace shok1o/pixel-lake`.

В приложении Claude, во вкладке Code: нажми **+** рядом с полем ввода, затем **Plugins** → **Add marketplace** → `shok1o/pixel-lake` → **Add plugin**.

## Команды

| Команда | Что делает |
|---|---|
| `/look` | Оформление: `пиксели`, `сад`, `неон`, `выкл`. Время года: `весна`, `лето`, `осень`, `зима`, `авто`. Ещё: `кот`, `значки`, `салют`, `день рождения 21 июня` |
| `/desk` | Открывает стол. `/desk купить чай` сразу добавит задачу |
| `/guard` | Включает и выключает сторожа: `вкл`, `выкл` |
| `/medals` | Открывает полку медалей |
| `/arsenal` | Открывает полку скиллов. `/arsenal тормозит` найдёт скилл по словам |

## Хорошо знать

- Моды говорят по-русски.
- Озеро лучше всего смотрится в приложении Claude на компьютере, во вкладке Code.
- Сторож замечает только те опасные команды, которые знает: это помощник, а не броня.
- Медали, задачи и уровни скиллов хранятся только у тебя на компьютере.

<details>
<summary><b>English</b></summary>
<br>

A quiet pixel lake in Japan around your Claude Code. Five mods, each installed on its own:

- **looks**: a living pixel backdrop that follows your session. Lanterns fill up with the context, the moon wanes with the five-hour limit, paper boats sail for running agents, and a fish appears for every edited file. Seasons follow the calendar; night and dawn follow the clock.
- **desk**: a side panel with tasks, notes and a focus timer.
- **guard**: asks you before Claude runs a command that deletes, overwrites or cannot be undone.
- **medals**: a shelf of 28 achievements.
- **arsenal**: your skills as items on a rack, each explained in plain words.

The interface speaks Russian.

```
/plugin install looks --marketplace shok1o/pixel-lake
```

</details>

---

<p align="center">
  Сделано <a href="https://github.com/shok1o">shok1o</a> вместе с Claude · <a href="LICENSE">MIT</a>
</p>
