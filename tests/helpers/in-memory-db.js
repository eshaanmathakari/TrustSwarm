const crypto = require('crypto')

const state = {
  agents: [],
  privateKeys: [],
  predictions: [],
  communications: []
}

function reset () {
  state.agents = []
  state.privateKeys = []
  state.predictions = []
  state.communications = []
}

function byTrustScore (a, b) {
  if (b.trust_score !== a.trust_score) {
    return b.trust_score - a.trust_score
  }

  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
}

function withRows (rows) {
  return { rows }
}

function insertAgent (params) {
  const [name, type, coralAgentId, publicKey, specializationDomains, trustScore = 0.5] = params
  const now = new Date().toISOString()
  const agent = {
    id: crypto.randomUUID(),
    name,
    type,
    coral_agent_id: coralAgentId,
    public_key: publicKey,
    trust_score: Number(trustScore),
    specialization_domains: specializationDomains,
    voice_signature_hash: null,
    voice_id: null,
    status: 'active',
    created_at: now,
    updated_at: now
  }

  state.agents.push(agent)
  return withRows([agent])
}

function discoverAgents (params) {
  const [status, second, , fourth] = params
  let agents = state.agents.filter((agent) => agent.status === status)

  if (params.length >= 2 && typeof second === 'string') {
    agents = agents.filter((agent) => agent.type === second)
  }

  const minTrustScore = params.find((param) => typeof param === 'number' && param >= 0 && param <= 1)
  if (minTrustScore !== undefined) {
    agents = agents.filter((agent) => agent.trust_score >= minTrustScore)
  }

  const specializationDomains = params.find((param) => Array.isArray(param))
  if (specializationDomains) {
    agents = agents.filter((agent) =>
      specializationDomains.some((domain) => agent.specialization_domains.includes(domain))
    )
  }

  const limit = Number.isInteger(fourth) ? fourth : params.find((param) => Number.isInteger(param) && param > 1)
  agents = agents.sort(byTrustScore)

  return withRows(limit ? agents.slice(0, limit) : agents)
}

