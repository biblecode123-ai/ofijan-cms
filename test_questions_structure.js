
/**
 * Test: /questions API Response Shape
 * Run: node test_questions_structure.js <your-auth-token>
 */
const TOKEN = process.argv[2] || '';
const BASE = 'http://localhost:3000/api/v1';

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
  console.log(`\n🔑 Testing /questions API`);
  const res = await hit('/questions');
  
  if (!res.ok) {
    console.log(`❌ Failed: ${res.status} ${JSON.stringify(res.body)}`);
    return;
  }
  
  const data = Array.isArray(res.body) ? res.body : (res.body?.data || []);
  console.log(`✅ Fetched ${data.length} questions`);
  
  if (data.length > 0) {
    const sample = data[0];
    console.log(`--- Keys in first question:`, Object.keys(sample).join(', '));
    console.log(`--- exam_id:`, sample.exam_id);
    console.log(`--- exam:`, sample.exam ? Object.keys(sample.exam) : 'MISSING');
  }
}

main();
