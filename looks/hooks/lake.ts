import { abs, buffer, clamp, composer, cos, dt, first, floor, fract, int, max, min, mod, picture, pointer, pointerCount, pointers, scene, shader, shapes, signed, sin, size, smoothstep, sqrt, step, table, time, values, vec2, vec4 } from 'claude-code/shader'
import type { Buffer, vec2 as Vec2, vec4 as Vec4 } from 'claude-code/shader'

// What the mod sets. Night and dawn are the hour. Mood is what Claude is up to: -1 done, 0 quiet,
// 1 at work, 2 failed. Fill is the context window, limit the five-hour one, work the lamps lit by
// this turn's calls. Edits counts up, a fish for each. Flags packs the boats (0 to 5), the feast
// (times 8: 0 none, 1 fireworks, 2 birthday), the lights in the sky (times 32) and the New Year's
// garland (times 64).
const now = values({ night: [0, 1], dawn: [0, 1], mood: [-1, 2], fill: [0, 1], limit: [0, 1], work: [0, 10], edits: [0, 1023], flags: [0, 1023] })

// Digits 0 to 9, a percent sign and a blank, three by five, a bit a pixel.
const glyphs = table([31599, 29850, 29671, 31207, 18925, 31183, 31695, 9511, 31727, 31215, 21157, 0], 'int')

// The sprites' rows, two bits a pixel: nothing, or one of three inks.
const rows = table([257, 16778239, 67109819, 83886421, 16777204, 5592400, 5592400, 4456720, 4456720, 67109121, 16778239, 16778171, 16777557, 16777204, 5592400, 5592400, 16843012, 67175428, 257, 1023, 955, 341, 4084, 13652, 54612, 218452, 87108, 257, 1023, 955, 341, 4084, 210260, 120148, 87380, 21572, 0, 1040, 1040372, 3495933, 30758229, 5592404, 1040, 1040372, 3495933, 30758229, 22369621, 5592404, 1360, 1434, 5456, 5440, 8000, 8000, 24384, 21824, 20480, 20480, 20480, 20480, 16384, 192, 960, 16128, 87386, 1398016, 5120, 0, 0, 0, 87386, 1398016, 16128, 960, 192, 61500, 224475, 87381, 32756, 87381, 81925, 201326657, 1006633029, 1056964693, 520095065, 524637526, 22369616, 5592400, 4456720, 4456720, 805306433, 1006633029, 1006633045, 1056965977, 524637526, 22369616, 5592400, 16843780, 16843780, 4097, 5461, 8061, 7789, 5525, 6133, 6133, 1364, 4097, 5461, 5461, 8061, 5525, 6133, 6133, 1364, 1024, 9472, 44352, 175440, 2795861, 698708, 174416, 1008, 1364, 5525, 5797, 5797, 5525, 1364, 1008, 192, 1300, 5465, 5461, 1364, 336, 64, 1345, 30037, 2645, 1345, 21, 4, 21, 89478484, 429545817, 429496937, 442128793, 425302361, 379165017, 89478484, 320, 64, 22369620, 93693529, 107373977, 111519081, 107373977, 107325017, 22369620, 320, 64, 5592404, 26843545, 26843545, 27616677, 26581397, 23697769, 5592404, 320, 64], 'int')

const inks = table([[30, 25, 36], [244, 200, 78], [92, 82, 104], [142, 168, 178], [34, 26, 38], [104, 124, 140], [88, 150, 72], [26, 24, 30], [206, 222, 138], [236, 242, 255], [232, 92, 84], [164, 206, 255], [112, 84, 74], [255, 208, 88], [168, 136, 112], [244, 238, 228], [190, 188, 198], [255, 206, 112], [246, 134, 58], [255, 220, 130], [110, 42, 32], [234, 78, 96], [255, 170, 180], [234, 78, 96], [236, 128, 78], [250, 240, 226], [34, 26, 38], [248, 243, 232], [44, 36, 48], [200, 190, 180]])

// The garland's lights: x, y times 512, color times 262144.
const lamps = table([569135, 827704, 303919, 55603, 56629, 840508, 42286, 825116, 303903, 57390, 578085, 54312, 54788, 55298, 318483, 834051, 832518, 307730, 65246, 65258, 65270, 65282, 65294, 56546, 56558, 56570, 56582, 48358, 48370, 48382, 44342, 304955, 833335, 579386, 843578, 842550, 566554, 304925, 301345, 577568, 53792, 583216, 578569, 841224, 580615, 306701, 306706, 44050, 327394, 327406, 327418, 327430, 318694, 318706, 318718, 318730, 310506, 310518, 310530, 306489, 829233, 568124, 319802, 581426, 839995, 40731, 826142, 38701, 55322, 580634, 58920, 319500, 315399, 58380, 311834, 835611, 572424, 589542, 589554, 589566, 589578, 580842, 580854, 580866, 572654, 572666, 572678, 296228, 295716, 296227, 296229], 'int')

const hash = (n: number) => fract(sin(n * 12.9898) * 4375.5453)

// Even, cheap and steady: where the i-th of a few things goes.
const spread = (n: number) => fract(n * 0.618034 + fract(n * n * 0.1371))

// Where a point of the scene, 320 by 200 and cropped to the window as the Svg is, lands on the target.
const onScreen = (x: number, y: number) => {
  const scale = max(size.x / 320, size.y / 200)
  return vec2(((x - 160) * scale * 2) / size.x, ((100 - y) * scale * 2) / size.y)
}

const busyOf = () => clamp(1 - abs(now.mood - 1), 0, 1)
const doneOf = () => clamp(0 - now.mood, 0, 1)
const rainOf = () => clamp(now.mood - 1, 0, 1)

