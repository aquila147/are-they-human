import type { ErrorResponse } from '../../shared/api';

type Fetcher = (path: string, init?: RequestInit) => Promise<Response>;

let fetcher: Promise<Fetcher> | null = null;

/** Dev-only `?mock=1` mode runs the real game logic in the browser on an in-memory store. */
const getFetcher = (): Promise<Fetcher> => {
  if (!fetcher) {
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('mock')) {
      fetcher = import('./mock').then((m) => m.mockFetch);
    } else {
      fetcher = Promise.resolve((path: string, init?: RequestInit) => fetch(path, init));
    }
  }
  return fetcher;
};

export const isMock = (): boolean =>
  import.meta.env.DEV && new URLSearchParams(window.location.search).has('mock');

export class ApiError extends Error {}

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const f = await getFetcher();
  let res: Response;
  try {
    res = await f(path, init);
  } catch {
    throw new ApiError('Lost connection to the office. Try again.');
  }
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new ApiError('The office sent back gibberish. Try again.');
  }
  const err = data as ErrorResponse;
  if (!res.ok || err.status === 'error') throw new ApiError(err.message ?? 'Something went wrong.');
  return data as T;
};

export const getJson = <T>(path: string) => request<T>(path);
export const postJson = <T>(path: string, body: unknown = {}) =>
  request<T>(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
