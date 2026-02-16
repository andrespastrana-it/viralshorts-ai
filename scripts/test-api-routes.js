#!/usr/bin/env node

/**
 * API Routes Testing Script
 * Tests all serverless API routes to verify they're working
 */

const http = require('http');
const https = require('https');

const BASE_URL = 'http://localhost:3000';
const TESTS = [];
let passed = 0;
let failed = 0;

// Helper function to make HTTP requests
function makeRequest(path, method = 'GET', data = null, timeout = 30000) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: timeout,
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, data: parsed });
        } catch {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

// Test helper
async function test(name, fn) {
  try {
    await fn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (error) {
    console.log(`❌ ${name}`);
    console.log(`   Error: ${error.message}`);
    failed++;
  }
}

// Check if server is running
async function checkServer() {
  try {
    await makeRequest('/api/health', 'GET', null, 5000);
    return true;
  } catch {
    return false;
  }
}

console.log('\n🧪 ViralShorts.ai API Route Testing\n');
console.log('=' .repeat(50));
console.log(`Base URL: ${BASE_URL}\n`);

(async () => {
  // Check if server is running
  const isRunning = await checkServer();
  if (!isRunning) {
    console.log('\n❌ Server is not running!');
    console.log('\nTo start the development server, run:');
    console.log('  vercel dev');
    console.log('\nOr if you haven\'t linked the project yet:');
    console.log('  vercel');
    console.log('\nMake sure you have set your API keys in .env.local:');
    console.log('  GEMINI_API_KEY=your_key');
    console.log('  ELEVENLABS_API_KEY=your_key\n');
    process.exit(1);
  }

  console.log('✅ Server is running\n');

  // Test Gemini Routes
  console.log('\n📡 Testing Gemini API Routes\n');
  console.log('-'.repeat(50));

  await test('POST /api/gemini/generate - Text generation', async () => {
    const response = await makeRequest('/api/gemini/generate', 'POST', {
      prompt: 'Generate a one-sentence viral video idea',
      model: 'gemini-3-flash-preview',
    });
    
    if (response.status === 500 && response.data?.error?.includes('configuration')) {
      throw new Error('Server configuration error - API key not set');
    }
    
    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}: ${JSON.stringify(response.data)}`);
    }
    
    if (!response.data.text) {
      throw new Error('Response missing "text" field');
    }
  });

  await test('POST /api/gemini/image - Image generation', async () => {
    const response = await makeRequest('/api/gemini/image', 'POST', {
      prompt: 'A cute cat sitting on a laptop',
      aspectRatio: '9:16',
    }, 60000);
    
    if (response.status === 500 && response.data?.error?.includes('configuration')) {
      throw new Error('Server configuration error - API key not set');
    }
    
    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }
    
    if (!response.data.image) {
      throw new Error('Response missing "image" field');
    }
  });

  await test('POST /api/gemini/audio - TTS generation', async () => {
    const response = await makeRequest('/api/gemini/audio', 'POST', {
      text: 'Hello world',
      voiceName: 'Fenrir',
    });
    
    if (response.status === 500 && response.data?.error?.includes('configuration')) {
      throw new Error('Server configuration error - API key not set');
    }
    
    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }
    
    if (!response.data.audio) {
      throw new Error('Response missing "audio" field');
    }
  });

  // Note: Video generation takes 2-5 minutes, so we skip it in automated tests
  console.log('\n⏭️  Skipping /api/gemini/video (takes 2-5 minutes)');
  console.log('   Run manually with: curl -X POST http://localhost:3000/api/gemini/video -H "Content-Type: application/json" -d \'{...}\' --max-time 300');

  // Test ElevenLabs Routes
  console.log('\n\n📡 Testing ElevenLabs API Routes\n');
  console.log('-'.repeat(50));

  await test('GET /api/elevenlabs/voices - List voices', async () => {
    const response = await makeRequest('/api/elevenlabs/voices');
    
    if (response.status === 500 && response.data?.error?.includes('configuration')) {
      throw new Error('Server configuration error - API key not set');
    }
    
    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }
    
    if (!Array.isArray(response.data.voices)) {
      throw new Error('Response missing "voices" array');
    }
  });

  await test('GET /api/elevenlabs/models - List models', async () => {
    const response = await makeRequest('/api/elevenlabs/models');
    
    if (response.status === 500 && response.data?.error?.includes('configuration')) {
      throw new Error('Server configuration error - API key not set');
    }
    
    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }
    
    if (!Array.isArray(response.data.models)) {
      throw new Error('Response missing "models" array');
    }
  });

  await test('GET /api/elevenlabs/settings - Default settings', async () => {
    const response = await makeRequest('/api/elevenlabs/settings');
    
    if (response.status === 500 && response.data?.error?.includes('configuration')) {
      throw new Error('Server configuration error - API key not set');
    }
    
    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }
    
    if (!response.data.settings) {
      throw new Error('Response missing "settings" field');
    }
  });

  await test('POST /api/elevenlabs/tts - Text-to-speech', async () => {
    const response = await makeRequest('/api/elevenlabs/tts', 'POST', {
      text: 'Hello world',
      voiceId: '21m00Tcm4TlvDq8ikWAM',
      settings: {
        stability: 0.5,
        similarityBoost: 0.8,
        style: 0,
        speed: 1,
        useSpeakerBoost: true,
      },
    });
    
    if (response.status === 500 && response.data?.error?.includes('configuration')) {
      throw new Error('Server configuration error - API key not set');
    }
    
    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }
    
    if (!response.data.audio) {
      throw new Error('Response missing "audio" field');
    }
  });

  // Test Error Handling
  console.log('\n\n🛡️  Testing Error Handling\n');
  console.log('-'.repeat(50));

  await test('POST /api/gemini/generate - Missing prompt (400)', async () => {
    const response = await makeRequest('/api/gemini/generate', 'POST', {
      model: 'gemini-3-flash-preview',
    });
    
    if (response.status !== 400) {
      throw new Error(`Expected 400, got ${response.status}`);
    }
  });

  await test('POST /api/gemini/generate - Wrong method (405)', async () => {
    const response = await makeRequest('/api/gemini/generate', 'GET');
    
    if (response.status !== 405) {
      throw new Error(`Expected 405, got ${response.status}`);
    }
  });

  // Summary
  console.log('\n' + '='.repeat(50));
  console.log(`\n📊 Test Results:`);
  console.log(`   ✅ Passed: ${passed}`);
  console.log(`   ❌ Failed: ${failed}`);
  console.log(`   📈 Total: ${passed + failed}\n`);

  if (failed > 0) {
    console.log('⚠️  Some tests failed. Check the error messages above.\n');
    
    // Check for common issues
    const hasConfigError = failed > 0;
    if (hasConfigError) {
      console.log('💡 Common issues:');
      console.log('   1. API keys not set in .env.local');
      console.log('   2. Invalid API keys');
      console.log('   3. Rate limits exceeded\n');
      console.log('To fix:');
      console.log('   1. Add your API keys to .env.local:');
      console.log('      GEMINI_API_KEY=your_key');
      console.log('      ELEVENLABS_API_KEY=your_key');
      console.log('   2. Restart the dev server: vercel dev\n');
    }
    
    process.exit(1);
  } else {
    console.log('🎉 All tests passed!\n');
    process.exit(0);
  }
})();