// Where the lantern chain hangs: right of the prompt box, left of it where there is no room there.
// Its x, the first row in sight, and whether there is room at all.
const chainOf = () => {
  const scale = max(size.x / 320, size.y / 200)
  const room = ((1 - composer.z) * size.x) / scale
  const roomLeft = (composer.x * size.x) / scale
  const right = step(22, room)
  const atRight = (composer.z * size.x) / scale + min(room * 0.5, 24)
  const atLeft = roomLeft - min(roomLeft * 0.5, 24)
  const spot = atLeft + (atRight - atLeft) * right
  return vec4(floor(spot - size.x / 2 / scale + 160), floor(100 - size.y / 2 / scale), max(right, step(22, roomLeft)) * step(0.01, composer.z), 0)
}

// What the scene remembers, a texel a subject. Timers count down to nothing, so a lost memory is a quiet one.
// 0: edits seen, the fish's time left, its turn, last frame's flags. 1: flags, boats, sky lights, feast.
// 2: cat, frog, fox, bird. 3: lamp, chain, owl. 4: where the cat is, which way. 5 and 6: who was found. 7: dusk, night, busy.
const memory: Buffer = buffer({ size: [8, 1], float: 16, filter: 'nearest' }, p => {
  const slot = floor(p.cell.x + 0.5)
  const was = memory.at(p.cell)
  const scale = max(size.x / 320, size.y / 200)
  const press = (left: number, top: number, right: number, bottom: number) => {
    let hit = 0
    for (const q of pointers) {
      const x = (q.at.x - size.x / 2) / scale + 160
      const y = (size.y / 2 - q.at.y) / scale + 100
      hit = max(hit, q.down * step(q.age, 0) * (1 - q.over) * step(left, x) * step(x, right) * step(top, y) * step(y, bottom))
    }
    return hit
  }
  // Starts a timer on a press, unless it runs; else counts it down.
  const tick = (left: number, hit: number, long: number) => (hit > 0.5 && left < 0.01 ? long : max(0, left - dt))

  if (slot < 0.5) {
    let seen = was.x
    let left = max(0, was.y - dt)
    let turn = was.z
    if (first) {
      seen = floor(now.edits + 0.5)
      left = 0
    }
    if (abs(now.edits - seen) > 0.6) {
      seen = floor(now.edits + 0.5)
      left = 2.6
      turn = mod(turn + 1, 64)
    }
    return vec4(seen, left, turn, now.flags)
  }
  if (slot < 1.5) {
    // The app eases a value: the flags are read only when they stand still.
    const before = memory.at(vec2(0, 0)).w
    const flags = first || abs(now.flags - before) < 0.02 ? floor(now.flags + 0.5) : was.x
    const boats = first ? mod(flags, 8) : was.y + clamp(mod(flags, 8) - was.y, dt * -0.7, dt * 0.7)
    const lights = max(mod(floor(flags / 32), 2), step(0.01, memory.at(vec2(6, 0)).y))
    const sky = was.z + clamp(lights - was.z, dt * -0.25, dt * 0.25)
    return vec4(flags, boats, sky, mod(floor(flags / 8), 4))
  }
  const cat = memory.at(vec2(4, 0)).x
  if (slot < 2.5) {
    const bird = press(305 - 11, 35 - 14, 305 + 11, 35 + 7)
    return vec4(tick(was.x, press(cat - 4, 130, cat + 18, 148), 2.6), tick(was.y, press(10, 168, 34, 186), 2.2), tick(was.z, press(46, 80, 112, 157), 8), tick(was.w, bird, 9))
  }
  if (slot < 3.5) {
    const chain = chainOf()
    const lamp = max(press(260, 112, 281, 147), press(128, 116, 152, 149))
    return vec4(tick(was.x, lamp, 4), tick(was.y, press(chain.x - 9, chain.y, chain.x + 9, chain.y + 108) * chain.z, 5), tick(was.z, press(18, 110, 33, 125) * step(0.5, memory.at(vec2(7, 0)).y), 2.6), 0)
  }
  if (slot < 4.5) {
    const going = step(0.5, busyOf()) * step(memory.at(vec2(2, 0)).x, 0.01)
    let way = was.y > 0 ? 1 : -1
    let x = first ? 18 : was.x
    x += way * going * dt * 5
    if (x > 22) {
      x = 22
      way = -1
    }
    if (x < 1) {
      x = 1
      way = 1
    }
    return vec4(x, way, 0, 0)
  }
  // The secret: cat, frog, fox, bird and lamp, all found within two minutes.
  const found = memory.at(vec2(5, 0))
  const found2 = memory.at(vec2(6, 0))
  const all = step(0.01, found.x) * step(0.01, found.y) * step(0.01, found.z) * step(0.01, found.w) * step(0.01, found2.x)
  const now2 = memory.at(vec2(2, 0))
  if (slot < 5.5) {
    const keep = (left: number, live: number) => (all > 0.5 ? 0 : live > 0.01 ? 120 : max(0, left - dt))
    return vec4(keep(was.x, now2.x), keep(was.y, now2.y), keep(was.z, now2.z), keep(was.w, now2.w))
  }
  if (slot < 6.5) {
    const lamp = memory.at(vec2(3, 0)).x
    return vec4(all > 0.5 ? 0 : lamp > 0.01 ? 120 : max(0, was.x - dt), all > 0.5 ? 600 : max(0, was.y - dt), 0, 0)
  }
  // The scene is bright by day and dim at sunset: four spots of sky say which, so one petal can't.
  let sky = 0
  for (const u of [0.36, 0.42, 0.6, 0.66]) {
    const s = scene.sample(vec2(u, 0.72))
    sky += (s.r * 0.3 + s.g * 0.59 + s.b * 0.11) / 4
  }
  const dusk = 1 - smoothstep(0.76, 0.84, sky)
  return vec4(dusk, now.night * dusk, busyOf(), 0)
})

