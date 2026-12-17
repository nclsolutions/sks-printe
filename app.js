const STORAGE_KEY = "sks_printe_jobs";
const USERS_KEY = "sks_printe_users";
const WEBSITE_URL = "https://nclsolutions.github.io/ncl-solutions-store/";
const sksSupabase = window.supabase?.createClient(
  window.SKS_SUPABASE_CONFIG.url,
  window.SKS_SUPABASE_CONFIG.anonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "sks-printe-auth"
    }
  }
);
const SERVICE_PRICES = {
  "Black & White Photocopy": 20,
  "Black & White Printout": 30,
  "Colour Photocopy": 40,
  "Colour Printout": 50
};
const loginScreen = document.querySelector("#loginScreen");
const app = document.querySelector("#app");

function getJobs() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}

function saveJobs(jobs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
}

function formatMoney(value) {
  return Number(value || 0).toFixed(2);
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

function calculate() {
  const pages = Math.max(0, Number(document.querySelector("#pages").value) || 0);
  const copies = Math.max(0, Number(document.querySelector("#copies").value) || 0);
  const service = document.querySelector("#service").value;
  const price = SERVICE_PRICES[service] || 0;
  document.querySelector("#pricePerPage").value = price;
  const size = document.querySelector('input[name="paperSize"]:checked').value;
  const total = pages * copies * price;
  document.querySelector("#totalAmount").textContent = formatMoney(total);
  document.querySelector("#quickTotal").textContent = formatMoney(total);
  document.querySelector("#quickDetail").textContent = `${service} - ${size} - ${pages} page(s) x ${copies} copy/copies`;
}

function showView(name) {
  document.querySelectorAll(".view").forEach(view => view.classList.add("hidden"));
  document.querySelector(`#${name}View`).classList.remove("hidden");
  document.querySelectorAll(".nav-button").forEach(button => button.classList.toggle("active", button.dataset.view === name));
  if (name === "history") renderHistory();
  if (name === "report") renderReport();
}

function renderHistory() {
  const query = document.querySelector("#historySearch").value.toLowerCase();
  const rows = getJobs().slice().reverse()
    .filter(job => `${job.customer} ${job.phone} ${job.id} ${job.service} ${job.size}`.toLowerCase().includes(query))
    .map(job => `<tr><td>${job.date} ${job.time}</td><td>${job.id}</td><td>${escapeHtml(job.customer || "-")}</td><td>${escapeHtml(job.phone || "-")}</td><td>${escapeHtml(job.service)}</td><td>${job.size}</td><td>${job.pages}</td><td>${job.copies}</td><td>Rs. ${formatMoney(job.total)}</td><td><button class="danger delete-job" data-job-id="${job.id}" type="button">Delete</button></td></tr>`)
    .join("");
  document.querySelector("#historyBody").innerHTML = rows || '<tr><td colspan="10">No jobs found.</td></tr>';
  document.querySelectorAll(".delete-job").forEach(button => button.addEventListener("click", () => deleteJob(button.dataset.jobId)));
}

function renderReport() {
  const date = document.querySelector("#reportDate").value;
  const jobs = getJobs().filter(job => job.dateKey === date);
  document.querySelector("#reportJobs").textContent = jobs.length;
  document.querySelector("#reportPages").textContent = jobs.reduce((sum, job) => sum + Number(job.pages) * Number(job.copies), 0);
  document.querySelector("#reportSales").textContent = `Rs. ${formatMoney(jobs.reduce((sum, job) => sum + Number(job.total), 0))}`;
  document.querySelector("#reportBody").innerHTML = jobs.map(job =>
    `<tr><td>${job.time}</td><td>${job.id}</td><td>${escapeHtml(job.service)}</td><td>${job.size}</td><td>${job.pages}</td><td>${job.copies}</td><td>Rs. ${formatMoney(job.total)}</td><td><button class="danger delete-job" data-job-id="${job.id}" type="button">Delete</button></td></tr>`
  ).join("") || '<tr><td colspan="8">No jobs for this date.</td></tr>';
  document.querySelectorAll("#reportBody .delete-job").forEach(button => button.addEventListener("click", () => deleteJob(button.dataset.jobId)));
}

function customerMessage() {
  return `SKS PRINTE

සිංහල:
SKS PRINTE අපගේ සේවාව ලබාගත් ඔබට ස්තුතියි.

English:
Thank you for using SKS PRINTE.

தமிழ்:
SKS PRINTE சேவையைப் பயன்படுத்தியதற்கு நன்றி.

Website: ${WEBSITE_URL}`;
}

function normalizedPhone() {
  const digits = document.querySelector("#customerPhone").value.replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("94") ? digits : `94${digits.replace(/^0/, "")}`;
}

function getUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; }
  catch { return []; }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

