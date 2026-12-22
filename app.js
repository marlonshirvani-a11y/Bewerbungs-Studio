// ============================================================================
// KONFIGURATION (hier kannst du Werte anpassen)
// ============================================================================
const APP_CONFIG = {
  // Hinweis: Ein im Frontend eingetragener Key ist im Browser sichtbar.
  groqApiKey: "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",
  groqModel: "llama-3.3-70b-versatile",
  dailyAiLimitPerUser: 12,

  // Optional für echte Cloud-Datenbank + E-Mail-Login via Supabase:
  // Trage hier deine Project URL und den anon public Key ein, sobald angelegt.
  supabaseUrl: "",
  supabaseAnonKey: "",

  // Demo-Admin-Zugang für den lokalen Fallback (bei echtem Betrieb über Supabase/Backend absichern)
  demoAdminUser: "admin",
  demoAdminPass: "studio123!"
};

const AUTOFILL_PROFILES = {
  praktikum: {
    label: "Schülerpraktikum",
    targetRole: "Schülerpraktikum im Büro",
    targetCompany: "Muster GmbH",
    strengths: "zuverlässig, organisiert, lernbereit",
    experience: "Aktuell Schüler/in; erste praktische Erfahrungen in Gruppenarbeiten und Schulprojekten.",
    writingStyle: "bodenstaendig"
  },
  ausbildung: {
    label: "Ausbildung IT",
    targetRole: "Ausbildung zum Fachinformatiker",
    targetCompany: "NordCloud Systeme GmbH",
    strengths: "analytisch, lösungsorientiert, teamfähig",
    experience: "Eigene kleine Web-/Code-Projekte und solide Grundkenntnisse in Computer & Software.",
    writingStyle: "modern"
  },
  werkstudent: {
    label: "Werkstudent",
    targetRole: "Werkstudent Projektassistenz",
    targetCompany: "RheinWerk Digital AG",
    strengths: "strukturiert, eigenständig, kommunikationsstark",
    experience: "Studium sowie vorherige Praxiserfahrung in Organisation, Recherche und Dokumentation.",
    writingStyle: "modern"
  },
  minijob: {
    label: "Nebenjob",
    targetRole: "Nebenjob im Einzelhandel",
    targetCompany: "Marktplatz Handel GmbH",
    strengths: "freundlich, pünktlich, belastbar",
    experience: "Zuverlässige Arbeitsweise, Spaß am Umgang mit Menschen und flexible Einsatzzeiten.",
    writingStyle: "bodenstaendig"
  }
};

const QUICK_STRENGTHS = [
  "zuverlässig",
  "teamfähig",
  "schnelle Auffassungsgabe",
  "sorgfältig",
  "eigenständig",
  "kommunikationsstark"
];

// ============================================================================
// ZUSTAND & HILFSFUNKTIONEN
// ============================================================================
const STORAGE_KEYS = {
  drafts: "app_studio_drafts_v1",
  allRecordsAdmin: "app_studio_all_records_v1",
  quota: "app_studio_quota_v1",
  sessionUser: "app_studio_session_user_v1",
  theme: "app_studio_theme_v1"
};

let uploadedPhotoDataUrl = "";
let uploadedPdfSummary = "";
let currentUser = null;

function $(id) {
  return document.getElementById(id);
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(message) {
  const container = $("toastContainer");
  if (!container) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function setStatus(message) {
  const el = $("statusLine");
  if (el) el.textContent = message;
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function getUserBucketId() {
  return currentUser?.email || "guest";
}

function loadQuotaState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.quota) || "{}");
  } catch {
    return {};
  }
}

function getUsedQuotaToday() {
  const state = loadQuotaState();
  const bucket = state[getUserBucketId()];
  if (!bucket || bucket.date !== getTodayKey()) return 0;
  return Number(bucket.count) || 0;
}

function incrementQuotaToday() {
  const state = loadQuotaState();
  const key = getUserBucketId();
  const today = getTodayKey();
  const current = state[key]?.date === today ? Number(state[key].count) || 0 : 0;
  state[key] = { date: today, count: current + 1 };
  localStorage.setItem(STORAGE_KEYS.quota, JSON.stringify(state));
  renderQuotaBadge();
}

