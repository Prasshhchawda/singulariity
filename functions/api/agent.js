export async function onRequest({ request, env }) {
  let apiOrigin;
  try {
    apiOrigin = new URL(env.API_ORIGIN);
  } catch {
    return Response.json(
      { error: "The AI service is not configured." },
      { status: 503 },
    );
  }

  if (apiOrigin.protocol !== "https:") {
    return Response.json(
      { error: "The AI service origin must use HTTPS." },
      { status: 503 },
    );
  }

  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL(
    `${incomingUrl.pathname}${incomingUrl.search}`,
    apiOrigin,
  );
  return fetch(new Request(upstreamUrl, request));
}
