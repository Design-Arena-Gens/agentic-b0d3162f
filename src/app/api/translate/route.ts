import { NextResponse } from "next/server";

interface TranslateRequestBody {
  text?: string;
  targetLanguages?: string[];
  sourceLanguage?: string;
}

const DEFAULT_TARGETS = ["en", "es", "fr"];
const DEFAULT_ENDPOINT = "https://libretranslate.com/translate";

type LibreTranslateResponse = {
  translatedText: string;
  detectedLanguage?: {
    language: string;
    confidence?: number;
  };
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TranslateRequestBody;
    const text = body.text?.trim();

    if (!text) {
      return NextResponse.json(
        { error: "Text is required for translation." },
        { status: 400 }
      );
    }

    const targets =
      body.targetLanguages && body.targetLanguages.length > 0
        ? Array.from(new Set(body.targetLanguages.map((lang) => lang.trim())))
        : DEFAULT_TARGETS;

    const endpoint =
      process.env.LIBRETRANSLATE_URL?.trim() || DEFAULT_ENDPOINT;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);

    let detectedLanguage = "auto";
    let results: {
      target: string;
      translatedText: string;
      confidence: number | null;
    }[] = [];

    try {
      results = await Promise.all(
        targets.map(async (target) => {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              q: text,
              source: body.sourceLanguage?.trim() || "auto",
              target,
              format: "text",
            }),
            signal: controller.signal,
            cache: "no-store",
          });

          if (!response.ok) {
            throw new Error(
              `Translation request failed with ${response.status}`
            );
          }

          const data = (await response.json()) as LibreTranslateResponse;
          detectedLanguage =
            data.detectedLanguage?.language?.toLowerCase() ?? detectedLanguage;

          return {
            target,
            translatedText: data.translatedText,
            confidence: data.detectedLanguage?.confidence ?? null,
          };
        })
      );
    } finally {
      clearTimeout(timeout);
    }

    const translations = results.reduce<Record<string, string>>(
      (acc, item) => {
        acc[item.target] = item.translatedText;
        return acc;
      },
      {}
    );

    return NextResponse.json({
      text,
      detectedLanguage,
      translations,
    });
  } catch (error) {
    console.error("Translation API error", error);
    return NextResponse.json(
      {
        error: "Translation service unavailable.",
        message:
          error instanceof Error ? error.message : "Unexpected translation error",
      },
      { status: 503 }
    );
  }
}
