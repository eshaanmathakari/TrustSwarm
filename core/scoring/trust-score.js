function clamp01 (value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return 0
  return Math.min(1, Math.max(0, number))
}

function toOutcomeNumber (outcome) {
  return outcome === true || outcome === 1 ? 1 : 0
}

function calculateBrierScore (probability, outcome) {
  const p = clamp01(probability)
  const y = toOutcomeNumber(outcome)
  return (p - y) ** 2
}

function calculateAccuracy (predictions) {
  if (!predictions.length) return 0

  const correct = predictions.filter((prediction) => {
    const probability = clamp01(prediction.predicted_probability)
    const predictedOutcome = probability > 0.5
    return predictedOutcome === Boolean(prediction.actual_outcome)
  }).length

  return correct / predictions.length
}

function calculateAverageBrierScore (predictions) {
  if (!predictions.length) return 1

  const total = predictions.reduce((sum, prediction) => {
    const score = prediction.brier_score !== undefined && prediction.brier_score !== null
      ? Number(prediction.brier_score)
      : calculateBrierScore(prediction.predicted_probability, prediction.actual_outcome)

    return sum + clamp01(score)
  }, 0)

  return total / predictions.length
}

function calculateCalibrationScore (predictions) {
  if (!predictions.length) return 0
  return clamp01(1 - calculateAverageBrierScore(predictions))
}

function averageOptionalScore (predictions, field, fallback) {
  if (!predictions.length) return fallback

  const values = predictions
    .map((prediction) => prediction[field])
    .filter((value) => value !== undefined && value !== null)
    .map(clamp01)

  if (!values.length) return fallback
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function normalizeWeights (weights) {
  const entries = Object.entries(weights)
    .map(([key, value]) => [key, Number(value)])
    .filter(([, value]) => Number.isFinite(value) && value > 0)

  const total = entries.reduce((sum, [, value]) => sum + value, 0)
  if (!total) return {}

  return Object.fromEntries(entries.map(([key, value]) => [key, value / total]))
}

const defaultWeights = {
  accuracy: 0.3,
  calibration: 0.25,
  confidence: 0.15,
  reasoning_quality: 0.1,
  evidence_quality: 0.1,
  timeliness: 0.05,
  market_difficulty: 0.03,
  abstention_quality: 0.02
}

function calculateCompositeTrustScore (predictions, options = {}) {
  const resolvedPredictions = predictions.filter((prediction) => {
    return prediction.actual_outcome !== undefined && prediction.actual_outcome !== null
  })

  const components = {
    accuracy: calculateAccuracy(resolvedPredictions),
    calibration: calculateCalibrationScore(resolvedPredictions),
    confidence: averageOptionalScore(predictions, 'confidence_score', 0.5),
    reasoning_quality: averageOptionalScore(predictions, 'reasoning_quality_score', 0.5),
    evidence_quality: averageOptionalScore(predictions, 'evidence_quality_score', 0.5),
    timeliness: averageOptionalScore(predictions, 'timeliness_score', 0.5),
    market_difficulty: averageOptionalScore(predictions, 'market_difficulty_score', 0.5),
    abstention_quality: averageOptionalScore(predictions, 'abstention_quality_score', 0.5)
  }

  const weights = normalizeWeights({ ...defaultWeights, ...(options.weights || {}) })
  const trustScore = Object.entries(weights).reduce((sum, [component, weight]) => {
    return sum + clamp01(components[component]) * weight
  }, 0)

  return {
    trust_score: clamp01(trustScore),
    components,
    weights,
    prediction_count: predictions.length,
    resolved_prediction_count: resolvedPredictions.length,
    avg_brier_score: calculateAverageBrierScore(resolvedPredictions)
  }
}

module.exports = {
  defaultWeights,
  clamp01,
  calculateBrierScore,
  calculateCompositeTrustScore
}
