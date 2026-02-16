export const config = { runtime: 'edge' };

export default async function handler(req: Request) {
  if (req.method !== 'GET') {
    return new Response('Method not allowed', { status: 405 });
  }

  // Check environment variables
  const hasGeminiKey = !!process.env.GEMINI_API_KEY;
  const hasElevenLabsKey = !!process.env.ELEVENLABS_API_KEY;

  const status = {
    status: 'ok',
    timestamp: Date.now(),
    version: process.env.npm_package_version || '0.0.0',
    environment: {
      geminiApiKey: hasGeminiKey ? 'configured' : 'missing',
      elevenLabsApiKey: hasElevenLabsKey ? 'configured' : 'missing',
    },
    ready: hasGeminiKey && hasElevenLabsKey,
  };

  return new Response(JSON.stringify(status), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}
