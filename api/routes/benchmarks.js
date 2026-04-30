// api/routes/benchmarks.js - Benchmark run persistence routes
const express = require('express')
const { body, validationResult } = require('express-validator')
const db = require('../../core/database/connection')
const { normalizeBenchmarkResponse } = require('../../core/benchmarks/normalizer')
const router = express.Router()

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors.array()
    })
  }
  next()
}

router.post('/runs',
  [
    body('source').optional().isString().isLength({ max: 50 }).withMessage('Source max 50 characters'),
    body('market_source_id').optional().isString().isLength({ max: 255 }).withMessage('Market source ID max 255 characters'),
    body('market_slug').optional().isString().isLength({ max: 255 }).withMessage('Market slug max 255 characters'),
    body('event_id').isLength({ min: 1 }).withMessage('Event ID required'),
    body('event_title').isLength({ min: 5, max: 500 }).withMessage('Event title must be 5-500 characters'),
    body('event_category').isLength({ min: 1, max: 50 }).withMessage('Event category required'),
    body('market_status').optional().isString().isLength({ max: 50 }).withMessage('Market status max 50 characters'),
    body('market_metadata').optional().isObject().withMessage('Market metadata must be an object'),
    body('target_market').optional().isString().withMessage('Target market must be a string'),
    body('responses').isArray({ min: 1 }).withMessage('At least one benchmark response is required'),
    body('responses.*.agent_id').isUUID().withMessage('Each response needs a valid agent ID'),
    body('responses.*.response').isObject().withMessage('Each response needs a raw response object')
  ],
  handleValidationErrors,
  async (req, res) => {
    try {
      const {
        source,
        market_source_id: marketSourceId,
        market_slug: marketSlug,
        event_id: eventId,
        event_title: eventTitle,
        event_category: eventCategory,
        market_status: marketStatus,
        market_metadata: marketMetadata,
        target_market: targetMarket,
        responses
      } = req.body

      const benchmarkRun = await db.createBenchmarkRun({
        source,
        market_source_id: marketSourceId,
        market_slug: marketSlug,
        event_title: eventTitle,
        event_category: eventCategory,
        market_status: marketStatus,
        market_metadata: marketMetadata
      })

      const event = { event_id: eventId, event_title: eventTitle, event_category: eventCategory }
      const predictions = []

      for (const agentResponse of responses) {
        const predictionPayload = normalizeBenchmarkResponse({
          benchmarkRunId: benchmarkRun.id,
          event,
          targetMarket,
          agentResponse
        })

        const prediction = await db.createPrediction(predictionPayload)
        predictions.push(prediction)
      }

      res.status(201).json({
        benchmark_run: benchmarkRun,
        predictions,
        prediction_count: predictions.length
      })
    } catch (error) {
      console.error('Error creating benchmark run:', error)
      res.status(500).json({
        error: 'Benchmark run creation failed',
        details: error.message
      })
    }
  }
)

module.exports = router
