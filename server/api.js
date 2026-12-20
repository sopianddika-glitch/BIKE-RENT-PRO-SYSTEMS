import { createRemoteJWKSet, jwtVerify } from 'jose';
import { parseBackup } from '../src/lib/operations.js';
import { authUrl } from '../src/lib/authUrl.js';

const keys = createRemoteJWKSet(new URL(authUrl + '/.well-known/jwks.json'));
const authOrigin = new URL(authUrl).origin;

export function operationsApi(sql) {
  return async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    const send = (status, value = null) => {
      res.statusCode = status;
      return res.end(JSON.stringify(value));
    };
    if (!['GET', 'PUT'].includes(req.method)) return send(405);
    let user;
    try {
      const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
      if (!token) return send(401);
      const { payload } = await jwtVerify(token, keys, {
        issuer: authOrigin, audience: authOrigin, requiredClaims: ['sub', 'exp'],
      });
      user = payload.sub;
      if (user !== req.headers['x-user-id']) return send(403);
    } catch {
      return send(401);
    }
    try {
      const accounts = await sql`SELECT 1 FROM neon_auth."user" WHERE id = ${user} AND "emailVerified" = true`;
      if (!accounts.length) return send(403);
      if (req.method === 'GET') {
        const [row] = await sql`SELECT snapshot, revision FROM bike_operations WHERE user_id = ${user}`;
        return send(200, row ? { ...row.snapshot, revision: row.revision } : null);
      }
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 10 * 1024 * 1024) return send(413);
        chunks.push(chunk);
      }
      let revision, data;
      try {
        const body = JSON.parse(await new Blob(chunks).text());
        revision = body.revision;
        if (!Number.isSafeInteger(revision) || revision < 0) return send(400);
        data = JSON.stringify(parseBackup(body));
      } catch {
        return send(400);
      }
      const [row] = revision === 0
        ? await sql`INSERT INTO bike_operations(user_id, revision, snapshot)
          VALUES (${user}, 1, ${data}::jsonb) ON CONFLICT DO NOTHING RETURNING revision, snapshot`
        : await sql`UPDATE bike_operations SET revision = revision + 1, snapshot = ${data}::jsonb, updated_at = now()
          WHERE user_id = ${user} AND revision = ${revision} RETURNING revision, snapshot`;
      return row ? send(200, { ...row.snapshot, revision: row.revision }) : send(409);
    } catch {
      return send(503);
    }
  };
}
