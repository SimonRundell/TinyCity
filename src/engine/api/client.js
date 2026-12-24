/**
 * client.js — thin axios wrapper around the PHP backend in /api. In dev,
 * Vite (5173) and Laragon's Apache (80, same project root) are different
 * origins, so requests go to Laragon directly over CORS (see api/cors.php);
 * in production the built frontend and /api are served same-origin.
 */

import axios from 'axios';

const API_BASE = import.meta.env.DEV ? 'http://localhost/api' : '/api';
const TOKEN_KEY = 'tinycity:token';

/** @returns {string|null} the stored JWT, if the player is logged in */
export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

/** @param {string} token */
export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

const http = axios.create({ baseURL: API_BASE });

http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** @param {import('axios').AxiosError} error @returns {never} */
function rethrowWithMessage(error) {
  const message = error.response?.data?.error || 'Something went wrong talking to the server.';
  throw new Error(message);
}

export const auth = {
  /** @param {{email:string, password:string, displayName:string}} body */
  async register(body) {
    try {
      const { data } = await http.post('/auth/register.php', body);
      return data;
    } catch (e) {
      rethrowWithMessage(e);
    }
  },
  /** @param {{email:string, password:string}} body */
  async login(body) {
    try {
      const { data } = await http.post('/auth/login.php', body);
      return data;
    } catch (e) {
      rethrowWithMessage(e);
    }
  },
  /** @returns {Promise<{user:object}>} throws if the stored token is missing/invalid/expired */
  async me() {
    try {
      const { data } = await http.get('/auth/me.php');
      return data;
    } catch (e) {
      rethrowWithMessage(e);
    }
  },
  /** @param {{email:string}} body */
  async requestReset(body) {
    try {
      const { data } = await http.post('/auth/request-reset.php', body);
      return data;
    } catch (e) {
      rethrowWithMessage(e);
    }
  },
  /** @param {{token:string, newPassword:string}} body */
  async resetPassword(body) {
    try {
      const { data } = await http.post('/auth/reset-password.php', body);
      return data;
    } catch (e) {
      rethrowWithMessage(e);
    }
  },
};

export const saves = {
  /**
   * Creates (id null) or updates (id given) one named save slot ("city").
   * @param {number|null} id
   * @param {string} name
   * @param {object} data the Game.serialize() shape
   * @returns {Promise<{ok:true, id:number, score:object}>} id is the slot's id — capture it for a new save, so later autosaves keep targeting the same one
   */
  async push(id, name, data) {
    try {
      const { data: body } = await http.post('/saves/save.php', { id, name, data });
      return body;
    } catch (e) {
      rethrowWithMessage(e);
    }
  },
  /**
   * @param {number} id
   * @returns {Promise<{save:object, id:number, name:string}>}
   */
  async pull(id) {
    try {
      const { data } = await http.get('/saves/load.php', { params: { id } });
      return data;
    } catch (e) {
      rethrowWithMessage(e);
    }
  },
  /** @returns {Promise<{saves:object[]}>} every save slot on this account, most recently updated first */
  async list() {
    try {
      const { data } = await http.get('/saves/list.php');
      return data;
    } catch (e) {
      rethrowWithMessage(e);
    }
  },
  /** @param {number} id */
  async remove(id) {
    try {
      const { data } = await http.post('/saves/delete.php', { id });
      return data;
    } catch (e) {
      rethrowWithMessage(e);
    }
  },
};

export const events = {
  /**
   * Fire-and-forget diagnostic log line, appended server-side to
   * api/logs/transactions-<date>.log — used to inspect economy bugs (e.g.
   * a coin bubble vanishing without its rent actually being collected)
   * after the fact. Never throws and never blocks gameplay: a logged-out
   * player or a dropped request just means that line didn't land.
   * @param {string} event short dotted name, e.g. 'rent.collect'
   * @param {object} [context]
   */
  log(event, context = {}) {
    http.post('/events/log.php', { event, context }).catch(() => {});
  },
};

export const leaderboard = {
  /** @param {number} [limit] */
  async top(limit = 20) {
    try {
      const { data } = await http.get('/leaderboard/top.php', { params: { limit } });
      return data;
    } catch (e) {
      rethrowWithMessage(e);
    }
  },
};
