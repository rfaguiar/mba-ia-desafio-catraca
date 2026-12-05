'use client';

import { useState } from 'react';

export type AuthErrorBody = {
  error?: string;
  fields?: Record<string, string>;
};

type SubmitAuthInput = {
  endpoint: string;
  payload: Record<string, string>;
  failureMessage: (response: Response, body: AuthErrorBody) => string;
  unavailableMessage: string;
};

type AuthSubmission = {
  message: string;
  pending: boolean;
  submit: (input: SubmitAuthInput) => Promise<AuthErrorBody | null>;
};

export function useAuthSubmission(destination: string): AuthSubmission {
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(
    input: SubmitAuthInput,
  ): Promise<AuthErrorBody | null> {
    setPending(true);
    setMessage('');

    try {
      const response = await fetch(input.endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input.payload),
      });
      if (response.ok) {
        window.location.assign(destination);
        return null;
      }

      const body = await readAuthError(response);
      setMessage(input.failureMessage(response, body));
      return body;
    } catch {
      setMessage(input.unavailableMessage);
      return {};
    } finally {
      setPending(false);
    }
  }

  return { message, pending, submit };
}

async function readAuthError(response: Response): Promise<AuthErrorBody> {
  const body: unknown = await response.json();
  if (!body || typeof body !== 'object') return {};

  const error = Reflect.get(body, 'error');
  const rawFields = Reflect.get(body, 'fields');
  return {
    ...(typeof error === 'string' ? { error } : {}),
    ...(isStringRecord(rawFields) ? { fields: rawFields } : {}),
  };
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    value !== null &&
    typeof value === 'object' &&
    Object.values(value).every((entry) => typeof entry === 'string')
  );
}
