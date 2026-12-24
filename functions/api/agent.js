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

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) {
    return Response.json({ error: "The AI service is not configured." }, { status: 503 });
  }

  const accessToken = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!accessToken) {
    return Response.json({ error: "Sign in to use the AI team." }, { status: 401 });
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
    return Response.json({ error: "Authentication is not configured." }, { status: 503 });
  }

  const authResponse = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!authResponse.ok) {
    return Response.json({ error: "Your sign-in has expired. Please reconnect." }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Request body must be a JSON object." }, { status: 400 });
  }

  if ("titlePrompt" in body) {
    if (
      typeof body.titlePrompt !== "string" ||
      !body.titlePrompt.trim() ||
      body.titlePrompt.length > 4000
    ) {
      return Response.json(
        { error: "A non-empty message under 4000 characters is required." },
        { status: 400 },
      );
    }

    const geminiModel = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    let titleResponse;
    try {
      titleResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text: "Create a specific, concise title for the user's conversation. Return only 3 to 6 words, with no quotes or explanation. Describe the user's actual topic, not a generic chat label.",
              }],
            },
            contents: [{
              role: "user",
              parts: [{ text: body.titlePrompt.trim() }],
            }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 48 },
          }),
        },
      );
    } catch (error) {
      console.error("Gemini title request failed", error);
      return Response.json(
        { error: "The title service could not be reached." },
        { status: 502 },
      );
    }

    if (!titleResponse.ok) {
      console.error("Gemini title API error:", titleResponse.status);
      return Response.json(
        { error: "The title service could not generate a title." },
        { status: 502 },
      );
    }

    let titleResult;
    try {
      titleResult = await titleResponse.json();
    } catch {
      return Response.json(
        { error: "The title service returned an invalid response." },
        { status: 502 },
      );
    }

    const title = titleResult?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text)
      .filter(Boolean)
      .join("")
      .trim();
    if (!title) {
      return Response.json(
        { error: "The title service returned an empty title." },
        { status: 502 },
      );
    }
    return Response.json({ title });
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
    return Response.json(
      { error: "A valid conversation history is required." },
      { status: 400 },
    );
  }

  const geminiModel = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:streamGenerateContent?alt=sse`;
  const requestOptions = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": env.GEMINI_API_KEY,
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

  let response;
  try {
    response = await fetch(geminiUrl, requestOptions);
  } catch (error) {
    console.error("Gemini request failed", error);
    return Response.json({ error: "The AI service could not be reached." }, { status: 502 });
  }

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Gemini API error:", response.status, errorText);

    return Response.json(
      { error: "Gemini API failed", details: errorText },
      { status: 502 },
    );
  }

  return new Response(response.body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}
