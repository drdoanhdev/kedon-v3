import { QUERY_MAX_ROWS, QUERY_PAGE_SIZE } from './apiLimits';

/** Minimal thenable shape for Supabase builders that support `.range()`. */
export type RangeQueryable = {
  range: (
    from: number,
    to: number
  ) => PromiseLike<{
    data: unknown[] | null;
    error: { message: string } | null;
  }>;
};

type FetchAllOptions = {
  tableName?: string;
  maxRows?: number;
  logPrefix?: string;
};

/**
 * Paginate a Supabase select past the default ~1000-row cap.
 * Reuses the same filter builder; each `.range()` call executes a page.
 */
export async function fetchAllRecords<T>(
  query: RangeQueryable,
  options: FetchAllOptions = {}
): Promise<T[]> {
  const {
    tableName = 'query',
    maxRows = QUERY_MAX_ROWS,
    logPrefix,
  } = options;
  const prefix = logPrefix ? `[${logPrefix}] ` : '';
  const batchSize = QUERY_PAGE_SIZE;
  const allData: T[] = [];
  let start = 0;
  let hasMore = true;

  while (hasMore && allData.length < maxRows) {
    const { data, error } = await query.range(start, start + batchSize - 1);

    if (error) {
      console.error(`${prefix}Lỗi truy vấn ${tableName}:`, error);
      throw new Error(`Lỗi truy vấn ${tableName}: ${error.message}`);
    }

    if (data && data.length > 0) {
      allData.push(...(data as T[]));
    }

    hasMore = Boolean(data && data.length === batchSize);
    start += batchSize;

    if (start > maxRows) {
      console.warn(`${prefix}Reached max query limit for ${tableName} (${maxRows})`);
      break;
    }
  }

  if (allData.length >= maxRows) {
    console.warn(`${prefix}${tableName} truncated at ${maxRows} records`);
  }

  return allData;
}
