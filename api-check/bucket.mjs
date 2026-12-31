/** A stand-in for the bucket with the photos: it keeps files in memory and answers what the backend and the browser ask of S3. Signatures are not checked; the rule for other origins is, because without it no phone can upload. */
import { createServer } from 'node:http';

export async function bucket() {
  const files = new Map();
  let origins = [];
  const server = createServer(async (q, r) => {
    const { pathname, searchParams } = new URL(q.url, 'http://x'), key = decodeURIComponent(pathname).replace(/^\/check\/?/, ''), from = q.headers.origin;
    const parts = [];
    for await (const p of q) parts.push(p);
    const body = Buffer.concat(parts), end = (status, headers = {}, out = '') => { r.writeHead(status, { ...(origins.includes(from) && { 'Access-Control-Allow-Origin': from }), ...headers }); r.end(q.method === 'HEAD' ? undefined : out); };
    if (searchParams.has('cors')) { origins = [...body.toString().matchAll(/<AllowedOrigin>(.*?)</g)].map((m) => m[1]); return end(200); }
    if (q.method === 'OPTIONS') return end(origins.includes(from) ? 200 : 403, { 'Access-Control-Allow-Methods': 'GET, PUT', 'Access-Control-Allow-Headers': 'content-type' });
    if (q.method === 'PUT') {
      // The page signs with the size: S3 refuses a file of another one.
      if (searchParams.has('X-Amz-Signature') && from && !searchParams.get('X-Amz-SignedHeaders').split(';').includes('content-length') && key.includes('/temp/')) return end(403);
      const copy = q.headers['x-amz-copy-source'];
      if (copy) files.set(key, files.get(decodeURIComponent(copy).replace(/^\/?check\//, '')));
      // The SDK of the backend may send the file in signed pieces.
      else files.set(key, { type: q.headers['content-type'], body: q.headers['content-encoding'] === 'aws-chunked' ? unchunk(body) : body });
      return end(200, { ETag: '"x"', 'Content-Type': 'application/xml' }, copy ? '<CopyObjectResult><ETag>"x"</ETag></CopyObjectResult>' : '');
    }
    if (q.method === 'DELETE') { files.delete(key); return end(204); }
    if (searchParams.get('list-type')) return end(200, { 'Content-Type': 'application/xml' }, '<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>');
    const file = files.get(key);
    if (!file) return end(404, { 'Content-Type': 'application/xml' }, '<Error><Code>NoSuchKey</Code></Error>');
    return end(200, { 'Content-Type': file.type, 'Content-Length': file.body.length }, file.body);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

function unchunk(b) {
  const out = [];
  for (let at = 0; ;) {
    const line = b.indexOf('\r\n', at), size = parseInt(b.toString('latin1', at, line), 16);
    if (!size) return Buffer.concat(out);
    out.push(b.subarray(line + 2, line + 2 + size)); at = line + 2 + size + 2;
  }
}
