import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (process.env.LARAVEL_API_URL || "https://ofijan.barakaagroplc.com").replace(/\/api\/?$/, "");
const NODEJS_BACKEND_URL = process.env.NODEJS_BACKEND_URL || "";

const MOCK_DEPARTMENTS = [
  { id: 1, name: "Civil Engineering", college_id: 1, college: { id: 1, name: "College of Engineering" }, description: "Civil and structural engineering", exams_count: 5, created_at: "2024-02-01T00:00:00Z" },
  { id: 2, name: "Electrical Engineering", college_id: 1, college: { id: 1, name: "College of Engineering" }, description: "Electrical and electronics engineering", exams_count: 4, created_at: "2024-02-05T00:00:00Z" },
  { id: 3, name: "Mechanical Engineering", college_id: 1, college: { id: 1, name: "College of Engineering" }, description: "Mechanical and manufacturing engineering", exams_count: 3, created_at: "2024-02-10T00:00:00Z" },
  { id: 4, name: "Software Engineering", college_id: 9, college: { id: 9, name: "College of Computing" }, description: "Software development and engineering", exams_count: 6, created_at: "2024-02-15T00:00:00Z" },
  { id: 5, name: "Medicine", college_id: 2, college: { id: 2, name: "College of Health Sciences" }, description: "General medicine and surgery", exams_count: 8, created_at: "2024-02-20T00:00:00Z" },
  { id: 6, name: "Nursing", college_id: 14, college: { id: 14, name: "College of Nursing" }, description: "Nursing and midwifery", exams_count: 4, created_at: "2024-03-01T00:00:00Z" },
  { id: 7, name: "Business Administration", college_id: 3, college: { id: 3, name: "College of Business" }, description: "Business management and administration", exams_count: 3, created_at: "2024-03-05T00:00:00Z" },
  { id: 8, name: "Accounting", college_id: 3, college: { id: 3, name: "College of Business" }, description: "Accounting and finance", exams_count: 2, created_at: "2024-03-10T00:00:00Z" },
  { id: 9, name: "Computer Science", college_id: 9, college: { id: 9, name: "College of Computing" }, description: "Computer science and programming", exams_count: 7, created_at: "2024-03-15T00:00:00Z" },
  { id: 10, name: "Information Technology", college_id: 9, college: { id: 9, name: "College of Computing" }, description: "IT and network administration", exams_count: 4, created_at: "2024-03-20T00:00:00Z" },
  { id: 11, name: "Pharmacy", college_id: 13, college: { id: 13, name: "College of Pharmacy" }, description: "Pharmaceutical sciences", exams_count: 5, created_at: "2024-04-01T00:00:00Z" },
  { id: 12, name: "Architecture", college_id: 12, college: { id: 12, name: "College of Architecture" }, description: "Architecture and design", exams_count: 3, created_at: "2024-04-05T00:00:00Z" },
  { id: 13, name: "Agriculture", college_id: 5, college: { id: 5, name: "College of Agriculture" }, description: "Agricultural science", exams_count: 2, created_at: "2024-04-10T00:00:00Z" },
  { id: 14, name: "Law", college_id: 6, college: { id: 6, name: "College of Law" }, description: "Legal studies", exams_count: 4, created_at: "2024-04-15T00:00:00Z" },
  { id: 15, name: "Education", college_id: 4, college: { id: 4, name: "College of Education" }, description: "Teacher education", exams_count: 3, created_at: "2024-04-20T00:00:00Z" },
  { id: 16, name: "Environmental Health", college_id: 18, college: { id: 18, name: "College of Public Health" }, description: "Environmental health sciences", exams_count: 2, created_at: "2024-05-01T00:00:00Z" },
  { id: 17, name: "Economics", college_id: 17, college: { id: 17, name: "College of Economics" }, description: "Economics and econometrics", exams_count: 3, created_at: "2024-05-05T00:00:00Z" },
  { id: 18, name: "Journalism", college_id: 16, college: { id: 16, name: "College of Journalism" }, description: "Mass communication", exams_count: 2, created_at: "2024-05-10T00:00:00Z" },
  { id: 19, name: "Physics", college_id: 7, college: { id: 7, name: "College of Natural Sciences" }, description: "Physics and astronomy", exams_count: 4, created_at: "2024-05-15T00:00:00Z" },
  { id: 20, name: "Chemistry", college_id: 7, college: { id: 7, name: "College of Natural Sciences" }, description: "Chemistry and biochemistry", exams_count: 5, created_at: "2024-05-20T00:00:00Z" },
  { id: 21, name: "Biology", college_id: 7, college: { id: 7, name: "College of Natural Sciences" }, description: "Biological sciences", exams_count: 4, created_at: "2024-05-25T00:00:00Z" },
  { id: 22, name: "Mathematics", college_id: 7, college: { id: 7, name: "College of Natural Sciences" }, description: "Mathematics and statistics", exams_count: 3, created_at: "2024-06-01T00:00:00Z" },
  { id: 23, name: "Veterinary Medicine", college_id: 11, college: { id: 11, name: "College of Veterinary Medicine" }, description: "Animal health and veterinary science", exams_count: 3, created_at: "2024-06-05T00:00:00Z" },
  { id: 24, name: "Geology", college_id: 24, college: { id: 24, name: "College of Mining" }, description: "Geology and mining", exams_count: 2, created_at: "2024-06-10T00:00:00Z" },
  { id: 25, name: "Food Science", college_id: 23, college: { id: 23, name: "College of Food Science" }, description: "Food technology and nutrition", exams_count: 3, created_at: "2024-06-15T00:00:00Z" },
  { id: 26, name: "Psychology", college_id: 8, college: { id: 8, name: "College of Social Sciences" }, description: "Psychology and counseling", exams_count: 2, created_at: "2024-06-20T00:00:00Z" },
  { id: 27, name: "Sociology", college_id: 8, college: { id: 8, name: "College of Social Sciences" }, description: "Sociology and anthropology", exams_count: 2, created_at: "2024-06-25T00:00:00Z" },
  { id: 28, name: "Chemical Engineering", college_id: 1, college: { id: 1, name: "College of Engineering" }, description: "Chemical process engineering", exams_count: 3, created_at: "2024-07-01T00:00:00Z" },
  { id: 29, name: "Public Health", college_id: 18, college: { id: 18, name: "College of Public Health" }, description: "Public health administration", exams_count: 3, created_at: "2024-07-05T00:00:00Z" },
  { id: 30, name: "Sports Science", college_id: 19, college: { id: 19, name: "College of Sports Science" }, description: "Physical education", exams_count: 2, created_at: "2024-07-10T00:00:00Z" },
  { id: 31, name: "Marine Biology", college_id: 21, college: { id: 21, name: "College of Marine Science" }, description: "Marine and aquatic science", exams_count: 2, created_at: "2024-07-15T00:00:00Z" },
  { id: 32, name: "Aviation Management", college_id: 22, college: { id: 22, name: "College of Aviation" }, description: "Aviation and airport management", exams_count: 2, created_at: "2024-07-20T00:00:00Z" },
  { id: 33, name: "Theology", college_id: 20, college: { id: 20, name: "College of Theology" }, description: "Religious studies", exams_count: 1, created_at: "2024-08-01T00:00:00Z" },
  { id: 34, name: "Tourism Management", college_id: 25, college: { id: 25, name: "College of Tourism" }, description: "Tourism and hospitality", exams_count: 2, created_at: "2024-08-05T00:00:00Z" },
  { id: 35, name: "Fine Arts", college_id: 10, college: { id: 10, name: "College of Arts" }, description: "Fine and performing arts", exams_count: 2, created_at: "2024-08-10T00:00:00Z" },
];

