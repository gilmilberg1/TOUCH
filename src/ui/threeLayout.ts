import type { Player, Slot } from '../engine'
import type { Screen } from './session'

export type CameraPreset = 'player' | 'cinematic' | 'top'
export type GraphicsQuality = 'low' | 'medium' | 'high'
export type TableColor = 'emerald' | 'navy' | 'burgundy' | 'slate'

export type TableCard = {
  key: string
  id: number | null
  face: boolean
  back: Player | null
  position: [number, number, number]
  rotation: number
  slot?: Slot
  count?: number
  action?: 'draw'
}

export type DropZone = {
  slot: Slot
  key: string
  x: number
  z: number
  width: number
  depth: number
  occupied: boolean
}

export type TableLayout = {
  width: number
  depth: number
  cardWidth: number
  cardHeight: number
  top: number
  columnX: readonly [number, number]
  rowZ: readonly number[]
  foundationX: readonly number[]
  foundationZ: readonly [number, number]
  personalX: readonly [number, number, number]
  personalZ: readonly [number, number]
  cards: TableCard[]
  zones: DropZone[]
}

export function keyOf(slot: Slot) {
  return 'index' in slot ? `${slot.kind}-${slot.index}` : `${slot.kind}-${slot.player}`
}

export function tableLayout(view: Screen, aspect: number): TableLayout {
  const portrait = aspect < 0.82
  const compact = aspect < 1.2 && !portrait
  const dimensions = portrait
    ? {
        width: 16,
        depth: 25,
        cardWidth: 0.86,
        cardHeight: 1.204,
        columnX: [-6.1, 4] as const,
        rowZ: [-6.2, -2.05, 2.05, 6.2],
        foundationX: [-1.42, -0.473, 0.473, 1.42],
        foundationZ: [-0.74, 0.74] as const,
        personalX: [-1.35, 0, 1.35] as const,
        personalZ: [9.7, -9.7] as const,
      }
    : compact
      ? {
          width: 20,
          depth: 12.5,
          cardWidth: 0.9,
          cardHeight: 1.26,
          columnX: [-7.5, 4.9] as const,
          rowZ: [-2.7, -0.9, 0.9, 2.7],
          foundationX: [-1.5, -0.5, 0.5, 1.5],
          foundationZ: [-0.65, 0.65] as const,
          personalX: [-1.25, 0, 1.25] as const,
          personalZ: [4.6, -4.6] as const,
        }
      : {
          width: 24,
          depth: 16,
          cardWidth: 1.05,
          cardHeight: 1.47,
          columnX: [-8.5, 5.7] as const,
          rowZ: [-3.6, -1.2, 1.2, 3.6],
          foundationX: [-1.83, -0.61, 0.61, 1.83],
          foundationZ: [-0.72, 0.72] as const,
          personalX: [-1.5, 0, 1.5] as const,
          personalZ: [6.1, -6.1] as const,
        }
  const top = 1.02
  const cards: TableCard[] = []
  const zones: DropZone[] = []
  const { cardWidth, cardHeight } = dimensions
  const playerSlot = (kind: 'reserve' | 'waste', player: Player): Slot => ({ kind, player })

  for (let i = 0; i < view.position.tableau.length; i++) {
    const column = i < 4 ? 0 : 1
    const row = i % 4
    const x = dimensions.columnX[column]
    const z = dimensions.rowZ[row]
    const pile = view.position.tableau[i]
    const available = column === 0
      ? dimensions.foundationX[0] - cardWidth / 2 - x
      : dimensions.width / 2 - 0.65 - x - cardWidth / 2
    const step = pile.length > 1
      ? Math.min(cardWidth * 0.29, Math.max(cardWidth * 0.2, (available - cardWidth) / (pile.length - 1)))
      : 0
    const fanWidth = cardWidth + step * Math.max(0, pile.length - 1)
    const slot: Slot = { kind: 'tableau', index: i }
    zones.push({
      slot,
      key: keyOf(slot),
      x: x + fanWidth / 2 - cardWidth / 2,
      z,
      width: fanWidth + 0.2,
      depth: cardHeight + 0.25,
      occupied: pile.length > 0,
    })
    pile.forEach((id, index) => {
      const progress = pile.length > 1 ? index / (pile.length - 1) : 0
      cards.push({
        key: `card-${id}`,
        id,
        face: true,
        back: null,
        position: [
          x + step * index,
          top + 0.045 + index * 0.003,
          z + Math.sin(progress * Math.PI) * cardHeight * 0.035,
        ],
        rotation: (progress - 0.5) * 0.04,
        slot,
        count: pile.length - index,
      })
    })
  }

  for (let i = 0; i < view.position.foundations.length; i++) {
    const row = Math.floor(i / 4)
    const column = i % 4
    const x = dimensions.foundationX[column]
    const z = dimensions.foundationZ[row]
    const slot: Slot = { kind: 'foundation', index: i }
    zones.push({
      slot,
      key: keyOf(slot),
      x,
      z,
      width: cardWidth + 0.24,
      depth: cardHeight + 0.24,
      occupied: view.position.foundations[i].length > 0,
    })
    const id = view.position.foundations[i].at(-1)
    if (id !== undefined) {
      cards.push({
        key: `card-${id}`,
        id,
        face: true,
        back: null,
        position: [x, top + 0.045, z],
        rotation: 0,
        slot,
        count: 1,
      })
    }
  }

  for (const player of [0, 1] as const) {
    const piles = view.position.players[player]
    const z = dimensions.personalZ[player]
    const stockX = dimensions.personalX[0]
    const wasteX = dimensions.personalX[1]
    const reserveX = dimensions.personalX[2]
    if (piles.stockCount > 0) {
      cards.push({
        key: `stock-${player}`,
        id: null,
        face: false,
        back: player,
        position: [stockX, top + 0.045, z],
        rotation: 0,
        action: 'draw',
      })
    }
    if (piles.waste !== null) {
      const slot = playerSlot('waste', player)
      zones.push({
        slot,
        key: keyOf(slot),
        x: wasteX,
        z,
        width: cardWidth + 0.24,
        depth: cardHeight + 0.24,
        occupied: true,
      })
      cards.push({
        key: `card-${piles.waste}`,
        id: piles.waste,
        face: true,
        back: null,
        position: [wasteX, top + 0.045, z],
        rotation: 0,
        slot,
        count: 1,
      })
    } else {
      const slot = playerSlot('waste', player)
      zones.push({
        slot,
        key: keyOf(slot),
        x: wasteX,
        z,
        width: cardWidth + 0.24,
        depth: cardHeight + 0.24,
        occupied: false,
      })
    }
    const reserveSlot = playerSlot('reserve', player)
    zones.push({
      slot: reserveSlot,
      key: keyOf(reserveSlot),
      x: reserveX,
      z,
      width: cardWidth + 0.24,
      depth: cardHeight + 0.24,
      occupied: piles.reserve !== null || piles.reserveCount > 0,
    })
    if (piles.reserve !== null) {
      cards.push({
        key: `card-${piles.reserve}`,
        id: piles.reserve,
        face: true,
        back: null,
        position: [reserveX, top + 0.045, z],
        rotation: 0,
        slot: reserveSlot,
        count: 1,
      })
    } else if (piles.reserveCount > 0) {
      cards.push({
        key: `reserve-${player}`,
        id: null,
        face: false,
        back: player,
        position: [reserveX, top + 0.045, z],
        rotation: 0,
        slot: reserveSlot,
      })
    }
    if (piles.drawn !== null) {
      const slot: Slot = { kind: 'drawn', player }
      cards.push({
        key: `card-${piles.drawn}`,
        id: piles.drawn,
        face: true,
        back: null,
        position: [stockX + cardWidth * 0.62, top + 0.07, z - (player === 0 ? 0.05 : -0.05)],
        rotation: player === 0 ? 0.035 : -0.035,
        slot,
        count: 1,
      })
    }
  }

  return {
    ...dimensions,
    top,
    cards,
    zones,
  }
}
