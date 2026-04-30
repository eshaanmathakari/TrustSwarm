const axios = require('axios')

const DEFAULT_GAMMA_BASE_URL = 'https://gamma-api.polymarket.com'

function parseJsonField (value, fallback) {
  if (Array.isArray(value) || (value && typeof value === 'object')) return value
  if (typeof value !== 'string') return fallback

  try {
    return JSON.parse(value)
  } catch (error) {
    return fallback
  }
}

function normalizePolymarketMarket (market) {
  const outcomes = parseJsonField(market.outcomes, [])
  const outcomePrices = parseJsonField(market.outcomePrices, [])

  return {
    source: 'polymarket',
    event_id: String(market.id || market.conditionId || market.slug),
    market_source_id: market.conditionId || String(market.id || ''),
    market_slug: market.slug || null,
    event_title: market.question || market.title || market.slug,
    event_category: market.category || 'prediction_market',
    market_status: market.closed ? 'closed' : 'open',
    outcomes,
    outcome_prices: outcomePrices.map(Number).filter((price) => Number.isFinite(price)),
    market_metadata: {
      active: market.active,
      closed: market.closed,
      archived: market.archived,
      end_date_iso: market.endDateIso || market.endDate,
      volume: market.volume,
      liquidity: market.liquidity
    }
  }
}

async function fetchPolymarketMarkets (options = {}) {
  const {
    active,
    closed,
    limit = 20,
    baseUrl = DEFAULT_GAMMA_BASE_URL,
    httpClient = axios
  } = options

  const response = await httpClient.get(`${baseUrl}/markets`, {
    params: {
      active,
      closed,
      limit
    }
  })

  const markets = Array.isArray(response.data) ? response.data : response.data.markets || []
  return markets.map(normalizePolymarketMarket)
}

module.exports = {
  DEFAULT_GAMMA_BASE_URL,
  fetchPolymarketMarkets,
  normalizePolymarketMarket
}
