import { API_ORIGIN } from "./config.js";

// The session cookie is the whole mechanism now — no token of any kind is
// ever held in page JS. Better Auth extends its rolling expiry server-side
// on each validated request, so there's no refresh call to make either.
export function authedFetch(path, options) {
  options = options || {};
  return fetch(API_ORIGIN + path, Object.assign({}, options, { credentials: "include" })).then(function (res) {
    if (res.status === 401) {
      location.replace("/login");
    }
    return res;
  });
}
