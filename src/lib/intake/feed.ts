const extensions = new Map([
  ['application/json', 'json'], ['text/csv', 'csv'], ['text/tab-separated-values', 'tsv'],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'xlsx'],
  ['application/zip', 'zip'], ['application/x-zip-compressed', 'zip'],
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'],
  ['image/heic', 'heic'], ['image/heif', 'heif'],
]);

// DNS resolution remains with the browser. Reject IP literals, local names and
// credential-bearing links before any request, including photo URLs from a sheet.
export function publicSource(value: string): URL | undefined {
  if (!/^https:\/\//i.test(value) || value.length > 2048) return;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/\.$/, '');
    if (url.username || url.password || url.port || url.hash
      || !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(host)
      || /\.(localhost|local|internal|intranet|lan|home|corp|arpa|nip\.io|sslip\.io|localtest\.me)$/.test(host)) return;
    for (const key of url.searchParams.keys()) {
      if (/(?:token|signature|secret|password|credential|api[-_]?key|^key$|^sig$|^auth)/i.test(key)) return;
    }
    return url;
  } catch {
    return;
  }
}

export async function fetchSource(value: string, maxBytes: number, language: string): Promise<File> {
  const pl = language === 'pl';
  const url = publicSource(value.trim());
  if (!url) throw new Error(pl
    ? 'Podaj publiczny link HTTPS bez danych logowania, tokenów i podpisów.'
    : 'Use a public HTTPS link without credentials, tokens or signatures.');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const tooLarge = new Error(pl ? 'Plik przekracza dozwolony rozmiar.' : 'The file exceeds the size limit.');
  try {
    const response = await fetch(url.href, {
      method: 'GET', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer',
      redirect: 'error', cache: 'no-store', signal: controller.signal,
    });
    if (response.status !== 200 || !response.body) throw new Error();
    if (Number(response.headers.get('content-length')) > maxBytes) throw tooLarge;
    const reader = response.body.getReader();
    const chunks: BlobPart[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw tooLarge;
      chunks.push(value);
    }
    const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
    const suffix = url.pathname.match(/\.(csv|tsv|json|xlsx|zip|jpe?g|png|webp|heic|heif)$/i)?.[1];
    const extension = suffix?.toLowerCase() || extensions.get(type) || (type.endsWith('+json') ? 'json' : '');
    return new File(chunks, extension ? `source.${extension}` : 'source', { type });
  } catch (error) {
    controller.abort();
    if (error === tooLarge) throw error;
    throw new Error(pl
      ? 'Nie udało się pobrać pliku. Użyj bezpośredniego linku z dostępem CORS lub dodaj plik z urządzenia.'
      : 'Could not download the file. Use a direct link that allows CORS or upload the file from your device.');
  } finally {
    clearTimeout(timeout);
  }
}
