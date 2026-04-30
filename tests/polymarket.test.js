const {
  fetchPolymarketMarkets,
  normalizePolymarketMarket
} = require('../core/markets/polymarket')

describe('polymarket market intake', () => {
  test('normalizes Gamma market shape into benchmark scenario fields', () => {
    const market = normalizePolymarketMarket({
      id: '123',
      conditionId: '0xabc',
      slug: 'sample-market',
      question: 'Will this sample market resolve Yes?',
      category: 'crypto',
      active: true,
      closed: false,
      outcomes: '["Yes","No"]',
      outcomePrices: '["0.63","0.37"]',
      volume: '1000',
      liquidity: '500'
    })

    expect(market.source).toBe('polymarket')
    expect(market.event_id).toBe('123')
    expect(market.market_source_id).toBe('0xabc')
    expect(market.market_status).toBe('open')
    expect(market.outcomes).toEqual(['Yes', 'No'])
    expect(market.outcome_prices).toEqual([0.63, 0.37])
  })

  test('fetches markets through injected read-only http client', async () => {
    const httpClient = {
      get: jest.fn().mockResolvedValue({
        data: [{
          id: '123',
          slug: 'closed-market',
          question: 'Did the market close?',
          closed: true,
          outcomes: ['Yes', 'No'],
          outcomePrices: [1, 0]
        }]
      })
    }

    const markets = await fetchPolymarketMarkets({
      active: false,
      closed: true,
      limit: 1,
      httpClient
    })

    expect(httpClient.get).toHaveBeenCalledWith('https://gamma-api.polymarket.com/markets', {
      params: {
        active: false,
        closed: true,
        limit: 1
      }
    })
    expect(markets[0].market_status).toBe('closed')
  })
})