document.querySelector("#registerForm").addEventListener("submit", event => {
  event.preventDefault();
  const name = document.querySelector("#registerName").value.trim();
  const username = document.querySelector("#registerUser").value.trim().toLowerCase();
  const email = document.querySelector("#registerEmail").value.trim();
  const password = document.querySelector("#registerPassword").value;
  if (!name || !email || !username || !password) return alert("Please complete all registration fields.");
  if (password.length < 4) return alert("Password must be at least 4 characters.");
  registerLive(name, email, username, password);
});

async function registerLive(name, email, username, password) {
  const errorBox = document.querySelector("#registerError");
  errorBox.hidden = true;
  if (!sksSupabase) {
    errorBox.textContent = "Live registration service is unavailable.";
    errorBox.hidden = false;
    return;
  }
  const submitButton = document.querySelector("#registerForm button[type='submit']");
  submitButton.disabled = true;
  submitButton.textContent = "Registering...";
  const { data, error } = await sksSupabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: location.href }
  });
  submitButton.disabled = false;
  submitButton.textContent = "Register";
  if (error) {
    errorBox.textContent = error.status === 429 || error.code === "over_email_send_rate_limit"
      ? "Too many registration emails. Please wait a few minutes and try again, or use an already verified account."
      : error.message;
    errorBox.hidden = false;
    return;
  }
  if (!data.user) {
    errorBox.textContent = "Registration requires email confirmation.";
    errorBox.hidden = false;
    loginScreen.classList.add("show-login");
    document.querySelector("#loginUser").value = email;
    document.querySelector("#loginPassword").focus();
    return;
  }
  const { error: profileError } = await sksSupabase.from("profiles").upsert({
    id: data.user.id,
    name,
    username
  });
  if (profileError) {
    if (profileError.code === "42501" || /permission denied/i.test(profileError.message)) {
      localStorage.setItem("sks_printe_pending_profile", JSON.stringify({ id: data.user.id, name, username }));
      errorBox.textContent = "Account created. Profile permissions are syncing; please login now.";
      errorBox.hidden = false;
    } else {
      errorBox.textContent = profileError.message;
      errorBox.hidden = false;
      return;
    }
  } else {
    localStorage.removeItem("sks_printe_pending_profile");
  }
  await sksSupabase.auth.signOut({ scope: "local" });
  loginScreen.classList.add("show-login");
  document.querySelector("#loginUser").value = email;
  document.querySelector("#loginPassword").value = "";
  document.querySelector("#loginPassword").focus();
}

document.querySelector("#showLoginButton").addEventListener("click", () => loginScreen.classList.add("show-login"));
document.querySelector("#showRegisterButton").addEventListener("click", () => loginScreen.classList.remove("show-login"));
document.querySelector("#forgotPasswordButton").addEventListener("click", async () => {
  const email = document.querySelector("#loginUser").value.trim().toLowerCase();
  if (!email) return alert("Enter your registered email first.");
  const { error } = await sksSupabase.auth.resetPasswordForEmail(email, {
    redirectTo: location.href.split("?")[0]
  });
  alert(error ? error.message : "Password reset email sent. Check your inbox/spam folder.");
});

document.querySelector("#loginForm").addEventListener("submit", event => {
  event.preventDefault();
  const email = document.querySelector("#loginUser").value.trim().toLowerCase();
  const password = document.querySelector("#loginPassword").value;
  loginLive(email, password);
});