// Over the whole scene, on its own pixel grid: the hour, the sun or moon and how much of the limit is left, stars, rain.
const air = picture(p => {
  const scale = max(size.x / 320, size.y / 200)
  const x = (p.point.x - size.x / 2) / scale + 160
  const y = (size.y / 2 - p.point.y) / scale + 100
  const gx = floor(x)
  const gy = floor(y)
  const c = scene.sample(p.uv)
  const state = memory.at(vec2(7, 0))
  const dusk = state.x
  const night = state.y

  let r = 0
  let g = 0
  let b = 0
  let a = 0
  const put = (red: number, green: number, blue: number, alpha: number) => {
    r = r * (1 - alpha) + red * alpha
    g = g * (1 - alpha) + green * alpha
    b = b * (1 - alpha) + blue * alpha
    a = a * (1 - alpha) + alpha
  }

  // Morning: a warm band over the hills.
  put(1, 0.78, 0.68, now.dawn * (1 - dusk) * 0.3 * (floor(clamp(1 - abs(gy - 112) / 90, 0, 1) * 6) / 6))

  // The sun's own pixels: what is drawn before it, a branch or a cloud, stays so.
  const ox = (gx - 36) / 13.4
  const oy = (gy - 54) / 13.4
  const far = ox * ox + oy * oy
  const low = step(0.95, c.r) * step(0.6, c.g) * step(c.g, 0.74) * step(0.34, c.b) * step(c.b, 0.52)
  const high = step(0.9, c.r) * step(c.r, 0.98) * step(0.57, c.g) * step(c.g, 0.68) * step(0.54, c.b) * step(c.b, 0.67)
  const sun = step(far, 1.06) * clamp(low * dusk + high * (1 - dusk), 0, 1)

  // Night: a blue veil, and the sun turns into a moon.
  put(0.04, 0.06, 0.2, night * 0.68 * (1 - sun))
  put(0.84, 0.86, 0.84, night * sun)

  // The limit: full when it is fresh, a thin sickle when it is nearly spent.
  const edge = sqrt(max(0, 1 - oy * oy)) * (1 - 2 * now.limit)
  const spent = sun * (1 - step(ox, edge))
  const rim = step(0.8, far)
  put(0.93 - 0.31 * dusk - 0.42 * night, 0.87 - 0.4 * dusk - 0.26 * night, 0.86 - 0.39 * dusk - 0.14 * night, spent * (0.94 - 0.34 * rim))

  // Stars, where the sky is open.
  const open = step(0.67, c.r) * step(c.r, 0.86) * step(gy, 96) * (1 - sun)
  const h = hash(gx * 1.71 + gy * 57.31)
  put(0.96, 0.94, 0.86, night * open * step(0.9965, h) * (0.55 + 0.3 * sin(time * 0.6 + gx)))

  // Rain when a turn ends in an error: slow, sparse drops, a column at a time.
  const rain = rainOf()
  put(0.1, 0.11, 0.18, rain * 0.26)
  const slant = floor(x + y * 0.18)
  const column = floor(slant / 3)
  const k = hash(column + 5)
  const fall = fract(time / (1.5 + k) + k * 97) * 250 - 20
  put(0.82, 0.87, 0.96, rain * step(abs(slant - column * 3 - 1), 0.1) * step(0, fall - y) * step(fall - y, 7) * step(k, 0.6) * 0.4)

  return vec4(r, g, b, a)
})

// Lights in the sky, behind all that stands before it.
const lights = shapes(
  { count: 4, cover: 1, draw: 'strip' },
  vertex => {
    const cx = mod(vertex, 2)
    const cy = floor(vertex / 2)
    const shown = memory.at(vec2(1, 0)).z
    if (shown < 0.01) {
      return { hide: true }
    }
    return { at: onScreen(cx * 320, cy * 108), a: vec4(cx * 320, cy * 108, shown, memory.at(vec2(7, 0)).x) }
  },
  spot => {
    const gx = floor(spot.a.x)
    const gy = floor(spot.a.y)
    const c = scene.sample(spot.uv)
    const dim = step(0.67, c.r) * step(c.r, 0.86)
    const bright = step(0.93, c.r) * step(0.92, c.g) * step(0.9, c.b)
    const open = dim * spot.a.w + bright * (1 - spot.a.w)
    let r = 0
    let g = 0
    let b = 0
    for (let i = 0; i < 3; i++) {
      const base = 44 + i * 17 + 9 * sin(gx * 0.021 + time * 0.11 + i * 2.1) + 5 * sin(gx * 0.057 - time * 0.17 + i)
      const up = base - gy
      const tall = 30 + 8 * sin(gx * 0.031 + time * 0.2 + i * 4)
      const ray = 0.62 + 0.38 * sin(gx * 0.83 + 3 * sin(time * 0.19 + i * 2 + gx * 0.02))
      const body = up > 0 ? clamp(1 - up / tall, 0, 1) : clamp(1 + up / 5, 0, 1)
      const glow = floor(body * body * ray * 7 + 0.4) / 7
      const tint = clamp(up / tall, 0, 1)
      r += glow * (0.18 + 0.5 * tint)
      g += glow * (0.92 - 0.5 * tint)
      b += glow * (0.6 + 0.35 * tint)
    }
    const most = max(r, max(g, b))
    const alpha = min(most, 1) * 0.62 * open * spot.a.z
    const scaleDown = most > 0.001 ? 1 / most : 0
    return vec4(r * scaleDown * alpha, g * scaleDown * alpha, b * scaleDown * alpha, alpha)
  },
)

