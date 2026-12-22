// Paged lists: `data` is the array of items and `meta` is { page, pageSize, totalCount }.
export function unwrapList(response) {
  return {
    items: response.data?.data ?? [],
    meta: response.data?.meta ?? null,
  };
}

// Drops undefined, null and empty-string params (so, for example, an empty `sort`
// or `search` is never sent). `false` is kept: isActive=false is meaningful.
export function cleanParams(params) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}
