/**
 * Test: Question-specific API Endpoints
 * Run: node test_questions_endpoints.js <your-auth-token>
 */
const TOKEN = process.argv[2] || '';
const BASE = 'https://ofijan.barakaagroplc.com/api';

async function hit(path) {
  const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
  if (TOKEN) headers['Authorization'] = `Bearer ${TOKEN}`;
  try {
    const r = await fetch(BASE + path, { headers });
    const body = await r.json().catch(() => null);
    return { status: r.status, ok: r.ok, body };
  } catch (e) {
    return { status: 0, ok: false, error: e.message };
  }
}

async function main() {
  console.log(`\n🔑 Token: ${TOKEN ? TOKEN.slice(0,20)+'...' : 'NONE'}`);
  
  const endpoints = [
    // Public / General Question Endpoints
    { path: '/questions', label: 'Get All Questions (Public)' },
    { path: '/questions/random', label: 'Get Random Question' },
    { path: '/questions/approved', label: 'Get Approved Questions' },
    { path: '/questions/statistics', label: 'Question Statistics' },
    
    // Topic related
    { path: '/questions/topic/1', label: 'Questions by Topic (ID: 1)' },
    { path: '/questions/topic/1/all', label: 'All Questions by Topic (ID: 1)' },
    
    // Type related
    { path: '/questions/type/mcq', label: 'Questions by Type (mcq)' },
    
    // Search
    { path: '/questions/search?query=biology', label: 'Search Questions (Biology)' },
    
    // Admin/Teacher specific (Expected 401 without token)
    { path: '/questions/pending', label: 'Pending Questions (Protected)' },
  ];

  for (const ep of endpoints) {
    const res = await hit(ep.path);
    const statusIcon = res.ok ? '✅' : '❌';
    console.log(`${statusIcon} [${res.status}] ${ep.label} (${ep.path})`);
    if (res.ok && res.body) {
      if (Array.isArray(res.body)) {
        console.log(`     Response: Array[${res.body.length}]`);
      } else if (res.body.data && Array.isArray(res.body.data)) {
        console.log(`     Response: data=Array[${res.body.data.length}]`);
      } else {
        console.log(`     Response: ${JSON.stringify(res.body).slice(0, 100)}...`);
      }
    } else if (!res.ok) {
      console.log(`     Error: ${res.body?.message || res.error || 'No message'}`);
    }
    console.log('');
  }
}

main();