function renderQuotaBadge() {
  const badge = $("quotaBadge");
  if (!badge) return;
  const used = getUsedQuotaToday();
  badge.textContent = `KI-Limit heute: ${used} / ${APP_CONFIG.dailyAiLimitPerUser}`;
}

function hasRemainingQuota() {
  return getUsedQuotaToday() < APP_CONFIG.dailyAiLimitPerUser;
}

// ============================================================================
// FORMULARDATEN & NATÜRLICHER TEXTGENERATOR (MIT FALLBACK OHNE KEY)
// ============================================================================
function readFormData() {
  return {
    fullName: $("fullName")?.value.trim() || "",
    userEmail: $("userEmail")?.value.trim() || "",
    targetRole: $("targetRole")?.value.trim() || "",
    targetCompany: $("targetCompany")?.value.trim() || "",
    strengths: $("strengthsInput")?.value.trim() || "",
    experience: $("experienceInput")?.value.trim() || "",
    jobAd: $("jobAdInput")?.value.trim() || "",
    writingStyle: $("writingStyle")?.value || "bodenstaendig",
    mode: $("generatorMode")?.value || "groq"
  };
}

function formatStrengthPhrase(raw) {
  const list = raw.split(",").map((s) => s.trim()).filter(Boolean);
  if (!list.length) return "Zuverlässigkeit und Lernbereitschaft";
  if (list.length === 1) return list[0];
  return `${list.slice(0, -1).join(", ")} und ${list[list.length - 1]}`;
}

function buildLocalNaturalLetter(data) {
  const name = data.fullName || "[Dein Name]";
  const role = data.targetRole || "[Gewünschte Stelle]";
  const company = data.targetCompany || "[Firma]";
  const strengths = formatStrengthPhrase(data.strengths);

  const openingByStyle = {
    bodenstaendig: `ich möchte mich um die Stelle als ${role} bei ${company} bewerben. Die Aufgabe klingt praxisnah und passend zu dem, was ich gern mache.`,
    modern: `mit großem Interesse bewerbe ich mich als ${role} bei ${company}. Besonders reizt mich die Möglichkeit, direkt praktisch mitzuarbeiten.`,
    klassisch: `hiermit bewerbe ich mich um die Position als ${role} bei ${company}.`
  };

  const expLine = data.experience
    ? `Bisher bringe ich Folgendes mit: ${data.experience}.`
    : `Meine Stärken liegen vor allem in ${strengths}.`;

  const strengthLine = data.experience
    ? `Mir sind ${strengths} wichtig, weil so die Zusammenarbeit im Alltag gut funktioniert.`
    : `Ich arbeite mich zügig in neue Abläufe ein und halte Absprachen zuverlässig ein.`;

  return [
    `Betreff: Bewerbung als ${role}`,
    "",
    "Guten Tag,",
    "",
    openingByStyle[data.writingStyle] || openingByStyle.bodenstaendig,
    "",
    expLine,
    strengthLine,
    "",
    "Ich freue mich über eine Rückmeldung und ein Gespräch.",
    "",
    "Viele Grüße",
    name
  ].join("\n");
}

function buildAntiAiSystemPrompt(style) {
  return [
    "Du schreibst deutsche Bewerbungstexte, die wie von einem echten Menschen verfasst klingen.",
    "Vermeide typische KI-Floskeln und übertriebene Werbesprache (wie 'leidenschaftlich', 'hochmotiviert', 'Synergien', 'maßgeschneidert', 'in der heutigen schnelllebigen Zeit').",
    "Schreibe klar, konkret, ruhig und natürlich. Nutze keine leeren Füllsätze.",
    `Gewünschter Stil: ${style}.`
  ].join(" ");
}

async function callGroqChat(messages) {
  if (!APP_CONFIG.groqApiKey || !APP_CONFIG.groqApiKey.startsWith("gsk_")) {
    throw new Error("Kein gültiger Groq-Schlüssel hinterlegt.");
  }
  if (!hasRemainingQuota()) {
    throw new Error("Tageslimit für KI-Anfragen erreicht.");
  }

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${APP_CONFIG.groqApiKey}`
    },
    body: JSON.stringify({
      model: APP_CONFIG.groqModel,
      temperature: 0.65,
      messages
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq-Fehler (${response.status}): ${errText.slice(0, 140)}`);
  }

  incrementQuotaToday();
  const json = await response.json();
  const content = json?.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("Leere Antwort von der KI erhalten.");
  return content;
}