const db = {
  reset,

  async query (text, params = []) {
    const normalized = text.replace(/\s+/g, ' ').trim()

    if (normalized === 'SELECT 1 as health') {
      return withRows([{ health: 1 }])
    }

    if (normalized.startsWith('INSERT INTO agents')) {
      return insertAgent(params)
    }

    if (normalized.startsWith('DELETE FROM agents WHERE id = $1')) {
      state.agents = state.agents.filter((agent) => agent.id !== params[0])
      state.privateKeys = state.privateKeys.filter((key) => key.agent_id !== params[0])
      return withRows([])
    }

    if (normalized.startsWith('INSERT INTO agent_private_keys')) {
      const record = {
        id: crypto.randomUUID(),
        agent_id: params[0],
        encrypted_private_key: params[1],
        created_at: new Date().toISOString()
      }
      state.privateKeys.push(record)
      return withRows([record])
    }

    if (normalized.startsWith('UPDATE agents SET voice_signature_hash')) {
      const agent = state.agents.find((item) => item.id === params[0])
      if (agent) {
        agent.voice_signature_hash = params[1]
        agent.updated_at = new Date().toISOString()
      }
      return withRows(agent ? [agent] : [])
    }

    if (normalized.startsWith('SELECT * FROM agents WHERE status = $1')) {
      return discoverAgents(params)
    }

    if (normalized.startsWith('SELECT * FROM agents WHERE coral_agent_id = $1')) {
      return withRows(state.agents.filter((agent) => agent.coral_agent_id === params[0]))
    }

    if (normalized.startsWith('SELECT specialization_domains, type FROM agents WHERE id = $1')) {
      const agent = state.agents.find((item) => item.id === params[0])
      return withRows(agent ? [{ specialization_domains: agent.specialization_domains, type: agent.type }] : [])
    }

    if (normalized.startsWith('SELECT public_key, coral_agent_id, name FROM agents WHERE id = $1')) {
      const agent = state.agents.find((item) => item.id === params[0])
      return withRows(agent ? [agent] : [])
    }

    if (normalized.startsWith('SELECT coral_agent_id, name FROM agents WHERE id = $1')) {
      const agent = state.agents.find((item) => item.id === params[0])
      return withRows(agent ? [agent] : [])
    }

    if (normalized.startsWith('SELECT public_key FROM agents WHERE id = $1')) {
      const agent = state.agents.find((item) => item.id === params[0])
      return withRows(agent ? [{ public_key: agent.public_key }] : [])
    }

    if (normalized.startsWith('SELECT encrypted_private_key FROM agent_private_keys WHERE agent_id = $1')) {
      return withRows(state.privateKeys.filter((key) => key.agent_id === params[0]))
    }

    if (normalized.startsWith('INSERT INTO predictions')) {
      return db.createPrediction({
        agent_id: params[0],
        event_id: params[1],
        event_title: params[2],
        event_category: params[3],
        predicted_probability: params[4],
        rationale: params[5],
        confidence_score: params[6],
        stake_amount: params[7]
      }).then((prediction) => withRows([prediction]))
    }

    if (normalized.startsWith('SELECT * FROM predictions WHERE id = $1')) {
      return withRows(state.predictions.filter((prediction) => prediction.id === params[0]))
    }

    if (normalized.startsWith('INSERT INTO agent_communications')) {
      const record = {
        id: crypto.randomUUID(),
        from_agent_id: params[0],
        to_agent_id: params[1],
        message_type: params[2],
        encrypted_payload: params[3],
        signature_hash: params[4],
        status: params[5],
        timestamp: new Date().toISOString()
      }
      state.communications.push(record)
      return withRows([record])
    }

    if (normalized.startsWith('UPDATE agent_communications SET status = $2 WHERE id = $1')) {
      const record = state.communications.find((message) => message.id === params[0])
      if (record) {
        record.status = params[1]
      }
      return withRows(record ? [record] : [])
    }

    if (normalized.startsWith('SELECT * FROM agent_communications WHERE to_agent_id = $1')) {
      return withRows(state.communications.filter((message) =>
        message.to_agent_id === params[0] && ['sent', 'delivered'].includes(message.status)
      ))
    }

    if (normalized.startsWith('SELECT * FROM agent_communications WHERE id = $1')) {
      return withRows(state.communications.filter((message) => message.id === params[0]))
    }

    if (normalized.startsWith('SELECT ac.*, fa.name as from_agent_name, ta.name as to_agent_name')) {
      const rows = state.communications
        .filter((message) => message.from_agent_id === params[0] || message.to_agent_id === params[0])
        .map((message) => ({
          ...message,
          from_agent_name: state.agents.find((agent) => agent.id === message.from_agent_id)?.name,
          to_agent_name: state.agents.find((agent) => agent.id === message.to_agent_id)?.name
        }))
      return withRows(rows)
    }

    return withRows([])
  },

  async healthCheck () {
    return { status: 'healthy', timestamp: new Date().toISOString() }
  },

  async close () {},

  async getAgentById (agentId) {
    return state.agents.find((agent) => agent.id === agentId)
  },

  async createPrediction (predictionData) {
    const prediction = {
      id: crypto.randomUUID(),
      benchmark_run_id: predictionData.benchmark_run_id || null,
      provider: predictionData.provider || null,
      model_name: predictionData.model_name || null,
      raw_response: predictionData.raw_response || {},
      prediction_timestamp: new Date().toISOString(),
      actual_outcome: null,
      brier_score: null,
      was_correct: null,
      stake_amount: predictionData.stake_amount || 0,
      ...predictionData
    }
    state.predictions.push(prediction)
    return prediction
  },

  async calculateAgentTrustScore () {
    return 0.5
  },

  async updateAgentTrustScore (agentId, trustScore) {
    const agent = state.agents.find((item) => item.id === agentId)
    if (agent) {
      agent.trust_score = trustScore
    }
    return agent
  }
}

module.exports = db
