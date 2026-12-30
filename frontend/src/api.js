/** Each field's name on the screen, by its place in the form. Fields in ui.jsx fills this in, so an error can name the field. */
export const LABELS = {}

// The library's own words ("should match pattern…") mean nothing to people. {n} is its limit.
const PLAIN = {
  string_too_short: '{field}: write at least {n} characters', string_too_long: '{field}: use at most {n} characters',
  greater_than: '{field}: must be more than {n}', greater_than_equal: '{field}: must be {n} or more',
  less_than: '{field}: must be less than {n}', less_than_equal: '{field}: must be {n} or less',
  int_parsing: '{field}: write a whole number', int_from_float: '{field}: write a whole number', float_parsing: '{field}: write a number',
  date_from_datetime_parsing: '{field}: choose a date', date_parsing: '{field}: choose a date', missing: '{field}: please fill this in', string_type: '{field}: please fill this in',
}
const LIMITS = ['min_length', 'max_length', 'gt', 'ge', 'lt', 'le']

function plain({ type, loc, msg, ctx = {}, input }) {
  // Our own messages are full sentences already.
  if (type === 'value_error') return [msg.replace('Value error, ', ''), {}]
  const path = loc.slice(1).filter((x) => typeof x === 'string'), key = path.at(-1) ?? '', place = loc.findLast((x) => typeof x === 'number')
  const words = input === null ? PLAIN.missing : type === 'string_pattern_mismatch' && key.endsWith('phone') ? '{field}: write a phone number of 6 to 20 digits'
    : type === 'string_pattern_mismatch' && key === 'year' ? '{field}: write the year like 2024 or 2024-25' : PLAIN[type] ?? '{field}: please check this'
  // A spreadsheet's rows are named by their column.
  const field = loc[0] === 'row' ? key : LABELS[path.join('.')] ?? LABELS[key] ?? key.replaceAll('_', ' ')
  return [words, { field, place: place === undefined ? '' : ` ${place + 1}`, n: LIMITS.map((x) => ctx[x]).find((x) => x !== undefined) }]
}

// Two of the server's sentences hold an amount, such as "Only 640 kg is available".
const AMOUNTS = [[/^Only (\S+) (\w+) is available$/, 'Only {n} {field} is available'], [/^The smallest order is (\S+) (\w+)$/, 'The smallest order is {n} {field}']]
function sentence(detail) {
  for (const [form, words] of AMOUNTS) { const found = form.exec(detail); if (found) return [[words, { n: found[1], field: found[2], place: '' }]] }
  return detail
}

/** What went wrong: a sentence, or a list of [words, values] when the server names the fields or an amount. t() turns either into text. */
export const explain = (detail) => (Array.isArray(detail) ? detail.map((e) => (typeof e === 'string' ? [e, {}] : plain(e))) : sentence(detail) || 'Something went wrong. Please try again.')

class Problem extends Error {
  constructor(said) { super(String(said)); this.said = said }
}

export async function api(path, { method = 'GET', body, quiet = false } = {}) {
  const isFile = body instanceof FormData
  const response = await fetch(`/api${path}`, {
    method,
    headers: body && !isFile ? { 'Content-Type': 'application/json' } : undefined,
    body: isFile ? body : body && JSON.stringify(body),
  }).catch(() => { throw new Problem('No connection. Check your internet and try again.') })
  if (response.status === 204) return null
  const isJson = (response.headers.get('content-type') || '').includes('application/json')
  const data = isJson ? await response.json().catch(() => null) : null
  // Only when a page loads: a refused save, or a check on a timer (quiet), keeps what was typed on the screen.
  if (response.status === 401 && method === 'GET' && !quiet) window.dispatchEvent(new Event('signed-out'))
  if (!response.ok) throw new Problem(response.status === 429 ? 'Too many tries. Please wait a little.' : response.status === 405 ? 'The site has just been updated. Please try again later.' /* new pages, older server */ : explain(data?.detail))
  if (!isJson) throw new Problem('Something went wrong. Please try again.')
  return data
}
