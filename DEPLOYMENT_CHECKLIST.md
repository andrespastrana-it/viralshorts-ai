# 🚀 DEPLOYMENT CHECKLIST

## Pre-Deployment (Before You Deploy)

### ✅ Environment Setup
- [ ] Vercel CLI installed: `npm i -g vercel`
- [ ] Vercel account created: https://vercel.com/signup
- [ ] Git repository initialized and code pushed

### ✅ API Keys Obtained
- [ ] **Gemini API Key** obtained from https://ai.google.dev/gemini-api/docs/billing
- [ ] **ElevenLabs API Key** (optional) from https://elevenlabs.io/subscription

### ✅ Local Testing Complete
- [ ] Created `.env.local` with real API keys
- [ ] Ran `vercel dev` - server starts without errors
- [ ] Tested `/api/health` - shows "ready": true
- [ ] Ran `node scripts/test-api-routes.js` - all tests pass
- [ ] Ran `pnpm build` - builds successfully
- [ ] Ran `pnpm test:run` - all 149 tests pass

---

## Deployment Steps

### Step 1: Link to Vercel

```bash
# Login to Vercel
vercel login

# Link this project to Vercel
vercel

# Follow prompts:
# - Set up "~/viralshorts-ai"? [Y/n] → Y
# - Link to existing project? [y/N] → N (unless you have one)
# - What's your project name? → viralshorts-ai (or your choice)
```

### Step 2: Add Environment Variables

**Option A: CLI (Recommended)**

```bash
# Add Gemini API Key
vercel env add GEMINI_API_KEY
# Paste your Gemini API key when prompted

# Add ElevenLabs API Key (optional)
vercel env add ELEVENLABS_API_KEY
# Paste your ElevenLabs API key when prompted
```

**Option B: Web Dashboard**

1. Go to https://vercel.com/dashboard
2. Click on your `viralshorts-ai` project
3. Go to **Settings** → **Environment Variables**
4. Add:
   - Name: `GEMINI_API_KEY`, Value: your_key
   - Name: `ELEVENLABS_API_KEY`, Value: your_key
5. Click **Save**

### Step 3: Deploy to Preview

```bash
# Deploy to preview URL (for testing)
vercel

# This creates a preview deployment like:
# https://viralshorts-ai-git-main-yourname.vercel.app
```

### Step 4: Verify Preview Deployment

```bash
# Replace with your actual preview URL
PREVIEW_URL="https://viralshorts-ai-git-main-yourname.vercel.app"

# Test health endpoint
curl $PREVIEW_URL/api/health | jq

# Should return:
# {
#   "status": "ok",
#   "environment": {
#     "geminiApiKey": "configured",
#     "elevenLabsApiKey": "configured"
#   },
#   "ready": true
# }
```

### Step 5: Test Preview

```bash
# Run automated tests against preview
TEST_URL=$PREVIEW_URL node scripts/test-api-routes.js

# Or test manually:
curl -X POST $PREVIEW_URL/api/gemini/generate \
  -H "Content-Type: application/json" \
  -d '{"prompt": "test", "model": "gemini-3-flash-preview"}'
```

### Step 6: Deploy to Production

```bash
# Deploy to production
vercel --prod

# Or push to main branch (if CI/CD is configured)
git push origin main
```

---

## Post-Deployment Verification

### ✅ Check Production Health

```bash
# Replace with your production URL
PROD_URL="https://viralshorts-ai.vercel.app"

# Test health
curl $PROD_URL/api/health | jq

# Should show:
# - "status": "ok"
# - "ready": true
# - Both API keys as "configured"
```

### ✅ Test Production API Routes

```bash
# Test text generation
curl -X POST $PROD_URL/api/gemini/generate \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Hello", "model": "gemini-3-flash-preview"}'

# Should return JSON with "text" field
```

### ✅ Verify Frontend

1. Open your production URL in browser
2. Check browser console for errors
3. Try the full workflow:
   - Generate idea
   - Create script
   - Generate video (uses API credits!)

### ✅ Verify Security Headers

```bash
# Check security headers are present
curl -I $PROD_URL | grep -E "X-Content-Type|X-Frame|X-XSS|Strict-Transport|Content-Security"

# Should see all security headers
```

---

## Quick Commands Reference

```bash
# Start local development
vercel dev

# Deploy to preview
vercel

# Deploy to production
vercel --prod

# View deployment logs
vercel logs --production

# List environment variables
vercel env ls

# Add environment variable
vercel env add KEY_NAME

# Remove environment variable
vercel env rm KEY_NAME

# Open project in browser
vercel open
```

---

## Troubleshooting Production Issues

### "Server configuration error" in production

**Cause:** Environment variables not set

**Fix:**
```bash
vercel env add GEMINI_API_KEY
vercel env add ELEVENLABS_API_KEY
vercel --prod  # Redeploy
```

### CORS errors in browser

**Cause:** Browser security blocking requests

**Fix:** Already handled by `vercel.json` headers. If still issues:
1. Check browser console for specific error
2. Verify `vercel.json` has CORS headers
3. Redeploy: `vercel --prod`

### API routes return 404

**Cause:** Vercel functions not deployed

**Fix:**
```bash
# Check if api/ folder exists
ls api/

# Redeploy
vercel --prod
```

### Tests fail in production but work locally

**Cause:** Environment variables different

**Fix:**
```bash
# Check production env vars
vercel env ls

# Compare with local
# Make sure production has the same keys as .env.local
```

---

## Domain Setup (Optional)

### Add Custom Domain

```bash
# Add a custom domain
vercel domains add yourdomain.com

# Configure DNS as instructed by Vercel
# Usually requires adding CNAME or A records
```

### Configure in Dashboard

1. Go to https://vercel.com/dashboard
2. Select your project
3. Go to **Domains**
4. Enter your domain and follow instructions

---

## You're Ready! 🎉

After completing this checklist:
- ✅ App is deployed to production
- ✅ API routes are working
- ✅ Security headers are active
- ✅ Environment variables are configured

**Your ViralShorts.ai app is LIVE!**

### Next Steps (Optional)

1. **Set up monitoring**
   - Add Sentry for error tracking
   - Enable Vercel Analytics

2. **Configure rate limiting** (when ready)
   - Set up Upstash Redis
   - Implement rate limiting middleware

3. **Enable analytics**
   - Google Analytics
   - Plausible (privacy-friendly)

4. **Share your app!**
   - Post on social media
   - Get feedback from users
   - Iterate based on usage

---

**Deployment URL:** https://viralshorts-ai.vercel.app (your actual URL will be different)

**Good luck! 🚀**