async function handleGenerateLetter(event) {
  event.preventDefault();
  const data = readFormData();
  const output = $("letterOutput");
  if (!output) return;

  if (data.mode === "local" || !hasRemainingQuota()) {
    output.value = buildLocalNaturalLetter(data);
    setStatus(
      !hasRemainingQuota()
        ? "Tageslimit erreicht – lokaler Vorlagen-Generator genutzt."
        : "Anschreiben lokal (ohne KI-Anfrage) erstellt."
    );
    return;
  }

  setStatus("Erstelle Anschreiben mit natürlichem Stil...");
  try {
    const userPrompt = [
      "Erstelle ein kurzes bis mittellanges Bewerbungsanschreiben auf Deutsch.",
      `Name: ${data.fullName || "nicht angegeben"}`,
      `Stelle: ${data.targetRole}`,
      `Firma: ${data.targetCompany}`,
      `Stärken: ${data.strengths || "nicht angegeben"}`,
      `Erfahrung/Stationen: ${data.experience || "nicht angegeben"}`,
      data.jobAd ? `Stellenanzeige:\n${data.jobAd}` : "",
      data.userEmail ? `Kontakt-E-Mail: ${data.userEmail}` : ""
    ].filter(Boolean).join("\n");

    const text = await callGroqChat([
      { role: "system", content: buildAntiAiSystemPrompt(data.writingStyle) },
      { role: "user", content: userPrompt }
    ]);

    output.value = text;
    setStatus("Anschreiben erstellt.");
  } catch (err) {
    output.value = buildLocalNaturalLetter(data);
    setStatus(`Fallback aktiv (${err.message})`);
    showToast("Lokaler Fallback verwendet.");
  }
}

// ============================================================================
// KI-ERGÄNZUNGSVORSCHLÄGE ("WAS FEHLT NOCH?") & FIRMEN-CHECK
// ============================================================================
async function handleSuggestMissing() {
  const data = readFormData();
  const currentLetter = $("letterOutput")?.value.trim() || "";
  const box = $("suggestionsBox");
  if (!box) return;

  box.hidden = false;

  if (!hasRemainingQuota() || data.mode === "local") {
    const tips = [];
    if (!data.fullName) tips.push("Deinen Namen eintragen.");
    if (!data.experience) tips.push("Konkrete Stationen (Schule, Praktikum, Nebenjob oder Projekte) ergänzen.");
    if (!data.strengths) tips.push("2–3 konkrete Stärken auswählen oder eintragen.");
    if (!data.jobAd) tips.push("Den Text der Stellenanzeige einfügen, um passende Punkte hervorzuheben.");
    if (!currentLetter) tips.push("Zuerst ein Anschreiben generieren oder einen Entwurf schreiben.");
    if (!tips.length) tips.push("Grunddaten sind vollständig – prüfe noch, ob konkrete Beispiele oder Ergebnisse passen.");

    box.innerHTML = `<strong>Ergänzungs-Vorschläge (lokal):</strong><ul>${tips.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>`;
    return;
  }

  box.innerHTML = "Prüfe Angaben und suche nach sinnvollen Ergänzungen...";
  try {
    const result = await callGroqChat([
      {
        role: "system",
        content: "Du bist ein sachlicher Bewerbungs-Coach auf Deutsch. Gib kurze, konkrete Stichpunkte, was im Anschreiben oder Lebenslauf noch ergänzt werden sollte (z. B. fehlende Angaben, konkrete Beispiele, Lücken zur Stellenanzeige). Keine Floskeln."
      },
      {
        role: "user",
        content: `Stelle: ${data.targetRole}\nFirma: ${data.targetCompany}\nStärken: ${data.strengths}\nErfahrung: ${data.experience}\nStellenanzeige: ${data.jobAd}\nAktueller Text:\n${currentLetter}`
      }
    ]);

    box.innerHTML = `<strong>Vorschläge, was du noch hinzufügen könntest:</strong><div class="hint">${escapeHtml(result).replace(/\n/g, "<br>")}</div>`;
  } catch (err) {
    box.innerHTML = `<strong>Hinweis:</strong> ${escapeHtml(err.message)}`;
  }
}

