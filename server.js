import express from 'express'
import { GoogleGenAI } from '@google/genai'
import dotenv from 'dotenv'

dotenv.config()

const app = express()
app.use(express.json())

const PORT = process.env.PORT || 3001
const FRONTEND_URL = process.env.FRONTEND_URL

app.use((req, res, next) => {
  const origin = req.headers.origin
  if (FRONTEND_URL && origin === FRONTEND_URL) {
    res.setHeader('Access-Control-Allow-Origin', FRONTEND_URL)
  } else if (!FRONTEND_URL) {
    res.setHeader('Access-Control-Allow-Origin', '*')
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, apikey')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

app.get('/', (_req, res) => res.json({ status: 'ok', service: 'Singularity backend' }))

app.post('/api/agent', async (req, res) => {
  try {
    const { task, agentName, agentRole, previousResults = [] } = req.body

    if (!task || !agentName || !agentRole) {
      return res.status(400).json({ error: 'Task, agent name, and role are required.' })
    }

    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' })
    }

    const ai = new GoogleGenAI({ apiKey })
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      contents: `
You are the ${agentName} in the Singularity AI team.
Your responsibility: ${agentRole}

Business task:
${task}

Results from agents who worked before you:
${JSON.stringify(previousResults, null, 2)}

Do your own role-specific analysis.
State your findings, recommended actions, assumptions, and blockers.
Do not claim to have performed real-world actions you did not perform.
`,
    })

    res.json({ reply: response.text || 'No response returned.' })
  } catch (error) {
    console.error('Agent request failed:', error)
    res.status(502).json({ error: 'The AI provider is temporarily unavailable. Please retry.' })
  }
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Singularity backend listening on port ${PORT}`)
})