async function tryBackend(url: string, options?: RequestInit) {
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
      ...options,
    });
    if (response.ok) {
      return { ok: true, data: await response.json(), status: response.status };
    }
    return { ok: false, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

async function GET(request: NextRequest) {
  const queryString = request.nextUrl.search;

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/departments${queryString}`);
  if (laravel.ok) {
    return NextResponse.json(laravel.data);
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/departments${queryString}`);
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data);
    }
  }

  return NextResponse.json({ data: MOCK_DEPARTMENTS, total: MOCK_DEPARTMENTS.length });
}

async function POST(request: NextRequest) {
  const body = await request.text();

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/departments`, { method: "POST", body });
  if (laravel.ok) {
    return NextResponse.json(laravel.data, { status: laravel.status });
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/departments`, { method: "POST", body });
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data, { status: nodejs.status });
    }
  }

  const parsed = JSON.parse(body);
  const nextId = MOCK_DEPARTMENTS.length > 0 ? Math.max(...MOCK_DEPARTMENTS.map(d => d.id)) + 1 : 1;
  const collegeName = parsed.college_id ? (MOCK_DEPARTMENTS.find(d => d.college_id === Number(parsed.college_id))?.college?.name || "Unknown") : "Unknown";
  const created = {
    id: nextId,
    ...parsed,
    college: { id: Number(parsed.college_id), name: collegeName },
    exams_count: 0,
    created_at: new Date().toISOString(),
  };
  MOCK_DEPARTMENTS.push(created);
  return NextResponse.json(created, { status: 201 });
}

export { GET, POST };
