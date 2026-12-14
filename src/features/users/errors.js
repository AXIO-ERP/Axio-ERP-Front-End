// Reads the standard error envelope { success, data, meta, error: { code, message, details, traceId } }.
// Tolerates responses without a JSON body and network failures.
export function parseApiError(error) {
  const status = error?.response?.status
  const envelope = error?.response?.data?.error
  const network = Boolean(error?.isAxiosError && !error.response)

  // details[].field arrives as a camelCase path (for example "email" or "page.search").
  const fields = {}
  let general = null
  for (const detail of envelope?.details ?? []) {
    const key = String(detail.field ?? '').split('.').pop()
    if (key) fields[key] ??= detail.message
    else general ??= detail.message
  }

  return {
    status,
    code: envelope?.code,
    fields,
    message: general ?? envelope?.message ?? (network ? 'Couldn’t reach the server.' : null),
  }
}

// Operation failures use the existing toast. The approved prefix is "Couldn't ...".
export function failureMessage(action, error) {
  const { message } = parseApiError(error)
  return message ? `Couldn’t ${action}: ${message}` : `Couldn’t ${action}.`
}
