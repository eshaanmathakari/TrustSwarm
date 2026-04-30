const {
  normalizeBenchmarkResponse,
  selectProbability
} = require('../core/benchmarks/normalizer')

describe('benchmark normalizer', () => {
  test('selects the requested market probability', () => {
    expect(selectProbability({ Yes: 0.65, No: 0.35 }, 'No')).toBe(0.35)
  })

  test('defaults to Yes probability for binary markets', () => {
    expect(selectProbability({ Yes: 0.65, No: 0.35 })).toBe(0.65)
  })

  test('normalizes provider response into prediction payload', () => {
    const payload = normalizeBenchmarkResponse({
      benchmarkRunId: '41c8bb81-8c0e-4f8e-8d61-e13be74f186e',
      event: {
        event_id: 'poly_test_1',
        event_title: 'Will the test market resolve yes?',
        event_category: 'prediction_market'
      },
      targetMarket: 'Yes',
      agentResponse: {
        agent_id: '64bde12e-8e68-4ad3-bafa-e5523a708b22',
        source: 'predict0',
        provider: 'mistral',
        model_name: 'mistral-large-latest',
        response: {
          rationale: 'The available evidence points slightly toward yes.',
          probabilities: {
            Yes: 0.62,
            No: 0.38
          }
        },
        confidence_score: 0.7
      }
    })

    expect(payload.provider).toBe('mistral')
    expect(payload.predicted_probability).toBe(0.62)
    expect(payload.rationale).toContain('evidence')
    expect(payload.raw_response.probabilities.Yes).toBe(0.62)
  })
})
