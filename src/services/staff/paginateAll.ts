export interface ApiPage<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}

export async function paginateAll<T>(
  fetchPage: (page: number, pageSize: number) => Promise<ApiPage<T>>,
  pageSize = 100,
  concurrency = 4,
): Promise<T[]> {
  const first = await fetchPage(1, pageSize);
  const result = [...first.data];
  const pageCount = Math.ceil(first.total / pageSize);

  for (let page = 2; page <= pageCount; page += concurrency) {
    const batch = Array.from(
      { length: Math.min(concurrency, pageCount - page + 1) },
      (_, index) => page + index,
    );
    const responses = await Promise.all(batch.map((current) => fetchPage(current, pageSize)));
    result.push(...responses.flatMap((response) => response.data));
  }

  return result;
}
