// bigM Lab: Google Analytics, only for visitors who accept it
//
// Nothing is requested from Google until someone clicks Accept. The answer is
// remembered for a year, and "Cookie settings" in the footer changes it.
// If you change what is measured here, update privacy.html as well.

(() => {
  const TAG_ID = "GTM-KXRDNBP9";                    // Google tag; contains Analytics property G-BX08MGZE4R
  const KEY = "bigmlab-analytics";
  const POLICY = new URL("../../privacy.html", document.currentScript.src).href;   // also right for pages in folders
  const YEAR = 365 * 24 * 60 * 60 * 1000;
  const isLive = /(^|\.)bigmlab\.com$/.test(location.hostname);   // visits to local copies are not counted
  let running = false;

  const read = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return saved && Date.now() - saved.at < YEAR ? saved.answer : null;
    } catch { return null; }
  };
  const save = (answer) => { try { localStorage.setItem(KEY, JSON.stringify({ answer, at: Date.now() })); } catch { /* private mode: ask again next time */ } };

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  const start = () => {
    if (running || !isLive) return;
    running = true;
    gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    gtag("js", new Date());
    const tag = document.createElement("script");
    tag.async = true;
    tag.src = `https://www.googletagmanager.com/gtm.js?id=${TAG_ID}`;
    document.head.append(tag);
  };

  // Changed their mind: remove Google's cookies and reload, so the tag is really gone
  const stop = () => {
    const names = document.cookie.split("; ").map((c) => c.split("=")[0]).filter((n) => n.startsWith("_ga"));
    const host = location.hostname.replace(/^www\./, "");
    names.forEach((n) => ["", `; domain=${host}`, `; domain=.${host}`].forEach((d) => { document.cookie = `${n}=; path=/; max-age=0${d}`; }));
    if (running) location.reload();
  };

  let box = null;
  const ask = (focus) => {
    if (!box) {
      box = document.createElement("section");
      box.className = "consent";
      box.setAttribute("aria-label", "Cookie choice");
      box.innerHTML = `<p>May we use Google Analytics to see how people use this website? It sets cookies. <a href="${POLICY}">Privacy Policy</a></p>
        <div><button type="button" class="btn btn-ghost" data-answer="no">Decline</button><button type="button" class="btn btn-ghost" data-answer="yes">Accept</button></div>`;
      box.addEventListener("click", (e) => {
        const answer = e.target.dataset.answer;
        if (!answer) return;
        save(answer);
        box.remove(); box = null;
        answer === "yes" ? start() : stop();
      });
      document.body.append(box);
    }
    if (focus) box.querySelector("button").focus();
  };

  const answer = read();
  if (answer === "yes") start();
  else if (!answer && !navigator.globalPrivacyControl) {          // a browser-wide "do not track me" counts as no
    if (!document.querySelector(".hero, .lost")) ask();
    else {                                                         // home and 404 page: let people see the particles first
      const later = () => { clearTimeout(timer); removeEventListener("scroll", later); if (!read()) ask(); };
      const timer = setTimeout(later, 10000);
      addEventListener("scroll", later, { passive: true });
    }
  }

  document.querySelectorAll(".cookie-settings").forEach((b) => {
    b.hidden = false;
    b.addEventListener("click", () => ask(true));
  });

  // The two clicks that matter: writing an email, and heading for the contact section
  document.addEventListener("click", (e) => {
    const link = running && e.target.closest("a[href]");
    if (!link) return;
    if (link.protocol === "mailto:") gtag("event", "generate_lead", { method: "email" });
    else if (link.matches(".btn-primary") && link.hash === "#contact") gtag("event", "start_project");
  });
})();