// Glitter on the water under the sun or the moon, and a falling star at night: small quads, each with its own light.
const sparks = shapes(
  { count: 4, instances: 60, cover: 0.02, draw: 'strip' },
  (vertex, instance) => {
    const cx = mod(vertex, 2)
    const cy = floor(vertex / 2)
    const state = memory.at(vec2(7, 0))
    let x = 0
    let y = 0
    let w = 1
    let alpha = 0
    if (instance < 46) {
      const line = floor(hash(instance + 3) * 44)
      const shine = hash(instance + 91)
      y = 155 + line
      w = 2 + floor(shine * 4)
      x = floor(36 + (hash(instance + 17) - 0.5) * (12 + line * 0.7) - w / 2)
      alpha = clamp(sin(time * 0.7 + shine * 40) - 0.25, 0, 1) * 0.6 * state.x
    } else {
      const i = instance - 46
      const fallen = floor(time / 29)
      const t = time - fallen * 29
      const left = mod(fallen, 2) < 0.5
      x = floor((left ? 2 : 258) + spread(fallen + 4) * 14 + t * 34 - i)
      y = floor(20 + spread(fallen + 11) * 26 + t * 15.5 - i * 0.457)
      alpha = state.y * step(t, 1.5) * (1 - i / 14) * 0.85
    }
    if (alpha < 0.01) {
      return { hide: true }
    }
    return { at: onScreen(x + cx * w, y + cy), a: vec4(alpha, state.y, 0, 0) }
  },
  spot => vec4(spot.a.x, (0.9 + 0.05 * spot.a.y) * spot.a.x, (0.72 + 0.2 * spot.a.y) * spot.a.x, spot.a.x),
)

// The pagoda's windows and the lamps on the path: one more for each call of the turn, all when it is over.
const panes = shapes(
  { count: 4, instances: 20, cover: 0.02, draw: 'strip' },
  (vertex, instance) => {
    const cx = mod(vertex, 2)
    const cy = floor(vertex / 2)
    const state = memory.at(vec2(7, 0))
    const i = instance < 10 ? instance : instance - 10
    const on = clamp(now.work - i, 0, 1)
    let x = 263 + 5 * i
    let y = 146
    let w = 1
    let h = 1
    let alpha = on
    if (instance < 10) {
      w = 2
      h = i < 4 ? 8 : 4
      x = i < 4 ? 233 + 8 * i : i < 7 ? 236 + 7 * (i - 4) : 239 + 5 * (i - 7)
      y = i < 4 ? 127 : i < 7 ? 110 : 94
      alpha = on + (1 - on) * state.x * 0.85
    }
    if (alpha < 0.01) {
      return { hide: true }
    }
    return { at: onScreen(x + cx * w, y + cy * h), a: vec4(0.3 + 0.7 * on, 0.22 + 0.63 * on, 0.26 + 0.28 * on, alpha) }
  },
  spot => vec4(spot.a.x * spot.a.w, spot.a.y * spot.a.w, spot.a.z * spot.a.w, spot.a.w),
)

// Soft light in whole pixels: the lanterns, the pagoda, the path, the boats' lamps, the fox.
const halos = shapes(
  { count: 4, instances: 19, cover: 0.5, draw: 'strip' },
  (vertex, instance) => {
    const cx = mod(vertex, 2) * 2 - 1
    const cy = floor(vertex / 2) * 2 - 1
    const state = memory.at(vec2(7, 0))
    const lamp = memory.at(vec2(3, 0)).x
    const flare = clamp(lamp / 4, 0, 1) * (0.75 + 0.25 * sin(time * 5))
    const breath = 0.85 + 0.15 * sin(time * 0.8)
    let x = 139.5
    let y = 131
    let reach = 22
    let r = 1
    let g = 0.72
    let b = 0.36
    let alpha = 0.42 * max(state.z, state.y * 0.5) * breath + flare * 0.4
    if (instance > 0.5 && instance < 1.5) {
      x = 246
      y = 114
      reach = 36
      alpha = 0.34 * max(state.z, state.y * 0.6) * (now.work / 10)
    } else if (instance > 1.5 && instance < 2.5) {
      x = 270.5
      y = 128
      reach = 20 + flare * 12
      alpha = 0.42 * max(state.z, max(state.y * 0.6, state.x * 0.2)) * breath + flare * 0.5
    } else if (instance > 2.5 && instance < 3.5) {
      const f = 1 - memory.at(vec2(2, 0)).z / 8
      x = floor(64 - f * 56) + 7
      y = 147
      reach = 18
      r = 0.5
      g = 0.74
      b = 1
      alpha = 0.5 * smoothstep(0, 0.12, f) * (1 - smoothstep(0.84, 1, f)) * step(f, 0.999)
    } else if (instance > 3.5 && instance < 8.5) {
      const i = instance - 4
      const shown = clamp(memory.at(vec2(1, 0)).y - i, 0, 1)
      const pair = floor(i / 2)
      const right = mod(i, 2) < 0.5
      x = floor(right ? 268 + pair * 16 + (1 - shown) * 40 : 2 + pair * 38 - (1 - shown) * 60) + 5.5
      y = 160 + mod(i * 7, 3) * 8 + floor(sin(time * 1.2 + i * 1.9) * 0.8 + 0.5) + 3
      reach = 10
      alpha = 0.5 * shown
    } else if (instance > 8.5) {
      const i = instance - 9
      x = 263.5 + 5 * i
      y = 146.5
      reach = 5
      alpha = 0.3 * clamp(now.work - i, 0, 1) * max(state.x * 0.8, 0.2)
    }
    if (alpha < 0.01) {
      return { hide: true }
    }
    return { at: onScreen(x + cx * reach, y + cy * reach), a: vec4(cx * reach, cy * reach, reach, alpha), b: vec4(r, g, b, 0) }
  },
  spot => {
    const ex = floor(spot.a.x) + 0.5
    const ey = floor(spot.a.y) + 0.5
    const near = clamp(1 - sqrt(ex * ex + ey * ey) / spot.a.z, 0, 1)
    const alpha = (floor(near * near * 6 + 0.5) / 6) * spot.a.w
    return vec4(spot.b.x * alpha, spot.b.y * alpha, spot.b.z * alpha, alpha)
  },
)

