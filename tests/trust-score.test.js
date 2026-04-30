const {
  calculateBrierScore,
  calculateCompositeTrustScore
} = require('../core/scoring/trust-score')

describe('trust score calculation', () => {
  test('calculates Brier score for binary outcomes', () => {
    expect(calculateBrierScore(0.8, true)).toBeCloseTo(0.04)
    expect(calculateBrierScore(0.8, false)).toBeCloseTo(0.64)
  })

  test('returns visible sub-scores with a top-level trust score', () => {
    const result = calculateCompositeTrustScore([
      {
        predicted_probability: 0.8,
        actual_outcome: true,
        confidence_score: 0.7,
        reasoning_quality_score: 0.9,
        evidence_quality_score: 0.8,
        timeliness_score: 0.6,
        market_difficulty_score: 0.5,
        abstention_quality_score: 0.5
      },
      {
        predicted_probability: 0.3,
        actual_outcome: false,
        confidence_score: 0.6,
        reasoning_quality_score: 0.7,
        evidence_quality_score: 0.6,
        timeliness_score: 0.8,
        market_difficulty_score: 0.7,
        abstention_quality_score: 0.5
      }
    ])

    expect(result.trust_score).toBeGreaterThan(0)
    expect(result.trust_score).toBeLessThanOrEqual(1)
    expect(result.components.accuracy).toBe(1)
    expect(result.components.calibration).toBeCloseTo(0.935)
    expect(result.components.reasoning_quality).toBeCloseTo(0.8)
    expect(result.components.evidence_quality).toBeCloseTo(0.7)
    expect(result.resolved_prediction_count).toBe(2)
  })

  test('normalizes custom weights', () => {
    const result = calculateCompositeTrustScore([
      {
        predicted_probability: 0.9,
        actual_outcome: true,
        confidence_score: 0.2
      }
    ], {
      weights: {
        accuracy: 1,
        calibration: 1
      }
    })

    expect(result.weights.accuracy + result.weights.calibration).toBeLessThanOrEqual(1)
    expect(result.trust_score).toBeGreaterThan(0.8)
  })
})
