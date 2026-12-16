export interface PlaceOrderRequest {
  spreadKey: string
  amount: number
  currency: string
  idempotencyKey: string
}

export interface PlaceOrderResult {
  ok: boolean
  reference: string
  error?: string
}

/**
 * Payment gateway boundary (NG-1). The demo implementation never touches money;
 * a real gateway (Platega or equivalent) plugs in here without redesign.
 */
export interface PaymentGateway {
  placeOrder(request: PlaceOrderRequest): Promise<PlaceOrderResult>
}

export const demoGateway: PaymentGateway = {
  async placeOrder(request) {
    return { ok: true, reference: `demo-${request.idempotencyKey}` }
  },
}
