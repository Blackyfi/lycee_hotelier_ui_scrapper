  const parisDateTime = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  function hydrateParisTimes() {
    document.querySelectorAll('.js-paris-datetime').forEach((el) => {
      const iso = el.dataset.iso;
      if (!iso) return;
      el.textContent = parisDateTime.format(new Date(iso));
    });
  }

  async function triggerScrape(kind) {
    const fb = document.getElementById('scrape-feedback');
    const url = kind === 'menus' ? '/api/scrape/menus' : '/api/scrape/reservations';
    const token = prompt("Admin token (X-Admin-Token):");
    if (!token) return;
    fb.textContent = "Lancement…";
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'X-Admin-Token': token } });
      if (r.status === 202) {
        fb.textContent = "Scan lancé. Rechargez la page dans une minute.";
      } else {
        fb.textContent = "Erreur: " + r.status + " " + (await r.text());
      }
    } catch (e) {
      fb.textContent = "Erreur: " + e;
    }
  }

  hydrateParisTimes();

  document.querySelectorAll('[data-scrape]').forEach((btn) => {
    btn.addEventListener('click', () => triggerScrape(btn.dataset.scrape));
  });
