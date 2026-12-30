/** A stand-in for the weather service: 36.4 degrees at Arafat and 33.7 at Mina, all day long. */
import { createServer } from 'node:http';

export async function weather() {
  const server = createServer((q, r) => {
    const at = new URL(q.url, 'http://x').searchParams, hour = Math.floor(Date.now() / 3_600_000) * 3_600_000, air_temperature = at.get('lat') === '21.3550' ? 36.4 : 33.7;
    // As the real one: nobody without a contact.
    if (!q.headers['user-agent']?.includes('https://check.example')) { r.writeHead(403); return r.end(); }
    const time = (h) => new Date(hour + h * 3_600_000).toISOString().replace('.000', '');
    r.writeHead(200, { 'Content-Type': 'application/json', Expires: new Date(Date.now() + 1_800_000).toUTCString(), 'Last-Modified': new Date(hour).toUTCString() });
    r.end(JSON.stringify({ type: 'Feature', properties: { meta: { updated_at: time(0), units: { air_temperature: 'celsius' } }, timeseries: Array.from({ length: 24 }, (_, h) => ({ time: time(h), data: { instant: { details: { air_temperature } } } })) } }));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } };
}
