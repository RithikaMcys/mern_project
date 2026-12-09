import "dotenv/config";

const apiKey = process.env.OPENROUTER_API_KEY;

export const isOpenRouterConfigured = Boolean(apiKey);

export async function generateText({ messages, systemInstruction }) {
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-OpenRouter-Title": "PulseWorks AI"
    },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || "openrouter/free",
      messages: [
        ...(systemInstruction
          ? [{ role: "system", content: systemInstruction }]
          : []),
        ...messages
      ]
    })
  });

  const result = await response.json();

  if (!response.ok) {
    const error = new Error(
      result.error?.message || `OpenRouter request failed (${response.status})`
    );
    error.statusCode = response.status;
    throw error;
  }

  const text = result.choices?.[0]?.message?.content;

  if (typeof text !== "string" || !text.trim()) {
    throw new Error("OpenRouter returned an empty chat response");
  }

  return text;
}
