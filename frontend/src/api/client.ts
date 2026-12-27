const NO_CONNECTION = "We can't reach Learnosaur. Check your internet and try again.";
const OUR_FAULT = "Something went wrong on our side. Try again in a minute.";
const GIVE_UP_AFTER_MS = 15_000;
const NOT_OURS = Symbol("not our server's reply");

/** A request that failed. `message` can be shown to a parent as it is. */
export class ApiError extends Error {
  constructor(
    /** 0 means the server couldn't be reached. */
    readonly status: number,
    message: string,
    /** Names of the fields the server refused. */
    readonly fields: string[] = [],
    /** Seconds to wait before trying again, when there have been too many tries. */
    readonly retryAfter = 0,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** A wrong password or PIN, or too many of them. */
  get isWrongTry() {
    return this.status === 401 || this.status === 429;
  }

  /** Not signed in, or not allowed. */
  get isRefusal() {
    return this.status === 401 || this.status === 403;
  }
}

type Options = Omit<RequestInit, "body"> & { json?: unknown };

/** Call our server. The caller says what the reply looks like. */
export async function api<T = void>(path: string, { json, ...options }: Options = {}): Promise<T> {
  const { response, text } = await send(path, {
    ...options,
    ...(json !== undefined && {
      body: JSON.stringify(json),
      headers: { "Content-Type": "application/json" },
    }),
    signal: AbortSignal.timeout(GIVE_UP_AFTER_MS),
  });
  if (response.status === 204) return undefined as T;
  const reply = parse(text);
  // A hotel's Wi-Fi page, for example, also says 200. Only JSON comes from our server.
  if (reply === NOT_OURS) throw new ApiError(response.status, OUR_FAULT);
  if (response.ok) return reply as T;
  const { detail, fields } = (reply ?? {}) as { detail?: string; fields?: string[] };
  const wait = Number(response.headers.get("Retry-After"));
  throw new ApiError(response.status, detail ?? OUR_FAULT, fields, wait);
}

/** The whole reply, because the connection can also break in the middle of one. */
async function send(path: string, options: RequestInit) {
  try {
    const response = await fetch(path, options);
    return { response, text: await response.text() };
  } catch {
    throw new ApiError(0, NO_CONNECTION);
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return NOT_OURS;
  }
}