async function loginLive(email, password) {
  if (!sksSupabase) return alert("Live service unavailable.");
  const { data, error } = await sksSupabase.auth.signInWithPassword({
    email,
    password
  });
  if (error) {
    if (error.code === "invalid_credentials") {
      alert("Invalid login credentials. Check the email/password or use “Forgot password?” to reset.");
    } else {
      alert(error.message);
    }
    return;
  }
  sessionStorage.setItem("sks_printe_current_user", JSON.stringify(data.user));
  const pendingProfile = JSON.parse(localStorage.getItem("sks_printe_pending_profile") || "null");
  if (pendingProfile && pendingProfile.id === data.user.id) {
    const { error: profileError } = await sksSupabase.from("profiles").upsert(pendingProfile);
    if (profileError && profileError.code !== "42501") alert(profileError.message);
    if (!profileError) localStorage.removeItem("sks_printe_pending_profile");
  }
  loginScreen.classList.add("hidden");
  app.classList.remove("hidden");
  await loadLiveJobs();
}

document.querySelector("#logoutButton").addEventListener("click", async () => {
  await sksSupabase.auth.signOut({ scope: "local" });
  app.classList.add("hidden");
  loginScreen.classList.remove("hidden");
  loginScreen.classList.add("show-login");
  document.querySelector("#loginPassword").value = "";
  sessionStorage.removeItem("sks_printe_current_user");
});

if (getUsers().length) loginScreen.classList.add("show-login");

document.querySelectorAll(".nav-button").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelector("#jobForm").addEventListener("input", calculate);

document.querySelector("#resetButton").addEventListener("click", () => {
  document.querySelector("#customerName").value = "";
  document.querySelector("#customerPhone").value = "";
  document.querySelector("#pages").value = "1";
  document.querySelector("#copies").value = "1";
  document.querySelector("#service").value = "Black & White Photocopy";
  document.querySelector('input[name="paperSize"][value="A4"]').checked = true;
  calculate();
});

function deleteJob(jobId) {
  if (!confirm(`Delete job ${jobId}?`)) return;
  saveJobs(getJobs().filter(job => job.id !== jobId));
  if (sksSupabase) sksSupabase.from("jobs").delete().eq("id", jobId).then(() => loadLiveJobs());
  renderHistory();
  renderReport();
}

document.querySelector("#jobForm").addEventListener("submit", async event => {
  event.preventDefault();
  const pages = Number(document.querySelector("#pages").value);
  const copies = Number(document.querySelector("#copies").value);
  const price = Number(document.querySelector("#pricePerPage").value);
  const total = pages * copies * price;
  if (pages < 1 || copies < 1 || price < 0 || total < 1) {
    alert("Minimum job total is Rs. 1.00.");
    return;
  }
  const now = new Date();
  const highestId = getJobs().reduce((highest, existing) => {
    const number = Number(String(existing.id || "").split("-").pop()) || 0;
    return Math.max(highest, number);
  }, 0);
  const job = {
    id: `SKS-${String(highestId + 1).padStart(5, "0")}`,
    customer: document.querySelector("#customerName").value.trim(),
    phone: document.querySelector("#customerPhone").value.trim(),
    service: document.querySelector("#service").value,
    size: document.querySelector('input[name="paperSize"]:checked').value,
    pages,
    copies,
    price,
    total,
    date: now.toLocaleDateString(),
    dateKey: localDateString(now),
    time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };
  const jobs = getJobs();
  jobs.push(job);
  saveJobs(jobs);
  if (sksSupabase) {
    const user = (await sksSupabase.auth.getUser()).data.user;
    const { error } = await sksSupabase.from("jobs").insert({
      id: job.id,
      customer: job.customer,
      phone: job.phone,
      service: job.service,
      size: job.size,
      pages: job.pages,
      copies: job.copies,
      price: job.price,
      total: job.total,
      date: job.date,
      date_key: job.dateKey,
      time: job.time,
      created_by: user?.id
    });
    if (error) alert(`Live save failed: ${error.message}`);
  }

  document.querySelector("#rJob").textContent = job.id;
  document.querySelector("#rDate").textContent = `${job.date} ${job.time}`;
  document.querySelector("#rCustomer").textContent = job.customer || "-";
  document.querySelector("#rPhone").textContent = job.phone || "-";
  document.querySelector("#rService").textContent = job.service;
  document.querySelector("#rSize").textContent = job.size;
  document.querySelector("#rPages").textContent = job.pages;
  document.querySelector("#rCopies").textContent = job.copies;
  document.querySelector("#rPrice").textContent = formatMoney(job.price);
  document.querySelector("#rTotal").textContent = formatMoney(job.total);
  document.querySelector("#receipt").classList.remove("hidden");
  window.print();
  document.querySelector("#receipt").classList.add("hidden");
  renderHistory();
});

