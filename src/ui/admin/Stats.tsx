import { useState } from 'react'
import { BarList, Heatmap, Legend, SERIES, StackedBars, Tile } from './charts'
import { coinItem, coinReason, ErrorLine, eventName } from './common'
import { Segmented, useKit, usePoll } from './kit'
import { dayLabel, when } from './time'
import type { GameRow, Stats as Data } from './types'

const LEVELS: [string, string, string][] = [['easy', 'Easy', 'קל'], ['normal', 'Normal', 'רגיל'], ['hard', 'Hard', 'קשה'], ['expert', 'Expert', 'מומחה']]
const DAYS_SHORT: [string, string][] = [['Sun', 'א׳'], ['Mon', 'ב׳'], ['Tue', 'ג׳'], ['Wed', 'ד׳'], ['Thu', 'ה׳'], ['Fri', 'ו׳'], ['Sat', 'ש׳']]
const pct = (part: number, whole: number) => whole ? Math.round(100 * part / whole) + '%' : '–'
const length = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
const sum = (rows: GameRow[]) => rows.reduce((a, r) => a + r.n, 0)

/** Who plays, when, what and how well, over the last 7, 30 or 90 days (Israel time). */
export function Stats() {
  const kit = useKit()
  const { say, he, language, call } = kit
  const [range, setRange] = useState<7 | 30 | 90>(30)
  const { data, error, reload } = usePoll(() => call<Data>('stats/' + range), 60_000)
  const shown = data?.range === range ? data : undefined
  return <div className="adm-stack">
    <div className="adm-toolbar">
      <Segmented label={say('Period', 'תקופה')} value={range} onChange={setRange} options={[[7, say('7 days', '7 ימים')], [30, say('30 days', '30 ימים')], [90, say('90 days', '90 ימים')]]} />
    </div>
    <ErrorLine error={error} retry={reload} kit={kit} />
    {!shown && !error && <div className="adm-skeleton" aria-busy="true" />}
    {shown && <StatsBody data={shown} say={say} he={he} language={language} />}
  </div>
}