// Rings on the water: where a fish or the frog leaves and lands, and where the person clicks.
const rings = shapes(
  { count: 4, instances: 10, cover: 0.15, draw: 'strip' },
  (vertex, instance) => {
    const cx = mod(vertex, 2) * 2 - 1
    const cy = floor(vertex / 2) * 2 - 1
    let x = 0
    let y = 0
    let age = -1
    let speed = 9
    let power = 0.5
    if (instance < 1.5) {
      const m = memory.at(vec2(0, 0))
      const right = mod(m.z, 2) < 0.5
      x = floor(right ? 268 + spread(m.z + 2) * 30 : 42 + spread(m.z + 2) * 8) + instance * 10
      y = 164 + floor(spread(m.z + 9) * 14)
      age = m.y > 0.01 ? 2.6 - m.y - instance : -1
    } else if (instance < 3.5) {
      const leap = floor(time / 17)
      x = 50 + floor(spread(leap + 2) * 210) + (instance - 2) * 10
      y = 164 + floor(spread(leap + 9) * 20)
      age = time - leap * 17 - (instance - 2)
    } else if (instance < 5.5) {
      const left = memory.at(vec2(2, 0)).y
      x = 21
      y = 181
      age = left > 0.01 ? 2.2 - left - (instance - 4) * 1.1 : -1
      speed = 11
    } else if (instance - 6 < pointerCount) {
      const q = pointer(instance - 6)
      const scale = max(size.x / 320, size.y / 200)
      x = (q.at.x - size.x / 2) / scale + 160
      y = (size.y / 2 - q.at.y) / scale + 100
      age = q.down > 0.5 && q.over < 0.5 && y > 152 ? q.age : -1
      speed = 22
      power = 0.6
    }
    if (age < 0 || age > 1.4) {
      return { hide: true }
    }
    const reach = 4 + age * speed
    return { at: onScreen(x + cx * reach, y + (cy * reach) / 2.4), a: vec4(cx * reach, (cy * reach) / 2.4, 1 + age * speed, power * clamp(1 - age * 0.72, 0, 1)), b: vec4(y, 0, 0, 0) }
  },
  spot => {
    const ex = floor(spot.a.x) + 0.5
    const ey = (floor(spot.a.y) + 0.5) * 2.4
    const on = step(abs(sqrt(ex * ex + ey * ey) - spot.a.z), 1.2) * step(152, spot.b.x + spot.a.y) * spot.a.w
    return vec4(on, on, on, on)
  },
)

// Fireflies while Claude works, most of them by the window's edges.
const flies = shapes(
  { count: 4, instances: 12, cover: 0.02, draw: 'strip' },
  (vertex, instance) => {
    const cx = mod(vertex, 2) * 3
    const cy = floor(vertex / 2) * 3
    const busy = memory.at(vec2(7, 0)).z
    const side = mod(instance, 3)
    const home = side < 0.5 ? 4 + spread(instance + 1) * 50 : side < 1.5 ? 264 + spread(instance + 1) * 50 : 60 + spread(instance + 1) * 200
    const x = floor(home + 8 * sin(time * 0.23 + instance * 2.1))
    const y = floor(108 + spread(instance + 41) * 62 + 6 * sin(time * 0.31 + instance * 1.3))
    const alpha = busy * (0.55 + 0.45 * sin(time * 1.1 + instance * 1.7))
    if (alpha < 0.01) {
      return { hide: true }
    }
    return { at: onScreen(x + cx, y + cy), a: vec4(cx, cy, alpha, 0) }
  },
  spot => {
    const ex = abs(floor(spot.a.x) - 1)
    const ey = abs(floor(spot.a.y) - 1)
    const alpha = spot.a.z * (step(ex + ey, 0.5) + step(0.5, ex + ey) * step(ex + ey, 1.5) * 0.4)
    return vec4(alpha, 0.86 * alpha, 0.42 * alpha, alpha)
  },
)

