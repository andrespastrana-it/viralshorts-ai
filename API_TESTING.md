# ViralShorts.ai - Complete API Testing & Deployment Guide

## Table of Contents

1. [Quick Start](#quick-start)
2. [Prerequisites](#prerequisites)
3. [Environment Setup](#environment-setup)
4. [Local Development](#local-development)
5. [Testing API Routes](#testing-api-routes)
6. [Production Deployment](#production-deployment)
7. [Verification Checklist](#verification-checklist)
8. [Troubleshooting](#troubleshooting)

---

## Quick Start

```bash
# 1. Install Vercel CLI
npm i -g vercel

# 2. Configure API keys
# Edit .env.local and add your keys

# 3. Start development server
vercel dev

# 4. Test health endpoint
curl http://localhost:3000/api/health

# 5. Run automated tests
node scripts/test-api-routes.js
```

---

## Prerequisites

### Required Accounts

1. **Vercel Account**
   - Sign up at https://vercel.com
   - Install Vercel CLI: `npm i -g vercel`

2. **Google AI Studio**
   - Get API key at https://ai.google.dev/gemini-api/docs/billing
   - Required for Gemini AI features

3. **ElevenLabs Account** (Optional)
   - Get API key at https://elevenlabs.io/subscription
   - Required for ElevenLabs TTS features
   - App works without it (uses Gemini TTS as fallback)

### System Requirements

- Node.js 20+ 
- pnpm (recommended) or npm
- Git

---

## Environment Setup

### 1. Clone and Install

```bash
git clone <your-repo-url>
cd viralshorts-ai
pnpm install
```

### 2. Configure Environment Variables

Create `.env.local` in the project root:

```bash
# Required - Get from Google AI Studio
GEMINI_API_KEY=AIzaSy...your_actual_key

# Optional - Get from ElevenLabs (for premium voices)
ELEVENLABS_API_KEY=sk_...your_actual_key
```

**⚠️ IMPORTANT:** Never commit this file! It's already in `.gitignore`.

### 3. Verify Environment

Run the check script:

```bash
node -e "
const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf8');
console.log('GEMINI_API_KEY:', env.includes('GEMINI_API_KEY=') ? '✅ Set' : '❌ Missing');
console.log('ELEVENLABS_API_KEY:', env.includes('ELEVENLABS_API_KEY=') ? '✅ Set' : '⚠️ Optional');
"
```

---

## Local Development

### Start Development Server

```bash
vercel dev
```

You should see:
```
Vercel CLI 50.x
> Ready! Available at http://localhost:3000
```

The server will start:
- Frontend: http://localhost:3000
- API routes: http://localhost:3000/api/*

### Test Health Endpoint

Open a new terminal and run:

```bash
curl http://localhost:3000/api/health | jq
```

**Expected Response:**
```json
{
  "status": "ok",
  "timestamp": 1708041600000,
  "version": "0.0.0",
  "environment": {
    "geminiApiKey": "configured",
    "elevenLabsApiKey": "configured"
  },
  "ready": true
}
```

If you see `"geminiApiKey": "missing"`, check your `.env.local` file.

---

## Testing API Routes

### Option 1: Automated Testing (Recommended)

Run the comprehensive test suite:

```bash
node scripts/test-api-routes.js
```

**This will test:**
- ✅ Gemini text generation
- ✅ Gemini image generation
- ✅ Gemini audio generation
- ✅ ElevenLabs voices list
- ✅ ElevenLabs models list
- ✅ ElevenLabs settings
- ✅ ElevenLabs TTS
- ✅ Error handling (400, 405 responses)

### Option 2: Manual Testing

#### Test Gemini Text Generation

```bash
curl -X POST http://localhost:3000/api/gemini/generate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Generate a one-sentence viral video idea about a cat",
    "model": "gemini-3-flash-preview"
  }' | jq
```

**Expected:** JSON with `text` field containing the generated idea.

#### Test Gemini Image Generation

```bash
curl -X POST http://localhost:3000/api/gemini/image \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "A cute cat sitting on a laptop keyboard, cinematic lighting",
    "aspectRatio": "9:16"
  }' | jq
```

**Expected:** JSON with `image` field containing base64-encoded image.

#### Test Gemini Audio (TTS)

```bash
curl -X POST http://localhost:3000/api/gemini/audio \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Hello, this is a test of the text to speech system",
    "voiceName": "Fenrir"
  }' | jq
```

**Expected:** JSON with `audio` field containing base64-encoded audio.

#### Test ElevenLabs Voices

```bash
curl http://localhost:3000/api/elevenlabs/voices | jq
```

**Expected:** JSON with `voices` array.

#### Test ElevenLabs TTS

```bash
curl -X POST http://localhost:3000/api/elevenlabs/tts \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Hello world",
    "voiceId": "21m00Tcm4TlvDq8ikWAM",
    "settings": {
      "stability": 0.5,
      "similarityBoost": 0.8,
      "style": 0,
      "speed": 1,
      "useSpeakerBoost": true
    }
  }' | jq
```

**Expected:** JSON with `audio` field containing base64-encoded MP3.

#### Test Video Generation (Long-running)

⚠️ **Warning:** This takes 2-5 minutes and uses API credits!

```bash
curl -X POST http://localhost:3000/api/gemini/video \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "A red ball bouncing on a wooden floor",
    "quality": "fast",
    "aspectRatio": "9:16",
    "resolution": "720p",
    "generationMode": "TEXT",
    "durationSeconds": 4
  }' \
  --max-time 300 | jq
```

**Expected:** JSON with `video` field containing base64-encoded MP4.

### Option 3: Test Error Handling

#### Test Missing Environment Variables

Temporarily rename `.env.local`:

```bash
mv .env.local .env.local.backup
vercel dev
# In another terminal:
curl http://localhost:3000/api/health
# Should show: "geminiApiKey": "missing"
mv .env.local.backup .env.local
```

#### Test Input Validation

```bash
# Should return 400 - Missing prompt
curl -X POST http://localhost:3000/api/gemini/generate \
  -H "Content-Type: application/json" \
  -d '{"model": "gemini-3-flash-preview"}'

# Should return 400 - Invalid model
curl -X POST http://localhost:3000/api/gemini/generate \
  -H "Content-Type: application/json" \
  -d '{"prompt": "test", "model": "invalid-model"}'

# Should return 405 - Wrong method
curl -X GET http://localhost:3000/api/gemini/generate
```

---

## Production Deployment

### Step 1: Link Project to Vercel

```bash
vercel
```

Follow the prompts to link your project.

### Step 2: Add Environment Variables

**Option A: Via CLI**

```bash
vercel env add GEMINI_API_KEY
# Enter your Gemini API key when prompted

vercel env add ELEVENLABS_API_KEY
# Enter your ElevenLabs API key when prompted
```

**Option B: Via Dashboard**

1. Go to https://vercel.com/dashboard
2. Select your project
3. Go to Settings → Environment Variables
4. Add:
   - `GEMINI_API_KEY` = your key
   - `ELEVENLABS_API_KEY` = your key
5. Click Save

### Step 3: Deploy to Preview

```bash
vercel
```

This deploys to a preview URL (e.g., `https://your-app-git-branch.vercel.app`).

### Step 4: Test Preview Deployment

```bash
# Test health endpoint
curl https://your-preview-url.vercel.app/api/health

# Run automated tests against preview
TEST_URL=https://your-preview-url.vercel.app node scripts/test-api-routes.js
```

### Step 5: Deploy to Production

```bash
vercel --prod
```

Or push to main branch (if CI/CD is configured):

```bash
git push origin main
```

---

## Verification Checklist

### Before Deployment

- [ ] Vercel CLI installed (`vercel --version` shows version)
- [ ] `.env.local` created with API keys
- [ ] Dependencies installed (`pnpm install` completed)
- [ ] Build succeeds (`pnpm build` completes without errors)
- [ ] All 149 tests pass (`pnpm test:run`)

### Local Development Testing

- [ ] `vercel dev` starts without errors
- [ ] http://localhost:3000 loads the app
- [ ] `/api/health` returns 200 with "ready": true
- [ ] `/api/gemini/generate` returns text
- [ ] `/api/gemini/image` returns base64 image
- [ ] `/api/elevenlabs/voices` returns voices array
- [ ] `/api/elevenlabs/tts` returns base64 audio

### Production Deployment Testing

- [ ] Preview deployment succeeds
- [ ] Preview `/api/health` shows "ready": true
- [ ] Preview API routes respond correctly
- [ ] Production deployment succeeds
- [ ] Production `/api/health` shows "ready": true
- [ ] Frontend loads without console errors
- [ ] End-to-end video generation works (optional - uses credits)

### Security Verification

- [ ] Security headers present:
  ```bash
  curl -I https://your-app.vercel.app | grep -E "X-Content-Type|X-Frame|X-XSS|Strict-Transport"
  ```
- [ ] API keys not exposed in frontend
- [ ] Input validation rejects invalid data

---

## Troubleshooting

### "Server configuration error"

**Cause:** API keys not set or invalid

**Solution:**
```bash
# Check if .env.local exists
ls -la .env.local

# Verify keys are set
cat .env.local | grep -E "GEMINI|ELEVEN"

# For production, check Vercel dashboard
vercel env ls
```

### "Rate limit exceeded"

**Cause:** API quotas exceeded

**Solution:**
- Wait 1-60 minutes (depends on provider)
- Check your usage at:
  - Gemini: https://ai.google.dev/gemini-api/docs/billing
  - ElevenLabs: https://elevenlabs.io/subscription

### "Connection refused"

**Cause:** Dev server not running

**Solution:**
```bash
# Make sure vercel dev is running
vercel dev

# Check if port 3000 is free
lsof -i :3000

# Try different port
vercel dev --listen 3001
```

### Video generation timeout

**Cause:** Video takes 2-5 minutes to generate

**Solution:**
```bash
# Use longer timeout
curl --max-time 300 ...

# Or use shorter duration for testing
curl -d '{"durationSeconds": 4, ...}' ...
```

### "Cannot find module 'vercel'"

**Cause:** Vercel CLI not installed

**Solution:**
```bash
npm i -g vercel
```

### Tests failing with "Network error"

**Cause:** Server not running or API keys invalid

**Solution:**
```bash
# 1. Start server
vercel dev

# 2. In another terminal, verify health
curl http://localhost:3000/api/health

# 3. Check API keys
cat .env.local
```

### TypeScript errors

**Cause:** Dependencies missing or type mismatches

**Solution:**
```bash
# Reinstall dependencies
rm -rf node_modules pnpm-lock.yaml
pnpm install

# Run type check
pnpm typecheck
```

---

## API Reference

### Request/Response Examples

#### Gemini Text Generation

**Request:**
```json
{
  "prompt": "Generate a viral video idea",
  "model": "gemini-3-flash-preview",
  "config": {
    "responseMimeType": "application/json"
  }
}
```

**Response:**
```json
{
  "text": "A hydraulic press crushing a diamond",
  "usage": {
    "promptTokenCount": 10,
    "candidatesTokenCount": 20
  }
}
```

#### Gemini Image Generation

**Request:**
```json
{
  "prompt": "A cat on a laptop",
  "aspectRatio": "9:16"
}
```

**Response:**
```json
{
  "image": "base64EncodedImageString...",
  "mimeType": "image/png",
  "usage": {}
}
```

#### ElevenLabs TTS

**Request:**
```json
{
  "text": "Hello world",
  "voiceId": "21m00Tcm4TlvDq8ikWAM",
  "settings": {
    "stability": 0.5,
    "similarityBoost": 0.8,
    "style": 0,
    "speed": 1,
    "useSpeakerBoost": true
  }
}
```

**Response:**
```json
{
  "audio": "base64EncodedAudioString...",
  "mimeType": "audio/mpeg",
  "meta": {
    "voiceId": "21m00Tcm4TlvDq8ikWAM",
    "modelId": "eleven_multilingual_v2",
    "durationSeconds": 1.5,
    "charCount": 11,
    "requestId": "req-123",
    "timing": null
  }
}
```

---

## Cost Estimates

### Per-Operation Costs

| Operation | Cost | Notes |
|-----------|------|-------|
| Text Generation | ~$0.001-0.01 | Depends on token count |
| Image Generation | $0.039 | Flat rate per image |
| Video (Fast 720p) | $0.60-1.20 | $0.15/s × 4-8s |
| Video (Quality 1080p) | $2.40-4.80 | $0.30/s × 4-8s |
| Video (4K) | $4.80-9.60 | $0.60/s × 4-8s |
| Gemini TTS | ~$0.001-0.01 | Depends on token count |
| ElevenLabs TTS | Usage-based | Depends on your plan |

### Monthly Estimates

**Light Usage (10 videos/month):**
- ~$20-50/month

**Medium Usage (50 videos/month):**
- ~$100-250/month

**Heavy Usage (200 videos/month):**
- ~$400-1000/month

---

## Next Steps

After successful deployment:

1. **Set up monitoring** (optional):
   - Add Sentry for error tracking
   - Set up uptime monitoring

2. **Configure custom domain** (optional):
   ```bash
   vercel domains add yourdomain.com
   ```

3. **Enable analytics** (optional):
   - Vercel Analytics (built-in)
   - Google Analytics
   - Plausible (privacy-friendly)

4. **Set up rate limiting** (recommended for public deployment):
   - Use Upstash Redis for rate limiting
   - Configure per-user quotas

---

## Support

For issues or questions:

1. Check this guide first
2. Review `PRODUCTION_READINESS.md`
3. Check test files in `tests/` directory
4. Review API route implementations in `api/`

**Happy video generating! 🎬**
