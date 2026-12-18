import { Consultant } from '../ui/Consultant'
import type { HistoryApi } from '../api/history'
import type { SpreadDraw } from '../engine/draw'

export function ConsultantPage({
  history,
  signedIn = false,
  drawFn,
}: {
  history?: HistoryApi
  signedIn?: boolean
  drawFn?: (cardCount: number) => SpreadDraw
}) {
  return <Consultant history={history} signedIn={signedIn} drawFn={drawFn} />
}
