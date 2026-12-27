import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import express from "express";
import process from "node:process";

dotenv.config({ path: ".env.local" });
dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3001);
const frontendUrl = process.env.FRONTEND_URL;
const geminiModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const guestRateLimit = 10;
const guestRateWindowMs = 60 * 60 * 1000;
const guestRequestsByIp = new Map();
let lastGuestRateCleanup = 0;
const systemInstruction = `You are Singularity, a smart, thoughtful AI assistant. You can help with anything: questions, writing, coding, business, learning, everyday problems.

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

app.set("trust proxy", 1);

function consumeGuestRequest(ip, now = Date.now()) {
  if (now - lastGuestRateCleanup >= guestRateWindowMs) {
    for (const [address, requestWindow] of guestRequestsByIp) {
      if (requestWindow.resetAt <= now) guestRequestsByIp.delete(address);
    }
    lastGuestRateCleanup = now;
  }

  const requestWindow = guestRequestsByIp.get(ip);
  if (!requestWindow || requestWindow.resetAt <= now) {
    guestRequestsByIp.set(ip, {
      count: 1,
      resetAt: now + guestRateWindowMs,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (requestWindow.count >= guestRateLimit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((requestWindow.resetAt - now) / 1000),
    };
  }

  requestWindow.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

app.use((request, response, next) => {
  const origin = request.get("origin");
  if (frontendUrl) {
    if (origin === frontendUrl) {
      response.setHeader("Access-Control-Allow-Origin", frontendUrl);
      response.setHeader("Vary", "Origin");
    }
  } else {
    response.setHeader("Access-Control-Allow-Origin", "*");
  }
  response.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, apikey",
  );
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (request.method === "OPTIONS") {
    response.sendStatus(204);
    return;
  }
  next();
});

app.use(express.json({ limit: "1mb" }));

function health(_request, response) {
  response.json({ status: "ok", service: "Singularity backend" });
}

app.get("/", health);
app.get("/health", health);

app.post("/api/agent", async (request, response) => {
  try {
    const accessToken = request.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (accessToken) {
      const supabaseUrl = process.env.VITE_SUPABASE_URL;
      const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
      if (!supabaseUrl || !supabaseKey) {
        response.status(503).json({ error: "Authentication is not configured." });
        return;
      }

      const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (!authResponse.ok) {
        response
          .status(401)
          .json({ error: "Your sign-in has expired. Please reconnect." });
        return;
      }
    } else {
      const { allowed, retryAfterSeconds } = consumeGuestRequest(request.ip);
      if (!allowed) {
        response.setHeader("Retry-After", String(retryAfterSeconds));
        response.status(429).json({
          error: "Guest chat limit reached. Please try again after the hourly limit resets.",
        });
        return;
      }
    }

    if (
      request.body &&
      typeof request.body === "object" &&
      "titlePrompt" in request.body
    ) {
      if (!accessToken) {
        response.status(401).json({ error: "Sign in to save conversation titles." });
        return;
      }

      const titlePrompt = request.body.titlePrompt;
      if (
        typeof titlePrompt !== "string" ||
        !titlePrompt.trim() ||
        titlePrompt.length > 4000
      ) {
        response
          .status(400)
          .json({ error: "A non-empty message under 4000 characters is required." });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        response.status(503).json({ error: "The AI service is not configured." });
        return;
      }

      const ai = new GoogleGenAI({ apiKey });
      const titleResult = await ai.models.generateContent({
        model: geminiModel,
        contents: [{
          role: "user",
          parts: [{ text: titlePrompt.trim() }],
        }],
        config: {
          systemInstruction:
            "Create a specific, concise title for the user's conversation. Return only 3 to 6 words, with no quotes or explanation. Describe the user's actual topic, not a generic chat label.",
          temperature: 0.2,
          maxOutputTokens: 48,
        },
      });
      const title = titleResult.text?.trim();
      if (!title) {
        response.status(502).json({ error: "The title service returned an empty title." });
        return;
      }
      response.json({ title });
      return;
    }

    const history = request.body?.history;
    const guestHistorySize = Array.isArray(history)
      ? history.reduce(
          (total, message) =>
            total + (typeof message?.text === "string" ? message.text.length : 0),
          0,
        )
      : 0;
    if (
      !Array.isArray(history) ||
      history.length === 0 ||
      history.some(
        (message) =>
          !message ||
          typeof message !== "object" ||
          !["user", "assistant"].includes(message.role) ||
          typeof message.text !== "string" ||
          (!accessToken && message.text.length > 4000),
      )
    ) {
      response
        .status(400)
        .json({ error: "A valid conversation history is required." });
      return;
    }

    if (
      !accessToken &&
      (history.length > 20 || guestHistorySize > 40000)
    ) {
      response.status(400).json({
        error: "Guest chat history is too long. Start a new conversation to continue.",
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      response.status(503).json({ error: "The AI service is not configured." });
      return;
    }

    const ai = new GoogleGenAI({ apiKey });
    const stream = await ai.models.generateContentStream({
      model: geminiModel,
      contents: history.map(({ role, text }) => ({
        role: role === "assistant" ? "model" : "user",
        parts: [{ text }],
      })),
      config: {
        systemInstruction,
        temperature: 0.7,
        maxOutputTokens: 2000,
      },
    });

    response.status(200).set({
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    response.flushHeaders();

    for await (const chunk of stream) {
      if (response.destroyed) break;
      response.write(`data: ${JSON.stringify(chunk)}\n\n`);
    }
    if (!response.destroyed) response.end();
  } catch (error) {
    console.error("Agent request failed:", error.message);
    if (response.headersSent) {
      response.write(
        `data: ${JSON.stringify({ error: { message: "The AI stream failed. Please retry." } })}\n\n`,
      );
      response.end();
      return;
    }
    response
      .status(502)
      .json({ error: "The AI provider is temporarily unavailable. Please retry." });
  }
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Singularity backend listening on port ${port}`);
});
