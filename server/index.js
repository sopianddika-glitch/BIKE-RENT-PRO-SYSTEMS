import { env } from 'node:process';
import { neon } from '@neondatabase/serverless';
import { operationsApi } from './api.js';

const api = operationsApi(neon(env.DATABASE_URL));
const origin = 'https://sopianddika-glitch.github.io';

export default {
  async fetch(request) {
    if (new URL(request.url).pathname !== '/api/operations') return new Response(null, { status: 404 });
    const headers = new Headers({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-User-Id',
    });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const response = {
      setHeader: (name, value) => headers.set(name, value),
      end(body) { this.body = body; },
    };
    await api({
      url: request.url,
      method: request.method,
      headers: Object.fromEntries(request.headers),
      async *[Symbol.asyncIterator]() {
        if (request.body) yield* request.body;
      },
    }, response);
    return new Response(response.body, { status: response.statusCode, headers });
  },
};