// Everyone who lives here. One quad each: where its rows begin, its inks, how it is lit.
const folk = shapes(
  { count: 4, instances: 30, cover: 0.12, draw: 'strip' },
  (vertex, instance) => {
    const cx = mod(vertex, 2)
    const cy = floor(vertex / 2)
    const state = memory.at(vec2(7, 0))
    const taps = memory.at(vec2(2, 0))
    const taps2 = memory.at(vec2(3, 0))
    const cat = memory.at(vec2(4, 0))
    const night = state.y
    const busy = step(0.5, state.z)
    const petted = step(0.01, taps.x)
    const asleep = (1 - busy) * (1 - petted) * max(step(0.5, night), step(0.55, fract(time / 90)))
    const catX = floor(cat.x)
    let x = 0
    let y = 0
    let w = 1
    let h = 1
    let row = 0
    let ink = 0
    let alpha = 1
    let flip = 0
    // 1 is lit by the hour, 0 by itself.
    let lit = 1

    if (instance < 0.5) {
      const stepNow = mod(floor(time * 4), 2)
      const slow = mod(floor(time / 1.4), 2)
      ink = 0
      x = catX
      flip = cat.y > 0 ? 1 : 0
      if (asleep > 0.5) {
        row = 36 + slow * 6
        w = 13
        h = 6
      } else if (busy > 0.5 && petted < 0.5) {
        row = 0 + stepNow * 9
        w = 14
        h = 9
      } else {
        row = 18 + slow * 9
        w = 9
        h = 9
        x = catX + 2
      }
      y = 146 - h
      lit = 0.3
    } else if (instance < 1.5) {
      row = 144
      ink = 27
      w = 15
      h = 9
      x = catX + 6
      y = 127
      alpha = petted
      lit = 0
    } else if (instance < 3.5) {
      const k = instance - 2
      const p = 1 - taps.x / 2.6
      row = 131
      ink = 21
      w = 7
      h = 6
      x = floor(catX - 2 + k * 14 + 2 * sin(p * 9 + k * 2))
      y = floor(133 - p * 22 - k * 4)
      alpha = petted * clamp((1 - p) * 2, 0, 1)
      lit = 0
    } else if (instance < 4.5) {
      const lap = mod(time, 83) - 74
      const f = taps.w > 0.01 ? 1 - taps.w / 9 : lap > 0 ? lap / 9 : 0
      const flap = mod(floor(time * 5), 2)
      ink = 3
      x = 305 - 3
      y = 35 - 9 - step(fract(time / 9), 0.02)
      row = 48
      w = 8
      h = 13
      if (f > 0) {
        row = 61 + flap * 7
        w = 11
        h = 7
        const out = clamp(f / 0.4, 0, 1)
        const back = clamp((f - 0.62) / 0.38, 0, 1)
        flip = f < 0.5 ? 0 : 1
        x = floor(f < 0.5 ? 305 - 4 - out * out * 64 : 305 - 4 - (1 - back) * 60)
        y = floor(f < 0.5 ? 35 - 8 + sin(out * 3.14159) * 16 - out * out * 40 : 35 - 8 - (1 - back) * (1 - back) * 34)
        alpha = f > 0.4 && f < 0.62 ? 0 : 1
      }
    } else if (instance < 5.5) {
      const own = mod(time, 37)
      const j = taps.y > 0.01 ? clamp((2.2 - taps.y) / 1.1, 0, 1) : own < 0.8 ? own / 0.8 : 0
      row = 75
      ink = 6
      w = 9
      h = 6
      x = 17
      y = floor(173 - sin(j * 3.14159) * (taps.y > 0.01 ? 13 : 5))
    } else if (instance < 6.5) {
      row = 153
      ink = 27
      w = 14
      h = 9
      x = 24
      y = 162
      alpha = step(0.01, taps.y) * step(taps.y, 1.2)
      lit = 0
    } else if (instance < 7.5) {
      const f = 1 - taps.z / 8
      row = 81 + mod(floor(time * 4), 2) * 9
      ink = 9
      w = 15
      h = 9
      x = floor(64 - f * 56)
      y = 143
      alpha = smoothstep(0, 0.12, f) * (1 - smoothstep(0.84, 1, f)) * step(f, 0.999) * 0.92
      lit = 0
    } else if (instance < 8.5) {
      const shut = step(fract(time / 5.3), 0.04)
      row = 99 + shut * 8
      ink = 12
      w = 7
      h = 8
      x = 22
      y = 114 - (taps2.z > 0.01 ? mod(floor(time * 3), 2) : 0)
      alpha = night
      lit = 0.35
    } else if (instance < 9.5) {
      row = 162
      ink = 27
      w = 13
      h = 9
      x = 27
      y = 103
      alpha = step(0.01, taps2.z) * night
      lit = 0
    } else if (instance < 11.5) {
      const own = instance > 10.5
      const m = memory.at(vec2(0, 0))
      const leap = floor(time / 17)
      const t = own ? time - leap * 17 : m.y > 0.01 ? 2.6 - m.y : 9
      const right = mod(m.z, 2) < 0.5
      const fromX = own ? 50 + floor(spread(leap + 2) * 210) : floor(right ? 268 + spread(m.z + 2) * 30 : 42 + spread(m.z + 2) * 8)
      const fromY = own ? 164 + floor(spread(leap + 9) * 20) : 164 + floor(spread(m.z + 9) * 14)
      row = 137
      ink = 24
      w = 8
      h = 4
      x = floor(fromX + t * 10 - 4)
      y = floor(fromY - 2 - sin(clamp(t, 0, 1) * 3.14159) * 13)
      alpha = step(t, 1)
      lit = 0.6
    } else if (instance < 16.5) {
      const i = instance - 12
      const shown = clamp(memory.at(vec2(1, 0)).y - i, 0, 1)
      const pair = floor(i / 2)
      const right = mod(i, 2) < 0.5
      row = 115
      ink = 15
      w = 11
      h = 7
      flip = right ? 0 : 1
      x = floor(right ? 268 + pair * 16 + (1 - shown) * 40 : 2 + pair * 38 - (1 - shown) * 60)
      y = 160 + mod(i * 7, 3) * 8 + floor(sin(time * 1.2 + i * 1.9) * 0.8 + 0.5)
      alpha = shown
      lit = 0.45
    } else if (instance < 23.5) {
      const i = instance - 17
      const t = fract(time / (24 + 8 * spread(i + 7)) + spread(i + 3))
      const party = memory.at(vec2(1, 0)).w > 1.5 ? 1 : 0
      const home = i < 1 ? 10 : i < 2 ? 30 : i < 3 ? 50 : i < 4 ? 150 : i < 5 ? 268 : i < 6 ? 288 : 308
      row = 122
      ink = 18
      w = 7
      h = 9
      x = floor(home + 7 * sin(time * 0.2 + i) - 3)
      y = floor(178 - t * 200)
      alpha = max(doneOf(), party) * smoothstep(0, 0.08, t) * (1 - smoothstep(0.82, 1, t))
      lit = 0
    } else if (instance < 26.5) {
      const t = fract(time / 4.5 + (instance - 24) / 3)
      row = 141
      ink = 27
      w = 3
      h = 3
      x = floor(catX - 2 - t * 5 + sin(t * 9))
      y = floor(137 - t * 14)
      alpha = asleep * (1 - t) * 0.85
      lit = 0.3
    } else {
      // Sparks off the stone lantern when it is touched.
      const i = instance - 27
      const t = fract(time * 0.8 + i * 0.37)
      row = 141
      ink = 18
      w = 1
      h = 1
      x = floor(270 + (spread(i + 3) - 0.5) * 12 + 3 * sin(t * 6 + i))
      y = floor(124 - t * 22)
      alpha = step(0.01, taps2.x) * (1 - t)
      lit = 0
    }
    if (alpha < 0.01) {
      return { hide: true }
    }
    return { at: onScreen(x + cx * w, y + cy * h), a: vec4(cx * w, cy * h, row, ink), b: vec4(alpha, flip * w, 1 - 0.5 * night * lit, 1 - 0.36 * night * lit) }
  },
  spot => {
    const along = floor(spot.a.x)
    const column = spot.b.y > 0.5 ? spot.b.y - 1 - along : along
    const bits = rows.at(floor(spot.a.z + 0.5) + floor(spot.a.y))
    const tone = signed(int(int(bits >> int(clamp(column, 0, 14) * 2 + 0.5)) & 3))
    const color = inks.at(floor(spot.a.w + 0.5) + max(tone - 1, 0))
    const alpha = tone > 0.5 ? spot.b.x : 0
    return vec4((color.x / 255) * spot.b.z * alpha, (color.y / 255) * spot.b.z * alpha, (color.z / 255) * spot.b.w * alpha, alpha)
  },
)

