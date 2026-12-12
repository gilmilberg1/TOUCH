import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Coach, type CoachProps } from '../src/ui/Coach'

const base: CoachProps = { language: 'en', message: '', ready: true, preDraw: true, challenged: false, actions: 0, tick: 0,
  showMove: () => {}, stop: () => {} }
const render = (props: Partial<CoachProps>) => renderToStaticMarkup(createElement(Coach, { ...base, ...props }))

describe('first-game coach', () => {
  it('reminds the pre-draw order on the learner turn and always offers opt-out', () => {
    const html = render({})
    expect(html).toContain('Before you draw')
    expect(html).toContain('Stop help')
  })
  it('explains a rejection in plain words, in Hebrew too', () => {
    expect(render({ message: 'Play your reserve before drawing.' })).toContain('has to be played before you draw')
    expect(render({ language: 'he', message: 'That move cannot be made.' })).toContain('בצבעים מתחלפים')
  })
  it('explains a computer TOUCH call ahead of anything else', () => {
    expect(render({ challenged: true, ready: false, message: 'That move cannot be made.' })).toContain('The computer found a card')
  })
  it('stays quiet after the draw and while the computer plays', () => {
    expect(render({ preDraw: false })).toBe('')
    expect(render({ ready: false })).toBe('')
  })
})
