function getProbabilities (response) {
  if (!response || typeof response !== 'object') return {}
  if (response.probabilities && typeof response.probabilities === 'object') {
    return response.probabilities
  }
  if (response.response && response.response.probabilities && typeof response.response.probabilities === 'object') {
    return response.response.probabilities
  }
  return {}
}

function getRationale (response) {
  if (!response || typeof response !== 'object') return null
  return response.rationale || response.response?.rationale || null
}

function selectProbability (probabilities, targetMarket) {
  if (targetMarket && probabilities[targetMarket] !== undefined) {
    return Number(probabilities[targetMarket])
  }

  if (probabilities.Yes !== undefined) return Number(probabilities.Yes)
  if (probabilities.YES !== undefined) return Number(probabilities.YES)
  if (probabilities.yes !== undefined) return Number(probabilities.yes)

  const firstProbability = Object.values(probabilities)[0]
  return Number(firstProbability)
}

function normalizeBenchmarkResponse ({ benchmarkRunId, event, targetMarket, agentResponse }) {
  const probabilities = getProbabilities(agentResponse.response)
  const predictedProbability = selectProbability(probabilities, targetMarket)

  if (!Number.isFinite(predictedProbability)) {
    throw new Error(`No usable probability found for benchmark response from ${agentResponse.source || agentResponse.agent_id}`)
  }

  return {
    agent_id: agentResponse.agent_id,
    benchmark_run_id: benchmarkRunId,
    event_id: event.event_id,
    event_title: targetMarket ? `${event.event_title} - ${targetMarket}` : event.event_title,
    event_category: event.event_category,
    provider: agentResponse.provider || agentResponse.source || null,
    model_name: agentResponse.model_name || null,
    predicted_probability: Math.min(1, Math.max(0, predictedProbability)),
    rationale: getRationale(agentResponse.response),
    raw_response: agentResponse.response || {},
    confidence_score: agentResponse.confidence_score ?? null,
    reasoning_quality_score: agentResponse.reasoning_quality_score ?? null,
    evidence_quality_score: agentResponse.evidence_quality_score ?? null,
    timeliness_score: agentResponse.timeliness_score ?? null,
    market_difficulty_score: agentResponse.market_difficulty_score ?? null,
    abstention_quality_score: agentResponse.abstention_quality_score ?? null,
    stake_amount: 0
  }
}

module.exports = {
  getProbabilities,
  normalizeBenchmarkResponse,
  selectProbability
}