// The garland and the cake's candles, lit in the dark.
const garland = shapes(
  { count: 4, instances: 91 + 3, cover: 0.06, draw: 'strip' },
  (vertex, instance) => {
    const cx = mod(vertex, 2) * 5
    const cy = floor(vertex / 2) * 5
    const state = memory.at(vec2(1, 0))
    const night = memory.at(vec2(7, 0)).y
    const isCandle = instance > 91 - 0.5
    const packed = lamps.at(min(instance, 91 - 1))
    const x = isCandle ? 28 + 3 * (instance - 91) : signed(int(packed & 511))
    const y = isCandle ? 130 : signed(int(int(packed >> 9) & 511))
    const hue = isCandle ? 1 : signed(int(packed >> 18))
    const on = isCandle ? step(1.5, state.w) : mod(floor(state.x / 64), 2)
    const alpha = on * night * (0.62 + 0.38 * sin(time * 1.9 + instance * 2.4))
    if (alpha < 0.02) {
      return { hide: true }
    }
    const r = hue < 0.5 ? 1 : hue < 1.5 ? 1 : hue < 2.5 ? 0.55 : 1
    const g = hue < 0.5 ? 0.36 : hue < 1.5 ? 0.82 : hue < 2.5 ? 0.82 : 0.62
    const b = hue < 0.5 ? 0.32 : hue < 1.5 ? 0.38 : hue < 2.5 ? 1 : 0.78
    return { at: onScreen(x - 2 + cx, y - 2 + cy), a: vec4(cx, cy, alpha, 0), b: vec4(r, g, b, 0) }
  },
  spot => {
    const ex = abs(floor(spot.a.x) - 2)
    const ey = abs(floor(spot.a.y) - 2)
    const alpha = spot.a.z * (step(ex + ey, 0.5) + step(0.5, ex + ey) * step(ex + ey, 1.5) * 0.45 + step(1.5, ex + ey) * step(ex + ey, 2.5) * 0.14)
    return vec4(spot.b.x * alpha, spot.b.y * alpha, spot.b.z * alpha, alpha)
  },
)

