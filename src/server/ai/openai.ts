import OpenAI from "openai";
import { getEnv, hasOpenAI } from "@/server/config/env";

let client: OpenAI | null = null;

export function getOpenAI(): OpenAI {
  if (!hasOpenAI()) {
    throw new Error("OPENAI_API_KEY is not configured");
  }
  if (!client) {
    client = new OpenAI({ apiKey: getEnv().OPENAI_API_KEY });
  }
  return client;
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  const env = getEnv();
  const openai = getOpenAI();
  const res = await openai.embeddings.create({
    model: env.EMBEDDING_MODEL,
    input: texts,
    dimensions: env.EMBEDDING_DIMENSIONS,
  });
  return res.data.map((d) => d.embedding);
}

export async function chatJson<T>(system: string, user: string): Promise<T> {
  const openai = getOpenAI();
  const res = await openai.chat.completions.create({
    model: getEnv().CHAT_MODEL,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  const content = res.choices[0]?.message?.content;
  if (!content) throw new Error("Empty model response");
  return JSON.parse(content) as T;
}

export async function chatStream(system: string, user: string) {
  const openai = getOpenAI();
  return openai.chat.completions.create({
    model: getEnv().CHAT_MODEL,
    temperature: 0.2,
    stream: true,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
}