async function loadLiveJobs() {
  if (!sksSupabase) return;
  const { data, error } = await sksSupabase.from("jobs").select("*").order("created_at", { ascending: false });
  if (error) {
    console.error(error);
    return;
  }
  const liveJobs = (data || []).map(job => ({
    id: job.id,
    customer: job.customer || "",
    phone: job.phone || "",
    service: job.service,
    size: job.size,
    pages: job.pages,
    copies: job.copies,
    price: job.price,
    total: job.total,
    date: job.date,
    dateKey: job.date_key,
    time: job.time
  }));
  saveJobs(liveJobs);
  renderHistory();
  renderReport();
}

if (sksSupabase) {
  sksSupabase.channel("sks-printe-live").on(
    "postgres_changes",
    { event: "*", schema: "public", table: "jobs" },
    () => loadLiveJobs()
  ).subscribe();
  sksSupabase.auth.getSession().then(({ data }) => {
    if (data.session) {
      loginScreen.classList.add("hidden");
      app.classList.remove("hidden");
      loadLiveJobs();
    }
  });
}

document.querySelector("#whatsappButton").addEventListener("click", () => {
  const phone = normalizedPhone();
  if (!phone) return alert("Enter customer phone number.");
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(customerMessage())}`, "_blank");
});

document.querySelector("#smsButton").addEventListener("click", () => {
  const phone = document.querySelector("#customerPhone").value.replace(/\D/g, "");
  if (!phone) return alert("Enter customer phone number.");
  window.location.href = `sms:${phone}?body=${encodeURIComponent(customerMessage())}`;
});

document.querySelector("#historySearch").addEventListener("input", renderHistory);
document.querySelector("#reportDate").addEventListener("change", renderReport);

document.querySelector("#copyWebsiteButton").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(WEBSITE_URL);
    document.querySelector("#copyWebsiteButton").textContent = "Copied";
  } catch {
    window.prompt("Copy website link:", WEBSITE_URL);
  }
});

window.addEventListener("storage", event => {
  if (event.key === STORAGE_KEY) {
    renderHistory();
    renderReport();
  }
});

function saveDailyPdf() {
  const date = document.querySelector("#reportDate").value;
  const jobs = getJobs().filter(job => job.dateKey === date);
  if (!jobs.length) return alert("No jobs for selected date.");
  if (!window.jspdf) {
    alert("PDF library unavailable. The print dialog can be used to save as PDF.");
    window.print();
    return;
  }
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF();
  pdf.setFontSize(16);
  pdf.text("SKS PRINTE - Daily Report", 14, 18);
  pdf.setFontSize(11);
  pdf.text(`Date: ${date}`, 14, 28);
  let y = 38;
  jobs.forEach((job, index) => {
    if (y > 270) { pdf.addPage(); y = 18; }
    pdf.text(`${index + 1}. ${job.time} | ${job.id} | ${job.service} | ${job.size} | ${job.pages}p x ${job.copies} | Rs.${formatMoney(job.total)}`, 14, y);
    y += 8;
  });
  const total = jobs.reduce((sum, job) => sum + Number(job.total), 0);
  pdf.text(`Jobs: ${jobs.length} | Sales: Rs.${formatMoney(total)}`, 14, y + 8);
  pdf.save(`SKS-PRINTE-${date}.pdf`);
}

document.querySelector("#savePdfButton").addEventListener("click", saveDailyPdf);

function checkNewDay() {
  const today = localDateString();
  if (document.querySelector("#todayLabel").textContent !== today) {
    document.querySelector("#todayLabel").textContent = today;
    document.querySelector("#reportDate").value = today;
    renderReport();
  }
  setTimeout(checkNewDay, 30000);
}

const today = new Date();
document.querySelector("#todayLabel").textContent = localDateString(today);
document.querySelector("#reportDate").value = localDateString(today);
calculate();
checkNewDay();
