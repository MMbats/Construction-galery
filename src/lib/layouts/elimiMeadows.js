// Nazarene – Elimi Meadows estate plan, traced from the developer's site layout drawing.
// Units are the drawing's pixels (about 0.5 m each); the drawing is a sales plan, not a survey,
// so positions are close but not exact. Plot n here = houses.unit_number n in the database.

const TOP = [100, 146, 192, 238, 284, 330] // row edges of the blocks north of the cross road
const BOT = [362, 410, 458, 505, 552] // row edges of the blocks south of it
const WEST = Array.from({ length: 11 }, (_, i) => 100 + i * 45.5) // the long west strip (61–70)

// A column of plots: x from/to, row edges, and the plot numbers top to bottom.
function column(x0, x1, edges, numbers, from = 0) {
  return numbers.map((n, i) => ({ n, x: x0, y: edges[from + i], w: x1 - x0, h: edges[from + i + 1] - edges[from + i] }))
}

const plots = [
  ...column(30, 125, WEST, [61, 62, 63, 64, 65, 66, 67, 68, 69, 70]),
  ...column(150, 247, TOP, [60, 59, 58, 57, 56]),
  ...column(247, 345, TOP, [43, 44, 45, 46, 47]),
  ...column(150, 247, BOT, [55, 54, 53, 52]),
  ...column(247, 345, BOT, [48, 49, 50, 51]),
  ...column(370, 465, TOP, [42, 41, 40, 39, 38]),
  ...column(512, 610, TOP, [35, 36, 37], 2),
  ...column(610, 730, TOP, [34, 33, 32], 2),
  ...column(730, 830, TOP, [1, 2, 3, 4, 5]),
  ...column(627, 727, BOT, [31, 30, 29, 28]),
  ...column(727, 830, BOT, [6, 7, 8, 9]),
  ...column(850, 948, TOP, [18, 17, 16, 15, 14]),
  ...column(948, 1045, TOP, [19, 20, 21, 22, 23]),
  ...column(850, 948, BOT, [13, 12, 11, 10]),
  ...column(948, 1045, BOT, [24, 25, 26, 27]),
]

export const elimiMeadows = {
  key: 'elimi-meadows',
  title: 'Nazarene – Elimi Meadows',
  bounds: { x: 20, y: 60, w: 1035, h: 520 },
  plots,
  special: { 42: 'Elysian H2O plot' },
  roads: [
    { x: 20, y: 64, w: 1035, h: 28 }, // public road along the north boundary
    { x: 20, y: 554, w: 1035, h: 20 }, // south road
    { x: 125, y: 92, w: 25, h: 462 },
    { x: 345, y: 92, w: 25, h: 462 },
    { x: 465, y: 92, w: 32, h: 462 }, // 40 ft road from the main gate
    { x: 605, y: 330, w: 22, h: 224 },
    { x: 830, y: 92, w: 20, h: 462 },
    { x: 125, y: 330, w: 920, h: 32 }, // 9 m / 30 ft cross road
  ],
  amenities: [
    { label: 'Contractors yard', x: 512, y: 96, w: 218, h: 96, kind: 'yard' },
    { label: 'Kindergarten', x: 370, y: 364, w: 95, h: 186, kind: 'park' },
    { label: 'Club house', x: 497, y: 364, w: 108, h: 186, kind: 'park' },
  ],
  gate: { x: 481, y: 92, label: 'Main gate' },
  roundabout: { x: 481, y: 346, r: 16 },
}
