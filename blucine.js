document.documentElement.classList.add("has-js");

const year = document.querySelector("[data-current-year]");
if (year) year.textContent = new Date().getFullYear();

for (const link of document.querySelectorAll('a[target="_blank"]')) {
  if (!link.getAttribute("aria-label")) {
    link.setAttribute("aria-label", `${link.textContent.trim()} (opens in a new tab)`);
  }
}

// Load the third-party video player only when the visitor chooses to play.
for (const preview of document.querySelectorAll("[data-video-id]")) {
  preview.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const id = preview.dataset.videoId;
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return;
    event.preventDefault();
    const player = document.createElement("iframe");
    player.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1";
    player.title = preview.dataset.videoTitle || "Video player";
    player.className = "video-player";
    player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    player.allowFullscreen = true;
    preview.replaceWith(player);
    player.focus();
  });
}

// Local, anonymous event hooks for future analytics integration. No network request.
const signal = (action) => document.dispatchEvent(new CustomEvent("blucinelab:engagement", {
  detail: { action, path: location.pathname }
}));
for (const a of document.querySelectorAll('a[href="/start-project/"], a[href="/it/contatti/"]')) {
  a.addEventListener("click", () => signal("enquiry_open"));
}
const enquiryForm = document.querySelector("[data-enquiry-form]");
if (enquiryForm) {
  const italian = document.documentElement.lang === "it";
  const status = enquiryForm.querySelector("[data-enquiry-status]");
  const preview = enquiryForm.querySelector("[data-enquiry-preview]");
  const previewText = preview.querySelector("textarea");
  const fields = enquiryForm.querySelector("[data-enquiry-fields]");
  const buildEnquiry = () => {
    const data = new FormData(enquiryForm);
    const value = (name) => String(data.get(name) || "").trim();
    const type = value("project-type") || "Project";
    const org = value("organisation");
    const body = [
      "Name / Nome: " + value("name"),
      "Email: " + value("email"),
      org && "Organisation / Organizzazione: " + org,
      "Project type / Tipo: " + type,
      value("location-dates") && "Location / timing: " + value("location-dates"),
      value("budget") && "Budget: " + value("budget"),
      value("reference") && "Reference: " + value("reference"),
      "", "Brief:", value("brief")
    ].filter(x => x !== false).join("\n");
    return { subject: "Project enquiry — " + type + (org ? " — " + org : ""), body };
  };
  const prepare = () => {
    if (!enquiryForm.reportValidity()) return null;
    const enquiry = buildEnquiry();
    previewText.value = enquiry.subject + "\n\n" + enquiry.body;
    preview.hidden = false;
    return enquiry;
  };
  const openDraft = () => {
    const enquiry = prepare();
    if (!enquiry) return;
    const mailto = "mailto:blucinelab@gmail.com?subject=" + encodeURIComponent(enquiry.subject) + "&body=" + encodeURIComponent(enquiry.body);
    // Long mailto URLs can be truncated by mail clients. Preserve the full local preview instead.
    if (mailto.length > 1800) {
      status.textContent = italian ? "Brief pronto. Copialo e incollalo nella tua email." : "Brief ready. Copy it into your email app.";
      return;
    }
    status.textContent = italian ? "Bozza preparata. Controlla la tua app email e invia il messaggio." : "Draft prepared. Check your email app and send it.";
    signal("enquiry_draft_prepared");
    location.href = mailto;
  };
  enquiryForm.addEventListener("submit", e => { e.preventDefault(); openDraft(); });
  enquiryForm.querySelector("[data-prepare-enquiry]").addEventListener("click", openDraft);
  enquiryForm.querySelector("[data-copy-enquiry]").addEventListener("click", async () => {
    if (!prepare()) return;
    try {
      await navigator.clipboard.writeText(previewText.value);
      status.textContent = italian ? "Brief copiato. Incollalo nella tua email." : "Brief copied. Paste it into your email.";
      signal("enquiry_brief_copied");
    } catch {
      previewText.focus(); previewText.select();
      status.textContent = italian ? "Seleziona e copia il brief qui sotto." : "Select and copy the brief below.";
    }
  });
  fields.disabled = false;
  enquiryForm.hidden = false;
}

// Use native controls without JavaScript; enhance to a discreet, accessible
// play/pause button when the motion study is available.
for (const video of document.querySelectorAll("[data-practice-motion]")) {
  const button = video.closest(".motion-study")?.querySelector(".motion-toggle");
  if (button) {
    const update = () => {
      button.textContent = video.paused ? "Play" : "Pause";
      button.setAttribute("aria-label", (video.paused ? "Play" : "Pause") + " Secondo corpo");
    };
    video.addEventListener("play", update);
    video.addEventListener("pause", update);
    video.addEventListener("error", update);
    button.addEventListener("click", () => {
      if (video.paused) {
        video.muted = true;
        video.play().catch(update);
      } else {
        video.pause();
      }
    });
    video.controls = false;
    button.hidden = false;
    update();
  }
  // Muted inline playback begins only when the study is on screen.
  // The static poster and manual control remain for reduced-motion visitors.
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      video.muted = true;
      video.play().catch(() => {});
      observer.disconnect();
    }, { threshold: 0.35 });
    observer.observe(video);
  }
}
