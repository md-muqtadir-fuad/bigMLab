// bigM Lab: shared script for all pages

document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");

  // Mobile menu
  if (toggle && nav) {
    const setOpen = (open) => {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };

    toggle.addEventListener("click", () => {
      setOpen(!nav.classList.contains("is-open"));
    });

    // Close after picking a link (same-page anchors) or pressing Escape
    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });
  }

  // Pause the hero animation while it is scrolled out of view
  const orbit = document.querySelector(".orbit");
  if (orbit && "IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      orbit.classList.toggle("is-paused", !entry.isIntersecting);
    }).observe(orbit);
  }

  // Current year in the footer
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = new Date().getFullYear();
  });
});
