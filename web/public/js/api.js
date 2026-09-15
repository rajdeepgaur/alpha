// Access token lives ONLY in this closure-scoped variable — never localStorage,
// so it cannot survive a reload and is invisible to any other script (XSS blast
// radius bounded to the current tab's lifetime). The refresh token that renews
// it is an httpOnly cookie this page never reads (see AGENTS.md §2a).
var ensureAccessToken, authedFetch;

(function () {
  var accessToken = null;
  var refreshPromise = null;

  function refresh() {
    if (!refreshPromise) {
      refreshPromise = fetch(API_ORIGIN + "/api/v1/auth/refresh", {
        method: "POST",
        credentials: "include"
      })
        .then(function (res) {
          if (!res.ok) throw new Error("refresh failed");
          return res.json();
        })
        .then(function (data) {
          accessToken = data.accessToken;
          return accessToken;
        })
        .finally(function () {
          refreshPromise = null;
        });
    }
    return refreshPromise;
  }

  ensureAccessToken = function () {
    if (accessToken) return Promise.resolve(accessToken);
    return refresh();
  };

  authedFetch = function (path, options) {
    options = options || {};
    return ensureAccessToken()
      .catch(function () {
        return null;
      })
      .then(function (token) {
        return doFetch(path, options, token);
      })
      .then(function (res) {
        if (res.status !== 401) return res;
        return refresh()
          .catch(function () {
            return null;
          })
          .then(function (token) {
            if (!token) {
              location.replace("/login");
              return res;
            }
            return doFetch(path, options, token);
          });
      });
  };

  function doFetch(path, options, token) {
    var headers = Object.assign({}, options.headers || {});
    if (token) headers.Authorization = "Bearer " + token;
    return fetch(API_ORIGIN + path, Object.assign({}, options, { headers: headers }));
  }
})();
