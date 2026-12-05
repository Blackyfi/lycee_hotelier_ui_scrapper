const TOKEN_KEY = 'admin-token';

function getToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
function saveToken() {
  const v = document.getElementById('admin-token').value.trim();
  if (v) {
    localStorage.setItem(TOKEN_KEY, v);
    document.getElementById('admin-token').value = '';
    alert('Token sauvegardé.');
    loadAdminSettings().then(refresh).catch((e) => {
      const fb = document.getElementById('polling-feedback');
      fb.textContent = 'Erreur: ' + e.message;
      fb.className = 'text-xs mt-2 text-red-600';
      refresh();
    });
  }
}

async function api(path, opts={}) {
  opts.headers = Object.assign({ 'X-Admin-Token': getToken(), 'Content-Type': 'application/json' }, opts.headers || {});
  const r = await fetch(path, opts);
  if (!r.ok) throw new Error(`${r.status}: ${await r.text()}`);
  if (r.status === 204) return null;
  return r.json();
}

function escape(s) { return (s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function setPollingSummary(minutes) {
  const el = document.getElementById('polling-summary');
  if (!el || !minutes) return;
  const lookahead = Number(document.body.dataset.lookaheadMonths);
  el.textContent = `Polling toutes les ${minutes} min · ${lookahead} mois en avant`;
}

async function loadAdminSettings() {
  const settings = await api('/api/admin/settings');
  document.getElementById('scrape-interval-minutes').value = settings.scrape_interval_minutes;
  setPollingSummary(settings.scrape_interval_minutes);
  return settings;
}

const PREF_LABELS = { lunch: 'Déjeuner', dinner: 'Dîner', both: 'Déjeuner + Dîner', any: 'Tous' };
const expandedUsers = new Set();
let cachedUsers = [];

function userSummary(u) {
  const flags = [
    u.notify_email ? 'Email' : null,
    u.notify_gchat ? 'GChat' : null,
  ].filter(Boolean).join(' · ') || 'Aucun canal';
  const status = u.enabled
    ? '<span class="text-green-700">● Actif</span>'
    : '<span class="text-stone-400">○ Inactif</span>';
  return `
    <div class="flex flex-wrap items-center gap-3 cursor-pointer" data-action="toggle" data-id="${u.id}">
      <div class="flex-1 min-w-[200px]">
        <div class="font-medium">${escape(u.name)} <span class="text-stone-400 text-xs">#${u.id}</span></div>
        <div class="font-mono text-xs text-stone-500">${escape(u.email)}</div>
      </div>
      <div class="text-xs text-stone-600">${escape(PREF_LABELS[u.preference] || u.preference)}</div>
      <div class="text-xs text-stone-600">${flags}</div>
      <div class="text-xs">${status}</div>
      <button class="text-xs text-amber-600 hover:underline" data-action="toggle" data-id="${u.id}">
        ${expandedUsers.has(u.id) ? 'Fermer' : 'Modifier'}
      </button>
    </div>
  `;
}

function userEditor(u) {
  const sel = (v) => v === u.preference ? 'selected' : '';
  const chk = (v) => v ? 'checked' : '';
  return `
    <form class="mt-3 pt-3 border-t border-stone-200 grid sm:grid-cols-2 gap-3" data-user-form="${u.id}">
      <label class="text-xs">
        <span class="block text-stone-500 mb-1">Nom</span>
        <input name="name" value="${escape(u.name)}" required class="w-full border border-stone-300 rounded px-2 py-1.5">
      </label>
      <label class="text-xs">
        <span class="block text-stone-500 mb-1">Email</span>
        <input name="email" type="email" value="${escape(u.email)}" required class="w-full border border-stone-300 rounded px-2 py-1.5 font-mono">
      </label>
      <label class="text-xs sm:col-span-2">
        <span class="block text-stone-500 mb-1">Webhook Google Chat</span>
        <input name="gchat_webhook" value="${escape(u.gchat_webhook || '')}" placeholder="https://chat.googleapis.com/..." class="w-full border border-stone-300 rounded px-2 py-1.5 font-mono">
      </label>
      <label class="text-xs">
        <span class="block text-stone-500 mb-1">Préférence service</span>
        <select name="preference" class="w-full border border-stone-300 rounded px-2 py-1.5">
          <option value="both" ${sel('both')}>Déjeuner + Dîner</option>
          <option value="lunch" ${sel('lunch')}>Déjeuner uniquement</option>
          <option value="dinner" ${sel('dinner')}>Dîner uniquement</option>
          <option value="any" ${sel('any')}>Tous (alias)</option>
        </select>
      </label>
      <div class="text-xs flex flex-wrap items-center gap-4 sm:pt-5">
        <label class="flex items-center gap-1"><input type="checkbox" name="notify_email" ${chk(u.notify_email)}> Email</label>
        <label class="flex items-center gap-1"><input type="checkbox" name="notify_gchat" ${chk(u.notify_gchat)}> GChat</label>
        <label class="flex items-center gap-1"><input type="checkbox" name="enabled" ${chk(u.enabled)}> Actif</label>
      </div>
      <div class="text-xs sm:col-span-2">
        <div class="block text-stone-500 mb-1">Token STOP/START</div>
        <div class="flex items-center gap-2">
          <code class="bg-stone-100 px-2 py-1 rounded">${escape(u.command_token)}</code>
          <button type="button" data-action="regen" data-id="${u.id}" class="text-stone-600 hover:underline">Régénérer</button>
          <span class="text-stone-400">Envoyer « STOP ${escape(u.command_token)} » par email pour se désabonner.</span>
        </div>
      </div>
      <div class="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
        <div class="flex gap-2">
          <button type="submit" class="bg-amber-500 text-white px-3 py-1.5 rounded hover:bg-amber-600 text-xs">Enregistrer</button>
          <button type="button" data-action="toggle" data-id="${u.id}" class="text-xs text-stone-600 hover:underline">Annuler</button>
        </div>
        <div class="flex gap-3">
          <button type="button" data-action="test" data-id="${u.id}" class="text-xs text-amber-600 hover:underline">Tester notification</button>
          <button type="button" data-action="del" data-id="${u.id}" class="text-xs text-red-600 hover:underline">Supprimer</button>
        </div>
      </div>
      <div class="sm:col-span-2 text-xs feedback"></div>
    </form>
  `;
}

function renderUsers() {
  const list = document.getElementById('users-list');
  if (!cachedUsers.length) {
    list.innerHTML = '<p class="text-stone-500">Aucun utilisateur.</p>';
    return;
  }
  list.innerHTML = cachedUsers.map((u) => `
    <div class="border border-stone-200 rounded-lg p-3 ${u.enabled ? '' : 'bg-stone-50'}" data-user-id="${u.id}">
      ${userSummary(u)}
      ${expandedUsers.has(u.id) ? userEditor(u) : ''}
    </div>
  `).join('');
}

function toggleExpand(id) {
  if (expandedUsers.has(id)) expandedUsers.delete(id);
  else expandedUsers.add(id);
  renderUsers();
}

async function refresh() {
  const list = document.getElementById('users-list');
  try {
    cachedUsers = await api('/api/users');
    renderUsers();
  } catch (e) {
    list.innerHTML = `<p class="text-red-600 text-sm">Erreur: ${escape(e.message)}</p>`;
  }
}

async function saveUser(ev, id) {
  ev.preventDefault();
  const form = ev.target;
  const fb = form.querySelector('.feedback');
  const fd = new FormData(form);
  const body = {
    name: fd.get('name'),
    email: fd.get('email'),
    gchat_webhook: (fd.get('gchat_webhook') || '').trim() || null,
    preference: fd.get('preference'),
    notify_email: fd.get('notify_email') === 'on',
    notify_gchat: fd.get('notify_gchat') === 'on',
    enabled: fd.get('enabled') === 'on',
  };
  try {
    await api(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    fb.textContent = 'Enregistré.';
    fb.className = 'sm:col-span-2 text-xs feedback text-green-600';
    await refresh();
  } catch (e) {
    fb.textContent = 'Erreur: ' + e.message;
    fb.className = 'sm:col-span-2 text-xs feedback text-red-600';
  }
}

document.getElementById('polling-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fb = document.getElementById('polling-feedback');
  const minutes = Number(document.getElementById('scrape-interval-minutes').value);
  try {
    const res = await api('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ scrape_interval_minutes: minutes }),
    });
    setPollingSummary(res.scrape_interval_minutes);
    fb.textContent = `Polling mis à jour: toutes les ${res.scrape_interval_minutes} min.`;
    fb.className = 'text-xs mt-2 text-green-600';
  } catch (err) {
    fb.textContent = 'Erreur: ' + err.message;
    fb.className = 'text-xs mt-2 text-red-600';
  }
});

async function testNotif(id) {
  try {
    const res = await api(`/api/users/${id}/test-notification`, { method: 'POST', body: '{}' });
    alert("Test envoyé.\n" + JSON.stringify(res, null, 2));
  } catch (e) { alert("Erreur: " + e.message); }
}

async function del(id) {
  if (!confirm("Supprimer cet utilisateur ?")) return;
  try { await api(`/api/users/${id}`, { method: 'DELETE' }); refresh(); }
  catch (e) { alert("Erreur: " + e.message); }
}

async function regen(id) {
  if (!confirm("Régénérer le token ? Les anciens mails STOP/START cesseront de fonctionner.")) return;
  try { await api(`/api/users/${id}/regenerate-token`, { method: 'POST', body: '{}' }); refresh(); }
  catch (e) { alert("Erreur: " + e.message); }
}

document.getElementById('create-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fb = document.getElementById('create-feedback');
  const fd = new FormData(e.target);
  const body = {
    name: fd.get('name'),
    email: fd.get('email'),
    gchat_webhook: fd.get('gchat_webhook') || null,
    preference: fd.get('preference'),
    notify_email: fd.get('notify_email') === 'on',
    notify_gchat: fd.get('notify_gchat') === 'on',
  };
  try {
    await api('/api/users', { method: 'POST', body: JSON.stringify(body) });
    fb.textContent = 'Utilisateur ajouté.';
    fb.className = 'text-xs mt-2 text-green-600';
    e.target.reset();
    refresh();
  } catch (err) {
    fb.textContent = 'Erreur: ' + err.message;
    fb.className = 'text-xs mt-2 text-red-600';
  }
});

loadAdminSettings().then(refresh).catch((e) => {
  const fb = document.getElementById('polling-feedback');
  fb.textContent = 'Erreur: ' + e.message;
  fb.className = 'text-xs mt-2 text-red-600';
  refresh();
});

// No inline handlers (the CSP forbids them): one delegated listener per event type.
document.getElementById('save-token').addEventListener('click', saveToken);
const usersList = document.getElementById('users-list');
const USER_ACTIONS = { toggle: toggleExpand, regen, test: testNotif, del };
usersList.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || !usersList.contains(el)) return;
  USER_ACTIONS[el.dataset.action](Number(el.dataset.id));
});
usersList.addEventListener('submit', (e) => {
  if (e.target.matches('form[data-user-form]')) saveUser(e, Number(e.target.dataset.userForm));
});
