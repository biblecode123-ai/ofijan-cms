/**
 * Test: Exam Questions API Response Shapes
 * Run: node test_questions_api.js <your-auth-token>
 * Get token from browser localStorage: localStorage.getItem('token')
 */
const TOKEN = process.argv[2] || '';
const BASE = 'https://ofijan.barakaagroplc.com/api';
const EXAM_ID = 10022;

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

function describeBody(body) {
  if (!body) return 'null';
  if (Array.isArray(body)) return `Array[${body.length}]`;
  const keys = Object.keys(body);
  const eq = body.exam_questions;
  const q  = body.questions;
  const d  = body.data;
  let detail = `{${keys.join(',')}}`;
  if (eq !== undefined) detail += ` | exam_questions=${Array.isArray(eq)?eq.length:'not-array'}`;
  if (q  !== undefined) detail += ` | questions=${Array.isArray(q)?q.length:'not-array'}`;
  if (d  !== undefined) detail += ` | data=${Array.isArray(d)?'Array['+d.length+']':typeof d}`;
  return detail.slice(0, 300);
}

async function main() {
  console.log(`\n🔑 Token: ${TOKEN ? TOKEN.slice(0,20)+'...' : 'NONE (will get 401s)'}`);
  console.log(`📋 Testing exam ID: ${EXAM_ID}\n`);

  const endpoints = [
    `/exams/${EXAM_ID}/questions`,
    `/admin/exams/${EXAM_ID}`,
    `/exams/${EXAM_ID}`,
    `/teacher/exams/${EXAM_ID}`,
    `/exams/${EXAM_ID}/question-analytics`,
  ];

  for (const ep of endpoints) {
    const res = await hit(ep);
    const info = res.ok ? describeBody(res.body) : `ERROR: ${res.body?.message || res.error || res.status}`;
    console.log(`${res.ok ? '✅' : '❌'} [${res.status}] ${ep}`);
    console.log(`     ${info}\n`);
  }

  // Extra: if /exams/{id}/questions works, show first question shape
  if (TOKEN) {
    const qRes = await hit(`/exams/${EXAM_ID}/questions`);
    if (qRes.ok && qRes.body) {
      const qs = qRes.body.exam_questions || qRes.body.questions || (Array.isArray(qRes.body) ? qRes.body : null);
      if (qs && qs.length > 0) {
        console.log('--- First question item keys:', Object.keys(qs[0]).join(', '));
        if (qs[0].question) console.log('--- Inner question keys:', Object.keys(qs[0].question).join(', '));
      }
    }
  }
}

main();