async function handleLookupCompany() {
  const companyName = $("targetCompany")?.value.trim();
  const box = $("companyLookupBox");
  if (!box) return;

  if (!companyName) {
    showToast("Bitte zuerst einen Firmennamen eingeben.");
    return;
  }

  box.hidden = false;
  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(companyName + " Standort Karriere Kontakt E-Mail")}`;

  if (!hasRemainingQuota() || $("generatorMode")?.value === "local") {
    box.innerHTML = `<strong>Firma:</strong> ${escapeHtml(companyName)}<br><span class="hint">Ohne KI-Abfrage: Prüfe Standort und Kontakt-E-Mail direkt über die Suche.</span><br><a href="${searchUrl}" target="_blank" rel="noopener noreferrer">In Websuche prüfen</a>`;
    return;
  }

  box.innerHTML = `Suche nach Infos zu <strong>${escapeHtml(companyName)}</strong>...`;
  try {
    const info = await callGroqChat([
      {
        role: "system",
        content: "Gib auf Deutsch eine kurze Übersicht zu dem genannten Unternehmen: möglicher Standort/Sitz, Branche und typische Kontakt-/Karriereseite. Markiere unsichere oder nicht verifizierte Details klar als 'unbedingt prüfen' und erfinde keine E-Mail-Adressen."
      },
      {
        role: "user",
        content: `Unternehmen: ${companyName}`
      }
    ]);

    box.innerHTML = `<strong>KI-Hinweise zu ${escapeHtml(companyName)} (bitte selbst prüfen):</strong><div class="hint">${escapeHtml(info).replace(/\n/g, "<br>")}</div><a href="${searchUrl}" target="_blank" rel="noopener noreferrer">Auf Google nach Standort &amp; Kontakt suchen</a>`;
  } catch (err) {
    box.innerHTML = `<strong>Hinweis:</strong> ${escapeHtml(err.message)} <a href="${searchUrl}" target="_blank" rel="noopener noreferrer">Websuche öffnen</a>`;
  }
}

// ============================================================================
// DATEI-UPLOAD (PROFILBILD & PDF) UND LEBENSLAUF IN NEUEM FENSTER
// ============================================================================
function handlePhotoChange(event) {
  const file = event.target.files?.[0];
  const img = $("photoPreview");
  if (!file || !img) return;

  const reader = new FileReader();
  reader.onload = () => {
    uploadedPhotoDataUrl = String(reader.result || "");
    img.src = uploadedPhotoDataUrl;
    img.hidden = false;
    showToast("Profilbild geladen.");
  };
  reader.readAsDataURL(file);
}

async function extractTextFromPdfFile(file) {
  // Einfache Textsuche in unkomprimierten PDF-Textblöcken als leichter Browser-Fallback
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const raw = new TextDecoder("latin1").decode(bytes);
  const matches = raw.match(/\(([^()]{3,120})\)/g) || [];
  const cleaned = matches
    .map((m) => m.slice(1, -1).replace(/\\[nrt()\\]/g, " ").trim())
    .filter((t) => /[A-Za-zÄÖÜäöüß]{2,}/.test(t));

  return cleaned.slice(0, 40).join(" • ");
}

async function handlePdfChange(event) {
  const file = event.target.files?.[0];
  const statusEl = $("pdfStatus");
  if (!file || !statusEl) return;

  statusEl.textContent = `Lese PDF: ${file.name} (${Math.round(file.size / 1024)} KB)...`;
  try {
    const snippet = await extractTextFromPdfFile(file);
    uploadedPdfSummary = snippet ? `PDF "${file.name}": ${snippet}` : `PDF "${file.name}" hochgeladen (kein Klartext erkennbar).`;
    statusEl.textContent = uploadedPdfSummary;
  } catch {
    uploadedPdfSummary = `PDF "${file.name}" hochgeladen.`;
    statusEl.textContent = uploadedPdfSummary;
  }
}

function openCvInNewWindow() {
  const data = readFormData();
  const win = window.open("", "_blank", "width=820,height=960");
  if (!win) {
    showToast("Popup blockiert – bitte Popups für diese Seite erlauben.");
    return;
  }

  const avatarHtml = uploadedPhotoDataUrl
    ? `<img src="${uploadedPhotoDataUrl}" alt="Profilbild" style="width:92px;height:92px;object-fit:cover;border-radius:50%;border:1px solid #cbd5e1;" />`
    : "";

  const strengthsItems = data.strengths
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => `<li>${escapeHtml(s)}</li>`)
    .join("");

  win.document.write(`<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <title>Lebenslauf – ${escapeHtml(data.fullName || "Bewerbung")}</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 36px; color: #111827; line-height: 1.5; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 20px; border-bottom: 2px solid #1f5eff; padding-bottom: 16px; }
    h1 { margin: 0 0 6px; font-size: 1.8rem; }
    h2 { margin-top: 24px; font-size: 1.1rem; color: #1f5eff; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
    .print-btn { margin-bottom: 20px; padding: 8px 14px; cursor: pointer; }
    @media print { .print-btn { display: none; } body { margin: 18px; } }
  </style>
</head>
<body>
  <button type="button" class="print-btn" onclick="window.print()">Als PDF speichern / Drucken</button>
  <div class="head">
    <div>
      <h1>${escapeHtml(data.fullName || "Dein Name")}</h1>
      <div>${escapeHtml(data.userEmail || "")}</div>
      <div><strong>Zielposition:</strong> ${escapeHtml(data.targetRole || "Bewerbung")}</div>
    </div>
    ${avatarHtml}
  </div>
  <h2>Stationen &amp; Erfahrungen</h2>
  <p>${escapeHtml(data.experience || "Noch keine Stationen eingetragen.").replace(/\n/g, "<br>")}</p>
  <h2>Stärken &amp; Kenntnisse</h2>
  <ul>${strengthsItems || "<li>Zuverlässigkeit</li>"}</ul>
  ${uploadedPdfSummary ? `<h2>Hochgeladene Dokumente</h2><p>${escapeHtml(uploadedPdfSummary)}</p>` : ""}
</body>
</html>`);
  win.document.close();
}

// ============================================================================
// ENTWÜRFE, AUTH & ADMIN-ZUGRIFF (SUPABASE-BEREIT + LOKALER FALLBACK)
// ============================================================================
function hasSupabaseConfigured() {
  return Boolean(APP_CONFIG.supabaseUrl && APP_CONFIG.supabaseAnonKey);
}

function getAllLocalDrafts() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.drafts) || "[]");
  } catch {
    return [];
  }
}

function saveAllLocalDrafts(list) {
  localStorage.setItem(STORAGE_KEYS.drafts, JSON.stringify(list));
}

function appendAdminAuditRecord(action, payload) {
  try {
    const records = JSON.parse(localStorage.getItem(STORAGE_KEYS.allRecordsAdmin) || "[]");
    records.unshift({
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      action,
      userEmail: currentUser?.email || payload.userEmail || "guest",
      targetRole: payload.targetRole || "",
      targetCompany: payload.targetCompany || "",
      createdAt: new Date().toISOString()
    });
    localStorage.setItem(STORAGE_KEYS.allRecordsAdmin, JSON.stringify(records.slice(0, 200)));
  } catch {
    // Ignorieren bei Storage-Einschränkung
  }
}

function renderDraftsList() {
  const listEl = $("draftsList");
  if (!listEl) return;

  const owner = getUserBucketId();
  const drafts = getAllLocalDrafts().filter((d) => d.owner === owner);

  if (!drafts.length) {
    listEl.innerHTML = `<li class="hint">Noch keine Entwürfe für "${escapeHtml(owner)}" gespeichert.</li>`;
    return;
  }

  listEl.innerHTML = drafts.map((d) => `
    <li class="draft-item">
      <span><strong>${escapeHtml(d.targetRole || "Entwurf")}</strong> – ${escapeHtml(d.targetCompany || "")}</span>
      <span class="inline-group">
        <button type="button" class="chip" data-load-draft="${escapeHtml(d.id)}">Laden</button>
        <button type="button" class="chip" data-del-draft="${escapeHtml(d.id)}">Löschen</button>
      </span>
    </li>
  `).join("");
}

function handleSaveDraft() {
  const data = readFormData();
  const letterText = $("letterOutput")?.value || "";
  const drafts = getAllLocalDrafts();
  const id = `draft_${Date.now()}`;

  drafts.unshift({
    id,
    owner: getUserBucketId(),
    ...data,
    letterText,
    updatedAt: new Date().toISOString()
  });

  saveAllLocalDrafts(drafts);
  appendAdminAuditRecord("save_draft", data);
  renderDraftsList();
  showToast("Entwurf gespeichert.");
}

async function handleAuthAction(mode) {
  const email = $("authEmail")?.value.trim() || "";
  const password = $("authPassword")?.value || "";
  if (!email || password.length < 6) {
    showToast("Bitte E-Mail und Passwort (mind. 6 Zeichen) eingeben.");
    return;
  }

  if (hasSupabaseConfigured()) {
    const endpoint = mode === "register"
      ? `${APP_CONFIG.supabaseUrl}/auth/v1/signup`
      : `${APP_CONFIG.supabaseUrl}/auth/v1/token?grant_type=password`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: APP_CONFIG.supabaseAnonKey
      },
      body: JSON.stringify({ email, password })
    });
    const body = await res.json();
    if (!res.ok) {
      showToast(body.msg || body.error_description || "Auth-Fehler");
      return;
    }
    currentUser = { email, accessToken: body.access_token || "" };
  } else {
    currentUser = { email, accessToken: "local-demo-token" };
  }

  localStorage.setItem(STORAGE_KEYS.sessionUser, JSON.stringify(currentUser));
  $("authStatus").textContent = `Status: Angemeldet als ${currentUser.email}`;
  renderQuotaBadge();
  renderDraftsList();
  showToast(mode === "register" ? "Registriert & angemeldet." : "Erfolgreich angemeldet.");
}

function handleLogout() {
  currentUser = null;
  localStorage.removeItem(STORAGE_KEYS.sessionUser);
  $("authStatus").textContent = "Status: Nicht angemeldet (lokaler Modus aktiv).";
  renderQuotaBadge();
  renderDraftsList();
  showToast("Abgemeldet.");
}

function handleAdminUnlock() {
  const user = $("adminUserInput")?.value.trim() || "";
  const pass = $("adminPassInput")?.value || "";
  const container = $("adminDataContainer");
  if (!container) return;

  if (user !== APP_CONFIG.demoAdminUser || pass !== APP_CONFIG.demoAdminPass) {
    showToast("Admin-Benutzername oder Passwort stimmt nicht.");
    return;
  }

  const records = JSON.parse(localStorage.getItem(STORAGE_KEYS.allRecordsAdmin) || "[]");
  container.hidden = false;

  if (!records.length) {
    container.innerHTML = `<p class="hint">Keine Admin-Einträge vorhanden.</p>`;
    return;
  }

  container.innerHTML = records.map((r) => `
    <div class="draft-item">
      <span><strong>${escapeHtml(r.userEmail)}</strong> · ${escapeHtml(r.targetRole)} (${escapeHtml(r.targetCompany)})</span>
      <button type="button" class="chip" data-admin-delete="${escapeHtml(r.id)}">Eintrag löschen</button>
    </div>
  `).join("");
}

// ============================================================================
// INITIALISIERUNG
// ============================================================================
function initChipsAndAutofill() {
  const autofillWrap = $("autofillButtons");
  if (autofillWrap) {
    autofillWrap.innerHTML = Object.entries(AUTOFILL_PROFILES)
      .map(([key, cfg]) => `<button type="button" class="chip" data-autofill-key="${key}">${escapeHtml(cfg.label)}</button>`)
      .join("");
  }

  const chipWrap = $("strengthChips");
  if (chipWrap) {
    chipWrap.innerHTML = QUICK_STRENGTHS
      .map((s) => `<button type="button" class="chip" data-strength-chip="${escapeHtml(s)}">+ ${escapeHtml(s)}</button>`)
      .join("");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
  if (savedTheme === "dark") document.body.setAttribute("data-theme", "dark");

  try {
    currentUser = JSON.parse(localStorage.getItem(STORAGE_KEYS.sessionUser) || "null");
    if (currentUser?.email) {
      $("authStatus").textContent = `Status: Angemeldet als ${currentUser.email}`;
    }
  } catch {
    currentUser = null;
  }

  initChipsAndAutofill();
  renderQuotaBadge();
  renderDraftsList();

  $("themeToggleBtn")?.addEventListener("click", () => {
    const next = document.body.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.body.setAttribute("data-theme", next);
    localStorage.setItem(STORAGE_KEYS.theme, next);
  });

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;

    const afKey = target.getAttribute("data-autofill-key");
    if (afKey && AUTOFILL_PROFILES[afKey]) {
      const p = AUTOFILL_PROFILES[afKey];
      $("targetRole").value = p.targetRole;
      $("targetCompany").value = p.targetCompany;
      $("strengthsInput").value = p.strengths;
      $("experienceInput").value = p.experience;
      $("writingStyle").value = p.writingStyle;
      showToast(`Profil "${p.label}" eingefügt.`);
      return;
    }

    const chipStrength = target.getAttribute("data-strength-chip");
    if (chipStrength) {
      const input = $("strengthsInput");
      const current = input.value.split(",").map((x) => x.trim()).filter(Boolean);
      if (!current.includes(chipStrength)) {
        current.push(chipStrength);
        input.value = current.join(", ");
      }
      return;
    }

    const loadId = target.getAttribute("data-load-draft");
    if (loadId) {
      const found = getAllLocalDrafts().find((d) => d.id === loadId);
      if (found) {
        $("fullName").value = found.fullName || "";
        $("userEmail").value = found.userEmail || "";
        $("targetRole").value = found.targetRole || "";
        $("targetCompany").value = found.targetCompany || "";
        $("strengthsInput").value = found.strengths || "";
        $("experienceInput").value = found.experience || "";
        $("jobAdInput").value = found.jobAd || "";
        $("writingStyle").value = found.writingStyle || "bodenstaendig";
        $("letterOutput").value = found.letterText || "";
        showToast("Entwurf geladen.");
      }
      return;
    }

    const delId = target.getAttribute("data-del-draft");
    if (delId) {
      saveAllLocalDrafts(getAllLocalDrafts().filter((d) => d.id !== delId));
      renderDraftsList();
      showToast("Entwurf gelöscht.");
      return;
    }

    const adminDelId = target.getAttribute("data-admin-delete");
    if (adminDelId) {
      const records = JSON.parse(localStorage.getItem(STORAGE_KEYS.allRecordsAdmin) || "[]")
        .filter((r) => r.id !== adminDelId);
      localStorage.setItem(STORAGE_KEYS.allRecordsAdmin, JSON.stringify(records));
      handleAdminUnlock();
      showToast("Admin-Eintrag gelöscht.");
    }
  });

  $("applicationForm")?.addEventListener("submit", handleGenerateLetter);
  $("suggestMissingBtn")?.addEventListener("click", handleSuggestMissing);
  $("lookupCompanyBtn")?.addEventListener("click", handleLookupCompany);
  $("photoUpload")?.addEventListener("change", handlePhotoChange);
  $("pdfUpload")?.addEventListener("change", handlePdfChange);
  $("openCvWindowBtn")?.addEventListener("click", openCvInNewWindow);

  $("copyLetterBtn")?.addEventListener("click", async () => {
    const val = $("letterOutput")?.value || "";
    if (!val) return;
    await navigator.clipboard.writeText(val);
    showToast("In die Zwischenablage kopiert.");
  });

  $("saveDraftBtn")?.addEventListener("click", handleSaveDraft);

  $("downloadTxtBtn")?.addEventListener("click", () => {
    const blob = new Blob([$("letterOutput")?.value || ""], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "anschreiben.txt";
    a.click();
    URL.revokeObjectURL(url);
  });

  $("loginBtn")?.addEventListener("click", () => handleAuthAction("login"));
  $("registerBtn")?.addEventListener("click", () => handleAuthAction("register"));
  $("logoutBtn")?.addEventListener("click", handleLogout);
  $("adminUnlockBtn")?.addEventListener("click", handleAdminUnlock);
});
