import { ErrorLine, describe } from './common'
import { Empty, useKit, useNow, usePoll } from './kit'
import { relative, when } from './time'
import type { Activity } from './types'

/** Everything the owner did, and the events' milestones, newest first. */
export function Feed() {
  const kit = useKit()
  const { say, he, language, call } = kit
  const now = useNow()
  const { data, error, reload } = usePoll(() => call<{ feed: Activity[] }>('feed'), 15_000)
  return <div className="adm-stack">
    <ErrorLine error={error} retry={reload} kit={kit} />
    {data && !data.feed.length && <Empty title={say('Nothing yet', 'עדיין אין פעילות')} />}
    {data && !!data.feed.length && <ul className="adm-feed full">{data.feed.map((a, i) => { const line = describe(a, say)
      return <li key={i} className={a.by}><i aria-hidden="true">{line.icon}</i><span>{line.text}</span>
        <time title={when(a.at, language)}>{relative(a.at, now, he)}</time></li> })}</ul>}
  </div>
}
