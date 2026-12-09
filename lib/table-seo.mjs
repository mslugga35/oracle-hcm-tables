// Server-side SEO for /table/<NAME> (task pd3mzg, website program 3.4).
//
// Problem: every /table/<NAME> URL is served the SPA's index.html, so before
// JavaScript runs each of the ~13.6k table pages has the homepage title,
// description and a canonical pointing at "/". Crawlers that don't run JS see
// 13.6k copies of the homepage; Google sees a canonical that contradicts the
// rendered page.
//
// Fix: functions/table/[name].js reads the table's own JSON and rewrites the
// head tags plus pre-fills #detail-content with the column list. The SPA then
// boots and renders the same table as before.
//
// Pure string functions so they test in plain Node (no Workers runtime).
// Every rewrite anchor must match exactly once; if index.html changes shape,
// renderTablePage returns null and the caller serves the page unmodified
// (today's behaviour), never a half-rewritten page.

export const SITE = 'https://hcm-tables.com';

// Oracle object names: letters, digits, _ $ #. Anything else is not a table.
const NAME_RE = /^[A-Za-z0-9_$#]{1,128}$/;
export const isValidTableName = (name) => typeof name === 'string' && NAME_RE.test(name);

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

const typeLabel = (t) => (String(t).toUpperCase() === 'VIEW' ? 'View' : 'Table');

// Shared with the SPA (static/index.html showTable) so the title doesn't flip
// when JavaScript takes over.
export function tableTitle(table) {
  return `${table.name} - Oracle Fusion ${typeLabel(table.type)} Columns | HCM Tables`;
}

export function tableDescription(table) {
  const n = (table.columns || []).length;
  const label = typeLabel(table.type).toLowerCase();
  let desc = String(table.description || '').replace(/\s+/g, ' ').trim();
  if (desc.toUpperCase() === String(table.name).toUpperCase()) desc = '';
  if (desc.length > 110) desc = desc.slice(0, 107).replace(/\s+\S*$/, '') + '...';
  const lead = `${table.name}: Oracle Fusion Cloud ${label}${table.module ? ` (${table.module})` : ''}.`;
  return `${lead}${desc ? ` ${desc}` : ''} ${n} column${n === 1 ? '' : 's'} with data types, lengths and descriptions.`;
}

export function tableUrl(table) {
  return `${SITE}/table/${encodeURIComponent(table.name)}`;
}

// Static markup for #detail-content. Uses the SPA's own classes so it looks
// right during the moment before JavaScript replaces it.
// Only the first SSR_MAX_COLUMNS columns go into the raw HTML. The full list stays
// behind the SPA's paywallGate (5 free table views/day): server HTML must not hand
// gated data to anyone who disables JavaScript. Owner decision 2026-12-08: 15.
// Configurable without code changes: set the Pages environment variable
// SSR_MAX_COLUMNS (0-200; anything else falls back to the default).
export const SSR_MAX_COLUMNS = 15;
export const SSR_MAX_COLUMNS_LIMIT = 200;

export function resolveMaxColumns(value) {
  if (value === undefined || value === null || String(value).trim() === '') return SSR_MAX_COLUMNS;
  const n = Number(String(value).trim());
  return Number.isInteger(n) && n >= 0 && n <= SSR_MAX_COLUMNS_LIMIT ? n : SSR_MAX_COLUMNS;
}

export function buildTableHtml(table, maxColumns = SSR_MAX_COLUMNS) {
  const all = table.columns || [];
  const cols = all.slice(0, maxColumns);
  const more = all.length - cols.length;
  const rows = cols.map((c) => `<tr><td class="col-name">${escapeHtml(c.name)}</td>` +
    `<td class="col-type">${escapeHtml(c.data_type || '—')}</td>` +
    `<td>${escapeHtml(String(c.data_length ?? '—'))}</td>` +
    `<td class="col-null">${c.nullable === 'N' ? 'No' : 'Yes'}</td>` +
    `<td class="col-desc">${escapeHtml(c.description || '—')}</td></tr>`).join('');
  const desc = String(table.description || '').trim();
  return `<div class="detail-header"><h2 class="detail-name">${escapeHtml(table.name)}</h2>` +
    `<div class="detail-meta"><span>${escapeHtml(table.type)}</span><span>${escapeHtml(table.module || 'HCM')}</span>` +
    `${table.category ? `<span>${escapeHtml(table.category)}</span>` : ''}</div></div>` +
    (desc && desc.toUpperCase() !== String(table.name).toUpperCase() ? `<p class="detail-desc">${escapeHtml(desc)}</p>` : '') +
    `<div class="columns-wrapper"><table class="columns-table"><thead><tr><th>Column</th><th>Type</th>` +
    `<th>Length</th><th>Null?</th><th>Description</th></tr></thead><tbody>${rows}</tbody></table></div>` +
    `<p class="column-count">${all.length} columns${more > 0 ? ` (first ${cols.length} shown)` : ''}</p>`;
}

export function breadcrumbJsonLd(table) {
  // JSON inside <script>: escape "<" so a value can never close the tag.
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'HCM Tables', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: table.name, item: tableUrl(table) },
    ],
  }).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

// [pattern, replacement] pairs; each pattern must match exactly once.
function rewrites(table, maxColumns) {
  const title = escapeHtml(tableTitle(table));
  const desc = escapeHtml(tableDescription(table));
  const url = escapeHtml(tableUrl(table));
  return [
    [/<title>[^<]*<\/title>/g, `<title>${title}</title>`],
    [/<meta name="title" content="[^"]*">/g, `<meta name="title" content="${title}">`],
    [/<meta name="description" content="[^"]*">/g, `<meta name="description" content="${desc}">`],
    [/<link rel="canonical" href="[^"]*">/g, `<link rel="canonical" href="${url}">`],
    [/<meta property="og:url" content="[^"]*">/g, `<meta property="og:url" content="${url}">`],
    [/<meta property="og:title" content="[^"]*">/g, `<meta property="og:title" content="${title}">`],
    [/<meta property="og:description" content="[^"]*">/g, `<meta property="og:description" content="${desc}">`],
    [/<meta property="twitter:url" content="[^"]*">/g, `<meta property="twitter:url" content="${url}">`],
    [/<meta property="twitter:title" content="[^"]*">/g, `<meta property="twitter:title" content="${title}">`],
    [/<meta property="twitter:description" content="[^"]*">/g, `<meta property="twitter:description" content="${desc}">`],
    [/<\/head>/g, `${breadcrumbJsonLd(table)}\n</head>`],
    [/<section class="table-detail" id="table-detail">/g, '<section class="table-detail active" id="table-detail">'],
    [/<div id="detail-content"><\/div>/g, `<div id="detail-content">${buildTableHtml(table, maxColumns)}</div>`],
  ];
}

export function renderTablePage(indexHtml, table, maxColumns = SSR_MAX_COLUMNS) {
  if (!table || !isValidTableName(table.name)) return null;
  let html = indexHtml;
  for (const [re, rep] of rewrites(table, resolveMaxColumns(maxColumns))) {
    const hits = html.match(re);
    if (!hits || hits.length !== 1) return null;
    html = html.replace(re, () => rep);
  }
  return html;
}

export const REWRITE_ANCHOR_COUNT = 13;
