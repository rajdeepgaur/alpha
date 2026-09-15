// Active-nav-link highlighting only — no auth logic in 2a.
(function () {
  var path = location.pathname.replace(/\/$/, "");
  var currentPage = path === "" ? "index" : path.split("/").pop();

  document.querySelectorAll("[data-nav-link]").forEach(function (link) {
    var target = link.getAttribute("data-nav-link");
    if (target === currentPage) {
      link.classList.add("text-cyan-400");
      link.classList.remove("text-slate-400");
    }
  });
})();
