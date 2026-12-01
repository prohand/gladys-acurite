// -----------------------------------------------------------------------------
// My AcuRite cloud client.
//
// AcuRite publishes no public API: the My AcuRite web dashboard reads its data
// from marapi.myacurite.com, and this client speaks the same JSON the
// dashboard does (the route every community integration takes, Hubitat and
// SmartThings drivers alike):
//
//   POST /users/login                                {email, password, remember}
//        -> { token_id, user: { account_users: [{ account_id }] } }
//   GET  /accounts/{account}/dashboard/hubs          header x-one-vue-token
//        -> { account_hubs: [{ id, name, ... }] }
//   GET  /accounts/{account}/dashboard/hubs/{hub}    header x-one-vue-token
//        -> { name, timezone, devices: [{ id, name, sensors: [...] }] }
//
// The readings come from the AcuRite hub (Access, smartHUB) that uploads them:
// there is no local API on the sensors themselves.
//
// Never log the token nor the password: logs are shared in support threads.
// -----------------------------------------------------------------------------

export const API_BASE_URL = 'https://marapi.myacurite.com';

// The dashboard session lasts about an hour: renew it a little before, and
// whenever the API rejects it earlier (401/403).
const SESSION_TTL_MS = 55 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15_000;

/** The account refused the credentials: retrying will not help. */
export class AcuRiteAuthError extends Error {
  constructor(message = 'My AcuRite refused the email or password') {
    super(message);
    this.name = 'AcuRiteAuthError';
  }
}

/** My AcuRite is unreachable or answered with an error: retried later. */
export class AcuRiteApiError extends Error {
  constructor(message, status = null) {
    super(message);
    this.name = 'AcuRiteApiError';
    this.status = status;
  }
}

// A 4xx on login means the API answered and refused the account; a timeout or
// a rate limit is not a credential problem.
const isCredentialRefusal = (status) =>
  status !== null && status >= 400 && status < 500 && status !== 408 && status !== 429;

/**
 * @param {object} options
 * @param {string} options.email My AcuRite account email
 * @param {string} options.password My AcuRite account password
 * @param {typeof fetch} [options.fetch] injected in the tests (no network)
 * @param {() => number} [options.now]
 */
export function createAcuRiteClient({
  email,
  password,
  fetch: fetchImpl = globalThis.fetch,
  baseUrl = API_BASE_URL,
  now = Date.now,
}) {
  let session = null; // { token, accountId, expiresAt }

  async function request(method, path, { body, token } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) {
      headers['x-one-vue-token'] = token;
    }
    let response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new AcuRiteApiError(`My AcuRite is unreachable (${err.message})`);
    }
    if (!response.ok) {
      throw new AcuRiteApiError(`My AcuRite answered HTTP ${response.status}`, response.status);
    }
    try {
      return await response.json();
    } catch {
      throw new AcuRiteApiError('My AcuRite sent an unreadable answer', response.status);
    }
  }

  async function login() {
    if (!email || !password) {
      throw new AcuRiteAuthError('The My AcuRite email or password is missing');
    }
    let data;
    try {
      data = await request('POST', '/users/login', { body: { remember: true, email, password } });
    } catch (err) {
      if (isCredentialRefusal(err.status)) {
        throw new AcuRiteAuthError();
      }
      throw err;
    }
    const token = data?.token_id;
    const accountId = data?.user?.account_users?.[0]?.account_id;
    if (!token || accountId === undefined || accountId === null) {
      throw new AcuRiteApiError('My AcuRite login answer has no session or account');
    }
    session = { token, accountId, expiresAt: now() + SESSION_TTL_MS };
    return session;
  }

  // GET on an account path, logging in when needed and once again when a
  // cached session is rejected.
  async function authenticatedGet(pathOf) {
    const cached = session !== null && now() < session.expiresAt;
    const current = cached ? session : await login();
    try {
      return await request('GET', pathOf(current.accountId), { token: current.token });
    } catch (err) {
      if (cached && (err.status === 401 || err.status === 403)) {
        session = null;
        const renewed = await login();
        return request('GET', pathOf(renewed.accountId), { token: renewed.token });
      }
      throw err;
    }
  }

  return {
    login,

    /** The hubs of the account: `[{ id, name, ... }]`. */
    async getHubs() {
      const data = await authenticatedGet((account) => `/accounts/${account}/dashboard/hubs`);
      return Array.isArray(data?.account_hubs) ? data.account_hubs : [];
    },

    /** The dashboard of one hub: its location and its devices with their readings. */
    async getHubDashboard(hubId) {
      return authenticatedGet(
        (account) => `/accounts/${account}/dashboard/hubs/${encodeURIComponent(hubId)}`,
      );
    },

    /** Forget the session (credentials changed). */
    logout() {
      session = null;
    },
  };
}