function StatsBody({ data, say, he, language }: { data: Data; say: (en: string, he: string) => string; he: boolean; language: 'he' | 'en' }) {
  const days = data.days
  const active = days.reduce((a, d) => a + d.active, 0), fresh = days.reduce((a, d) => a + d.fresh, 0)
  const peak = days.reduce((best, d) => d.active > best.active ? d : best, days[0])
  const avg = active / Math.max(1, days.length)
  const kind = (k: string) => data.games.filter(g => g.kind === k)
  const computer = kind('computer')
  const online = ['rated', 'friend', 'tournament', 'event'].map(k => [k, sum(kind(k))] as const)
  const kindName: Record<string, string> = { rated: say('Find a player (rated)', 'מצא שחקן (מדורג)'), friend: say('With a friend', 'עם חבר'), tournament: say('Private tournaments', 'טורנירים פרטיים'),
    event: say('Events', 'אירועים'), computer: say('Against the computer', 'מול המחשב'), daily: say('Daily challenge', 'אתגר יומי') }
  const r = data.retention
  const retention = (key: 'd1' | 'd7' | 'd30', label: string) => <Tile key={key} label={label} value={pct(r[key].back, r[key].cohort)}
    note={r[key].cohort ? say(`${r[key].back} of ${r[key].cohort} new players`, `${r[key].back} מתוך ${r[key].cohort} חדשים`) : say('not enough days yet', 'עוד אין מספיק ימים')} />
  const heatTotal = data.heat.flat().reduce((a, b) => a + b, 0)
  let busiest: [number, number] = [0, 0]
  data.heat.forEach((row, d) => row.forEach((n, h) => { if (n > data.heat[busiest[0]][busiest[1]]) busiest = [d, h] }))
  const hourText = (h: number) => `${String(h).padStart(2, '0')}:00–${String((h + 1) % 24).padStart(2, '0')}:00`
  const weekday = (d: number) => he ? 'יום ' + DAYS_SHORT[d][1] : DAYS_SHORT[d][0]
  const audience = (rows: { key: string; n: number }[], name: (k: string) => string) => {
    const total = rows.reduce((a, x) => a + x.n, 0)
    return <BarList empty={say('No data yet', 'אין נתונים עדיין')} rows={[...rows].sort((a, b) => b.n - a.n).map(x => ({ label: name(x.key), value: x.n, note: pct(x.n, total) }))} />
  }
  return <>
    <section className="adm-grid four">
      <Tile label={say('Players a day (average)', 'שחקנים ביום (ממוצע)')} value={avg.toFixed(avg < 10 ? 1 : 0)} note={peak?.active ? say(`peak ${peak.active} on ${dayLabel(peak.day, 'en')}`, `שיא ${peak.active} ב${dayLabel(peak.day, 'he')}`) : undefined} />
      <Tile label={say('New players', 'שחקנים חדשים')} value={fresh.toLocaleString()} note={say(`in ${data.range} days`, `ב־${data.range} ימים`)} />
      <Tile label={say('Returning visits', 'ביקורים חוזרים')} value={(active - fresh).toLocaleString()} note={say('player-days that were not the first', 'ימי שחקן שאינם הראשון')} />
      <Tile label={say('Online now', 'מחוברים עכשיו')} value={String(data.online)} note={say('app open in the last 5 min', 'פתחו את האפליקציה ב־5 הדקות האחרונות')} />
    </section>

    <section className="adm-card">
      <header className="adm-card-head"><h3>{say('Players each day', 'שחקנים בכל יום')}</h3><Legend items={[say('Returning', 'חוזרים'), say('New', 'חדשים')]} /></header>
      <StackedBars label={say('Players each day: returning and new', 'שחקנים בכל יום: חוזרים וחדשים')}
        rows={days.map(d => ({ label: dayLabel(d.day, language), values: [d.returning, d.fresh] }))}
        summary={<span className="adm-muted">{say('Hover or tap a day', 'רחף או הקש על יום')}</span>}
        readout={i => { const d = days[i]; return <span><b>{dayLabel(d.day, language)}</b> · {d.active} {say('players', 'שחקנים')} · <i className="adm-dot" style={{ background: SERIES[0] }} />{d.returning} {say('returning', 'חוזרים')} · <i className="adm-dot" style={{ background: SERIES[1] }} />{d.fresh} {say('new', 'חדשים')}</span> }} />
    </section>

    <section className="adm-card">
      <header className="adm-card-head"><h3>{say('Do new players come back?', 'האם שחקנים חדשים חוזרים?')}</h3></header>
      <p className="adm-muted">{say('Of the players who first came in this period, how many came back within…', 'מבין השחקנים שהגיעו לראשונה בתקופה, כמה חזרו תוך…')}</p>
      <div className="adm-grid three">{retention('d1', say('1 day', 'יום אחד'))}{retention('d7', say('7 days', '7 ימים'))}{retention('d30', say('30 days', '30 ימים'))}</div>
      {!!data.cohorts.length && <details><summary>{say('By first day', 'לפי יום ראשון')}</summary>
        <div className="adm-table-wrap"><table className="adm-table">
          <thead><tr><th>{say('First day', 'יום ראשון')}</th><th>{say('New', 'חדשים')}</th><th>{say('Back ≤1d', 'חזרו ≤יום')}</th><th>{say('≤7d', '≤7 ימים')}</th><th>{say('≤30d', '≤30 ימים')}</th></tr></thead>
          <tbody>{[...data.cohorts].reverse().map(c => <tr key={c.day}><td>{dayLabel(c.day, language)}</td><td>{c.n}</td><td>{pct(c.d1, c.n)}</td><td>{pct(c.d7, c.n)}</td><td>{pct(c.d30, c.n)}</td></tr>)}</tbody>
        </table></div></details>}
    </section>

    <section className="adm-card">
      <header className="adm-card-head"><h3>{say('Busy hours', 'שעות עומס')}</h3><small className="adm-muted">{say('Israel time', 'שעון ישראל')}</small></header>
      <Heatmap cells={data.heat} days={DAYS_SHORT.map(d => he ? d[1] : d[0])} label={say('Players by weekday and hour', 'שחקנים לפי יום ושעה')}
        summary={heatTotal ? <span>{say('Busiest', 'הכי עמוס')}: <b>{weekday(busiest[0])} {hourText(busiest[1])}</b></span> : <span className="adm-muted">{say('No data yet', 'אין נתונים עדיין')}</span>}
        readout={(d, h) => <span><b>{weekday(d)} {hourText(h)}</b> · {data.heat[d][h]} {say('player-hours', 'שעות שחקן')}</span>} />
    </section>

    <section className="adm-split">
      <div className="adm-card">
        <header className="adm-card-head"><h3>{say('Games', 'משחקים')}</h3></header>
        <BarList empty={say('No games yet', 'אין משחקים עדיין')} rows={[['computer', sum(computer)] as const, ...online, ['daily', sum(kind('daily'))] as const].map(([k, n]) => ({ label: kindName[k], value: n }))} />
      </div>
      <div className="adm-card">
        <header className="adm-card-head"><h3>{say('Against the computer', 'מול המחשב')}</h3></header>
        {!computer.length ? <p className="adm-muted">{say('No games yet', 'אין משחקים עדיין')}</p> : <div className="adm-table-wrap"><table className="adm-table">
          <thead><tr><th>{say('Level', 'רמה')}</th><th>{say('Games', 'משחקים')}</th><th>{say('Players win', 'השחקן ניצח')}</th><th>{say('Avg length', 'אורך ממוצע')}</th><th>{say('TOUCH calls', 'קריאות TOUCH')}</th></tr></thead>
          <tbody>{LEVELS.map(([id, en, heb]) => { const rows = computer.filter(g => g.level === id), n = sum(rows)
            if (!n) return null
            const wins = sum(rows.filter(g => g.result === 'win')), ms = rows.reduce((a, g) => a + g.ms, 0), calls = rows.reduce((a, g) => a + g.calls, 0)
            return <tr key={id}><td>{he ? heb : en}</td><td>{n}</td><td>{pct(wins, n)}</td><td dir="ltr">{length(ms / n)}</td><td>{(calls / n).toFixed(1)}</td></tr> })}</tbody>
        </table></div>}
        <small className="adm-muted">{say('TOUCH calls: correct calls per game.', 'קריאות TOUCH: קריאות נכונות למשחק.')}</small>
      </div>
    </section>

    <section className="adm-split">
      <div className="adm-card">
        <header className="adm-card-head"><h3>{say('Ratings', 'דירוגים')}</h3>{data.ratings && <small className="adm-muted">{data.ratings.total} {say('rated players', 'שחקנים מדורגים')}</small>}</header>
        {data.ratings ? <BarList empty={say('No rated players yet', 'אין שחקנים מדורגים עדיין')} rows={([['A', 'Tier A · 1500+', 'דרג A · 1500+'], ['B', 'Tier B · 1300+', 'דרג B · 1300+'], ['C', 'Tier C · 1100+', 'דרג C · 1100+'],
          ['D', 'Tier D', 'דרג D'], ['new', 'New (under 5 games)', 'חדשים (פחות מ־5 משחקים)']] as const).map(([k, en, heb]) => ({ label: he ? heb : en, value: data.ratings!.tiers[k], note: pct(data.ratings!.tiers[k], data.ratings!.total) }))} />
          : <p className="adm-muted">{say('Ratings are not available right now.', 'הדירוגים לא זמינים כרגע.')}</p>}
      </div>
      <div className="adm-card">
        <header className="adm-card-head"><h3>{say('Event seats', 'מקומות באירועים')}</h3><Legend items={[say('Players', 'שחקנים'), say('Bots', 'בוטים')]} /></header>
        {!data.events.length ? <p className="adm-muted">{say('No events in this period.', 'אין אירועים בתקופה הזו.')}</p> : <ul className="adm-fill">{data.events.map(e => {
          const humans = e.humans ?? (e.status === 'cancelled' ? e.registered : 0), bots = e.status === 'cancelled' ? 0 : e.size - humans
          return <li key={e.id}><span><b>{eventName(e, language)}</b><small>{when(e.starts, language)}{e.status === 'cancelled' ? ' · ' + say('cancelled', 'בוטל') : ''}</small></span>
            <span className="adm-fill-bar" role="img" aria-label={say(`${humans} players, ${bots} bots of ${e.size}`, `${humans} שחקנים, ${bots} בוטים מתוך ${e.size}`)}>
              {humans > 0 && <i style={{ width: `${100 * humans / e.size}%`, background: SERIES[0] }} />}{bots > 0 && <i style={{ width: `${100 * bots / e.size}%`, background: SERIES[1] }} />}</span>
            <em dir="ltr">{humans}/{e.size}</em></li> })}</ul>}
      </div>
    </section>

    {data.coins && <Coins coins={data.coins} days={days.map(d => d.day)} say={say} language={language} />}

    <section className="adm-grid three">
      <div className="adm-card"><header className="adm-card-head"><h3>{say('Platform', 'פלטפורמה')}</h3></header>
        {audience(data.audience.platforms, k => k === 'android' ? say('Android app', 'אפליקציית אנדרואיד') : k === 'ios' ? 'iOS' : k === 'web' ? say('Web', 'דפדפן') : say('Unknown', 'לא ידוע'))}</div>
      <div className="adm-card"><header className="adm-card-head"><h3>{say('Language', 'שפה')}</h3></header>
        {audience(data.audience.languages, k => k === 'he' ? say('Hebrew', 'עברית') : k === 'en' ? say('English', 'אנגלית') : say('Unknown', 'לא ידוע'))}</div>
      <div className="adm-card"><header className="adm-card-head"><h3>{say('App version', 'גרסת אפליקציה')}</h3></header>
        {audience(data.audience.versions, k => k || say('Unknown', 'לא ידוע'))}</div>
    </section>
    <p className="adm-muted">{say('Counting started with version 2.0.31. Players are counted by device, anonymously: the same person on two devices counts twice.',
      'הספירה התחילה בגרסה 2.0.31. השחקנים נספרים לפי מכשיר, באופן אנונימי: אותו אדם בשני מכשירים נספר פעמיים.')}</p>
  </>
}

