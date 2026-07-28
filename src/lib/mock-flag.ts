/**
 * Wraps mock data response with the _isMock flag.
 * Use this in API routes when falling back to mock data.
 * Safe to import in server-side code (no "use client" directive, no JSX).
 */
export function mockResponse(data: any, status = 200) {
  return Response.json(
    { success: true, data, _isMock: true },
    { status }
  );
}

/**
 * Wraps paginated mock data response with the _isMock flag.
 * Matches the original response shape: { success, data: { data, current_page, per_page, total, last_page } }
 */
export function mockPaginatedResponse(
  items: any[],
  meta: { current_page?: number; per_page?: number; total?: number; last_page?: number },
  status = 200
) {
  return Response.json(
    {
      success: true,
      data: {
        data: items,
        current_page: meta.current_page ?? 1,
        per_page: meta.per_page ?? 20,
        total: meta.total ?? items.length,
        last_page: meta.last_page ?? Math.ceil((meta.total ?? items.length) / (meta.per_page ?? 20)),
      },
      _isMock: true,
    },
    { status }
  );
}
