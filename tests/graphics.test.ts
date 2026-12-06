import { describe, expect, it } from 'vitest'
import { weakDevice } from '../src/ui/graphics'

describe('light graphics on auto', () => {
  it('turns on for 720p-class phones and very small memory only', () => {
    expect(weakDevice({ screenWidth: 360, pixelRatio: 2, memory: 4 })).toBe(true) // Redmi 13C class
    expect(weakDevice({ screenWidth: 412, pixelRatio: 2.625, memory: 8 })).toBe(false)
    expect(weakDevice({ screenWidth: 393, pixelRatio: 3 })).toBe(false)
    expect(weakDevice({ screenWidth: 400, pixelRatio: 3, memory: 2 })).toBe(true)
    expect(weakDevice({ screenWidth: 360, pixelRatio: 1, memory: 8 })).toBe(false) // a desktop window
  })
})
