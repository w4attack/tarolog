import { Consultant } from '../ui/Consultant'
import type { HistoryApi } from '../api/history'
import type { SpreadDraw } from '../engine/draw'
import type { ContentOverrides } from '../api/admin/contentAdmin'

export function ConsultantPage({
  history,
  signedIn = false,
  drawFn,
  overrides,
}: {
  history?: HistoryApi
  signedIn?: boolean
  drawFn?: (cardCount: number) => SpreadDraw
  overrides?: ContentOverrides | null
}) {
  return <Consultant history={history} signedIn={signedIn} drawFn={drawFn} overrides={overrides} />
}