// Feast days: fireworks over both edges of the window.
const fireworks = shapes(
  { count: 4, instances: 104, cover: 0.05, draw: 'strip' },
  (vertex, instance) => {
    const cx = mod(vertex, 2)
    const cy = floor(vertex / 2)
    const feast = memory.at(vec2(1, 0)).w
    const burst = floor(instance / 26)
    const i = instance - burst * 26
    const long = 4.2 + burst * 0.9
    const turn = floor(time / long + burst * 0.31)
    const t = fract(time / long + burst * 0.31)
    const seed = hash(turn * 7.3 + burst * 31.7)
    const other = hash(turn * 3.1 + burst * 17.9)
    const homeX = mod(turn + burst, 2) < 0.5 ? 10 + seed * 40 : 268 + seed * 42
    const homeY = 30 + other * 34
    let x = homeX
    let y = homeY
    let alpha = 0
    let s = 1
    if (t < 0.24) {
      // The rocket and its trail.
      const k = t / 0.24
      y = 150 - (150 - homeY) * (1 - (1 - k) * (1 - k)) + i * 1.5
      alpha = i < 6 ? (1 - i / 6) * 0.9 : 0
    } else {
      const k = (t - 0.24) / 0.76
      const angle = (i / 26) * 6.28319 + seed * 3
      const reach = (mod(i, 2) < 0.5 ? 25 : 16) * (1 - (1 - k) * (1 - k) * (1 - k))
      x = homeX + cos(angle) * reach
      y = homeY + sin(angle) * reach + k * k * 12
      alpha = (1 - k * k) * (0.85 + 0.15 * sin(time * 3 + i))
      s = k < 0.4 ? 2 : 1
    }
    alpha = alpha * step(0.5, feast)
    if (alpha < 0.02) {
      return { hide: true }
    }
    const hue = t < 0.24 ? 0 : floor(hash(turn + burst * 5.7) * 4)
    const r = hue < 0.5 ? 1 : hue < 1.5 ? 1 : hue < 2.5 ? 0.45 : 0.78
    const g = hue < 0.5 ? 0.82 : hue < 1.5 ? 0.45 : hue < 2.5 ? 0.85 : 0.6
    const b = hue < 0.5 ? 0.45 : hue < 1.5 ? 0.42 : hue < 2.5 ? 1 : 1
    return { at: onScreen(floor(x) + cx * s, floor(y) + cy * s), a: vec4(r, g, b, alpha) }
  },
  spot => vec4(spot.a.x * spot.a.w, spot.a.y * spot.a.w, spot.a.z * spot.a.w, spot.a.w),
)

// The context window: ten paper lanterns on a rope beside the chat, filled from the bottom, and a board.
const gauge = shapes(
  { count: 4, cover: 0.12, draw: 'strip' },
  vertex => {
    const cx = mod(vertex, 2)
    const cy = floor(vertex / 2)
    const chain = chainOf()
    if (chain.z < 0.5) {
      return { hide: true }
    }
    const pull = memory.at(vec2(3, 0)).y
    return { at: onScreen(chain.x - 16 + cx * 32, chain.y + cy * 107), a: vec4(cx * 32 - 16, cy * 107, pull, 0) }
  },
  spot => {
    let r = 0
    let g = 0
    let b = 0
    let a = 0
    const put = (red: number, green: number, blue: number, alpha: number) => {
      r = r * (1 - alpha) + red * alpha
      g = g * (1 - alpha) + green * alpha
      b = b * (1 - alpha) + blue * alpha
      a = a * (1 - alpha) + alpha
    }
    const ly = floor(spot.a.y)
    // It sways by itself, and swings when it is pulled.
    const pull = clamp(spot.a.z / 5, 0, 1)
    const swing = floor((sin(time * 0.5 - ly * 0.03) * clamp(ly / 70, 0, 1.2) + sin(time * 4) * pull * pull * (ly / 20)) + 0.5)
    const lx = floor(spot.a.x) - swing
    const wx = abs(lx)
    const row = floor((ly - 16) / 8)
    const inRow = ly - 16 - row * 8
    const onRope = step(16, ly) * step(ly, 95)
    const k = 9 - row
    const litUp = clamp(now.fill * 10 - k, 0, 1) * onRope
    const hot = step(8, k)
    const warm = step(6, k)
    const alarm = 1 - 0.25 * step(0.9, now.fill) * hot * (0.5 + 0.5 * sin(time * 2.2))
    put(0.2, 0.13, 0.12, step(wx, 0.1) * step(ly, 97))
    put(1, 0.62 - 0.3 * hot, 0.28, litUp * 0.4 * (floor(clamp(1 - wx / 9, 0, 1) * 5) / 5))
    const paper = onRope * step(wx, 3) * step(1, inRow) * step(inRow, 4)
    put(0.2, 0.16, 0.19, paper * 0.88)
    put(1 - 0.06 * warm - 0.04 * hot, 0.74 - 0.18 * warm - 0.3 * hot, 0.34 - 0.1 * warm, paper * litUp * alarm)
    put(1, 0.9 - 0.3 * hot, 0.58 - 0.15 * hot, onRope * step(wx, 1) * step(2, inRow) * step(inRow, 3) * litUp * alarm)
    put(0.16, 0.1, 0.11, onRope * step(wx, 1) * max(step(inRow, 0.1), step(abs(inRow - 5), 0.1)))
    const by = ly - 97
    const onBoard = step(wx, 9) * step(0, by) * step(by, 8)
    put(0.16, 0.1, 0.1, onBoard)
    put(0.46, 0.31, 0.22, onBoard * step(wx, 8) * step(1, by) * step(by, 7))
    const percent = floor(clamp(now.fill, 0, 1) * 100 + 0.5)
    const along = lx + 8 + step(percent, 99.5) * 2 + step(percent, 9.5) * 2
    const cell = floor(along / 4)
    const inCell = along - cell * 4
    const tens = floor(percent / 10)
    const digit = cell < 0.5 ? (percent > 99.5 ? 1 : 11) : cell < 1.5 ? (percent > 9.5 ? tens - 10 * floor(tens / 10) : 11) : cell < 2.5 ? percent - tens * 10 : 10
    const bit = int(clamp(by - 2, 0, 4) * 3 + clamp(inCell - 1, 0, 2))
    const glyph = glyphs.at(digit)
    const on = int(int(glyph >> bit) & 1)
    put(1, 0.93, 0.8, onBoard * step(2, by) * step(by, 6) * step(1, inCell) * step(0, cell) * step(cell, 3) * signed(on))
    return vec4(r, g, b, a)
  },
)

export default shader({ fps: 30, passes: [memory, air, lights, sparks, panes, halos, rings, flies, folk, garland, fireworks, gauge] })
