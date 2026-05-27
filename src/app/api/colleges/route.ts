import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (process.env.LARAVEL_API_URL || "https://ofijan.barakaagroplc.com").replace(/\/api\/?$/, "");
const NODEJS_BACKEND_URL = process.env.NODEJS_BACKEND_URL || "";

const MOCK_COLLEGES = [
  { id: 1, name: "College of Engineering", abbreviation: "COE", description: "Engineering and technology programs", departments_count: 5, created_at: "2024-01-15T00:00:00Z" },
  { id: 2, name: "College of Health Sciences", abbreviation: "CHS", description: "Medical and health science programs", departments_count: 4, created_at: "2024-01-20T00:00:00Z" },
  { id: 3, name: "College of Business", abbreviation: "COB", description: "Business and management programs", departments_count: 3, created_at: "2024-02-01T00:00:00Z" },
  { id: 4, name: "College of Education", abbreviation: "CED", description: "Teacher education and training", departments_count: 4, created_at: "2024-02-15T00:00:00Z" },
  { id: 5, name: "College of Agriculture", abbreviation: "CAG", description: "Agricultural science and research", departments_count: 3, created_at: "2024-03-01T00:00:00Z" },
  { id: 6, name: "College of Law", abbreviation: "COL", description: "Legal studies and research", departments_count: 2, created_at: "2024-03-15T00:00:00Z" },
  { id: 7, name: "College of Natural Sciences", abbreviation: "CNS", description: "Pure and applied sciences", departments_count: 6, created_at: "2024-04-01T00:00:00Z" },
  { id: 8, name: "College of Social Sciences", abbreviation: "CSS", description: "Social and behavioral sciences", departments_count: 4, created_at: "2024-04-15T00:00:00Z" },
  { id: 9, name: "College of Computing", abbreviation: "COC", description: "Computer science and IT programs", departments_count: 3, created_at: "2024-05-01T00:00:00Z" },
  { id: 10, name: "College of Arts", abbreviation: "CART", description: "Fine arts and performing arts", departments_count: 2, created_at: "2024-05-01T00:00:00Z" },
  { id: 11, name: "College of Veterinary Medicine", abbreviation: "CVM", description: "Veterinary science and animal health", departments_count: 3, created_at: "2024-05-15T00:00:00Z" },
  { id: 12, name: "College of Architecture", abbreviation: "CAR", description: "Architecture and urban planning", departments_count: 2, created_at: "2026-05-10T00:00:00Z" },
  { id: 13, name: "College of Pharmacy", abbreviation: "CPH", description: "Pharmaceutical sciences", departments_count: 2, created_at: "2026-05-15T00:00:00Z" },
  { id: 14, name: "College of Nursing", abbreviation: "CNU", description: "Nursing and midwifery programs", departments_count: 3, created_at: "2026-05-20T00:00:00Z" },
  { id: 15, name: "College of Environmental Science", abbreviation: "CES", description: "Environmental studies and climate science", departments_count: 2, created_at: "2026-05-25T00:00:00Z" },
  { id: 16, name: "College of Journalism", abbreviation: "CJO", description: "Mass communication and journalism", departments_count: 2, created_at: "2024-06-01T00:00:00Z" },
  { id: 17, name: "College of Economics", abbreviation: "CEC", description: "Economics and development studies", departments_count: 3, created_at: "2024-06-15T00:00:00Z" },
  { id: 18, name: "College of Public Health", abbreviation: "CPH2", description: "Public health and epidemiology", departments_count: 4, created_at: "2024-07-01T00:00:00Z" },
  { id: 19, name: "College of Sports Science", abbreviation: "CSS2", description: "Physical education and sports management", departments_count: 2, created_at: "2024-07-15T00:00:00Z" },
  { id: 20, name: "College of Theology", abbreviation: "CTH", description: "Religious studies and theology", departments_count: 2, created_at: "2024-08-01T00:00:00Z" },
  { id: 21, name: "College of Marine Science", abbreviation: "CMS", description: "Marine biology and oceanography", departments_count: 3, created_at: "2024-08-15T00:00:00Z" },
  { id: 22, name: "College of Aviation", abbreviation: "CAV", description: "Aeronautical science and aviation management", departments_count: 2, created_at: "2024-09-01T00:00:00Z" },
  { id: 23, name: "College of Food Science", abbreviation: "CFS", description: "Food technology and nutrition", departments_count: 3, created_at: "2024-09-15T00:00:00Z" },
  { id: 24, name: "College of Mining", abbreviation: "CMI", description: "Mining engineering and geology", departments_count: 2, created_at: "2024-10-01T00:00:00Z" },
  { id: 25, name: "College of Tourism", abbreviation: "CTO", description: "Tourism and hospitality management", departments_count: 2, created_at: "2024-10-15T00:00:00Z" },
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

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/colleges${queryString}`);
  if (laravel.ok) {
    return NextResponse.json(laravel.data);
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/colleges${queryString}`);
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data);
    }
  }

  return NextResponse.json({ data: MOCK_COLLEGES, total: MOCK_COLLEGES.length });
}

async function POST(request: NextRequest) {
  const body = await request.text();

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/colleges`, { method: "POST", body });
  if (laravel.ok) {
    return NextResponse.json(laravel.data, { status: laravel.status });
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/colleges`, { method: "POST", body });
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data, { status: nodejs.status });
    }
  }

  // Return mock success and track in shared array so it persists during server lifetime
  const parsed = JSON.parse(body);
  const nextId = MOCK_COLLEGES.length > 0 ? Math.max(...MOCK_COLLEGES.map(c => c.id)) + 1 : 1;
  const created = { id: nextId, ...parsed, departments_count: 0, created_at: new Date().toISOString() };
  MOCK_COLLEGES.push(created);
  return NextResponse.json(created, { status: 201 });
}

export { GET, POST };
