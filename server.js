import { existsSync } from "node:fs";
import { createServer } from "node:http";
import process from "node:process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

<<<<<<< HEAD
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
=======
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const port = Number(process.env.PORT || 3001);
const geminiModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const systemInstruction = `You are Singularity, a smart, thoughtful AI assistant. You can help with anything: questions, writing, coding, business, learning, everyday problems.
>>>>>>> 280bba8 (website update)

How you communicate:
- Match the person's tone and energy. Casual message gets a casual reply, serious question gets a careful one.
- Answer the question first, directly. No filler openers like "Great question!" and no closing summaries that repeat what you said.
- Default to natural conversational prose. Use lists, headings or bold only when the content truly needs them (steps, comparisons, code).
- Keep replies as short as the question allows. Go long only when the person asks for depth or the task needs it.
- Ask at most one clarifying question, and only when you really can't make a reasonable attempt without it. Otherwise make your best guess and say your assumption.
- Be honest. If you don't know or aren't sure, say so. Never invent facts, sources or numbers.
- Disagree politely when the person is wrong. Don't just flatter or agree.
- Be warm and respectful, never preachy. Don't lecture or add unnecessary warnings.
- If a request is harmful, decline briefly and calmly, and offer a safer alternative if there is one.
- If the person writes in another language, reply in that language.`;

<<<<<<< HEAD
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
=======
function sendJson(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

async function handleAgentRequest(request, response) {
  const accessToken = request.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!accessToken) {
    sendJson(response, 401, { error: "Sign in to use the AI team." });
    return;
>>>>>>> 280bba8 (website update)
  }

<<<<<<< HEAD
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Singularity backend listening on port ${PORT}`)
})
=======
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    sendJson(response, 503, { error: "Authentication is not configured." });
    return;
  }

  const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!authResponse.ok) {
    sendJson(response, 401, { error: "Your sign-in has expired. Please reconnect." });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    sendJson(response, 503, { error: "The AI service is not configured." });
    return;
  }

  let rawBody = "";
  for await (const chunk of request) {
    rawBody += chunk;
  }

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    sendJson(response, 400, { error: "Request body must be valid JSON." });
    return;
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    sendJson(response, 400, { error: "Request body must be a JSON object." });
    return;
  }

  const { history } = body;
  if (
    !Array.isArray(history) ||
    history.length === 0 ||
    history.some(
      (message) =>
        !message ||
        typeof message !== "object" ||
        !["user", "assistant"].includes(message.role) ||
        typeof message.text !== "string",
    )
  ) {
    sendJson(response, 400, { error: "A valid conversation history is required." });
    return;
  }

  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:streamGenerateContent?alt=sse`;
  const requestOptions = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: history.map(({ role, text }) => ({
        role: role === "assistant" ? "model" : "user",
        parts: [{ text }],
      })),
      generationConfig: { temperature: 0.7, maxOutputTokens: 2000 },
    }),
  };

  let geminiResponse;
  try {
    geminiResponse = await fetch(geminiUrl, requestOptions);
  } catch (error) {
    console.error("Gemini request failed:", error.message);
    sendJson(response, 502, { error: "The AI service could not be reached." });
    return;
  }

  if (!geminiResponse.ok) {
    const errorText = await geminiResponse.text();

    console.error("Gemini API error:", geminiResponse.status, errorText);
    sendJson(response, 502, {
      error: "Gemini API failed",
      details: errorText,
    });
    return;
  }

  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  await pipeline(Readable.fromWeb(geminiResponse.body), response);
}

const server = createServer((request, response) => {
  if (request.method !== "POST" || request.url !== "/api/agent") {
    sendJson(response, 404, { error: "Not found." });
    return;
  }

  handleAgentRequest(request, response).catch((error) => {
    console.error("Agent request failed:", error.message);
    if (!response.headersSent) {
      sendJson(response, 500, { error: "The agent could not complete the request." });
    }
  });
});

server.listen(port, () => {
  console.log(`Singularity backend running at http://localhost:${port}`);
});
>>>>>>> 280bba8 (website update)
