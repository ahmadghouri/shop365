/**
 * Shared filtering + paging for product lists (shop catalog, category products).
 * Big shops have thousands of products — clients load them 20 at a time.
 */
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Add the ?type= and ?search= filters to a base product filter. */
function withProductFilters(base, query) {
  const filter = { ...base };
  const type = String(query.type || '').trim();
  if (type && type.toLowerCase() !== 'all') filter.type = type;
  const search = String(query.search || '').trim();
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ title: rx }, { type: rx }];
  }
  return filter;
}

/** Paging from ?page=&per_page= (null when the client didn't ask for pages). */
function pageParams(query, defaultPerPage = 20) {
  if (query.page === undefined) return null;
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const perPage = Math.min(50, Math.max(1, parseInt(query.per_page, 10) || defaultPerPage));
  return { page, perPage, skip: (page - 1) * perPage };
}

function pageMeta({ page, perPage }, total) {
  return {
    page,
    per_page: perPage,
    total,
    last_page: Math.max(1, Math.ceil(total / perPage)),
    has_more: page * perPage < total,
  };
}

/** Sorted product types for the filter chips. */
function cleanTypes(rawTypes) {
  return [...new Set(
    rawTypes.map((t) => String(t || '').trim()).filter((t) => t && t.toLowerCase() !== 'all'),
  )].sort((a, b) => a.localeCompare(b));
}

module.exports = { escapeRegex, withProductFilters, pageParams, pageMeta, cleanTypes };