/** The coin economy: what play paid and the shop took each day, where coins came from, and what sells. */
function Coins({ coins, days, say, language }: { coins: NonNullable<Data['coins']>; days: string[]; say: (en: string, he: string) => string; language: 'he' | 'en' }) {
  const byDay = new Map(coins.days.map(d => [d.day, d]))
  const rows = days.map(day => byDay.get(day) ?? { day, earned: 0, spent: 0, sold: 0 })
  const earned = rows.reduce((a, d) => a + d.earned, 0), spent = rows.reduce((a, d) => a + d.spent, 0), sold = rows.reduce((a, d) => a + d.sold, 0)
  return <>
    <section className="adm-grid four" data-testid="coin-stats">
      <Tile label={say('Coins earned', 'מטבעות שנצברו')} value={earned.toLocaleString()} note={say('play, achievements and your gifts', 'משחק, הישגים ומתנות שלך')} />
      <Tile label={say('Coins spent', 'מטבעות שהוצאו')} value={spent.toLocaleString()} note={say(`${sold} items bought`, `${sold} פריטים נקנו`)} />
      <Tile label={say('Wallets', 'ארנקים')} value={coins.wallets.toLocaleString()} note={say('devices that opened the shop', 'מכשירים שפתחו את החנות')} />
      <Tile label={say('Coins held', 'מטבעות בידי שחקנים')} value={coins.balance.toLocaleString()} note={say('all wallets, now', 'כל הארנקים, עכשיו')} />
    </section>
    <section className="adm-card">
      <header className="adm-card-head"><h3>{say('Coins each day', 'מטבעות בכל יום')}</h3><Legend items={[say('Earned', 'נצברו')]} /></header>
      <StackedBars label={say('Coins earned each day', 'מטבעות שנצברו בכל יום')}
        rows={rows.map(d => ({ label: dayLabel(d.day, language), values: [d.earned] }))}
        summary={<span className="adm-muted">{say('Hover or tap a day', 'רחף או הקש על יום')}</span>}
        readout={i => { const d = rows[i]; return <span><b>{dayLabel(d.day, language)}</b> · <i className="adm-dot" style={{ background: SERIES[0] }} />{d.earned} {say('earned', 'נצברו')} · {d.spent} {say('spent', 'הוצאו')} · {d.sold} {say('items', 'פריטים')}</span> }} />
    </section>
    <section className="adm-split">
      <div className="adm-card"><header className="adm-card-head"><h3>{say('Where coins came from', 'מאיפה הגיעו המטבעות')}</h3></header>
        <BarList empty={say('No coins yet', 'אין מטבעות עדיין')} rows={coins.sources.filter(x => x.coins > 0).map(x => ({ label: coinReason(x.reason, say), value: x.coins, note: say(`${x.count}×`, `${x.count}×`) }))} /></div>
      <div className="adm-card"><header className="adm-card-head"><h3>{say('Best sellers', 'הנמכרים ביותר')}</h3></header>
        <BarList empty={say('Nothing bought yet', 'עוד לא נקנה כלום')} rows={coins.items.map(x => ({ label: coinItem(x.item, say), value: x.count }))} /></div>
    </section>
  </>
}
