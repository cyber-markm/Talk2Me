import { NextResponse } from "next/server";

export async function GET() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const configured =
    apiKey.length > 0 && apiKey !== "your_gemini_api_key_here";

  return NextResponse.json({
    configured,
    mode: configured ? "live" : "demo_only",
  });
}
