import type { ResolveSessionPrincipal } from '../../usecase/session/resolve-session.dto.js';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type HttpRequest = {
  method: HttpMethod;
  path: string;
  params: Record<string, string>;
  query: Record<string, string | string[] | undefined>;
  body: unknown;
  headers: Record<string, string | string[] | undefined>;
  principal?: ResolveSessionPrincipal;
};

export type HttpResponse = {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
};

export interface Handler {
  handle(request: HttpRequest): Promise<HttpResponse>;
}

export type HttpRoute = {
  method: HttpMethod;
  path: string;
  handler: Handler;
  requiresAuthentication?: boolean;
  requiresSameOrigin?: boolean;
  requiresPartnerApiKey?: boolean;
};
