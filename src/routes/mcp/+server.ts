import type { RequestEvent } from '@sveltejs/kit';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { museumServer } from '#lib/server/mcp.ts';

// Stateless: a fresh server per request, all state lives in D1.
const handle = (event: RequestEvent) => createMcpHandler(() => museumServer(event)).fetch(event.request);

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
