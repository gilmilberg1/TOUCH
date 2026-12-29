import { translate, type Language } from './language'

/** For an item that needs wins: how many, and how many the player has ("75 wins · you have 31"). */
export function WinsNeed({ need, have, language }: { need: number; have: number; language: Language }) {
  const t = (text: string) => translate(language, text)
  return <span className={'store-wins' + (have >= need ? ' done' : '')}>{t('{n} wins · you have {m}').replace('{n}', String(need)).replace('{m}', String(Math.min(have, need)))}</span>
}
