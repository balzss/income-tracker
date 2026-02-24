export const INCOME_SHEET = 'Bevétel';
export const EXPENSES_SHEET = 'Kiadások';

const INCOME_HEADERS = ['Dátum', 'Időpont', 'Megnevezés', 'Időtartam (perc)', 'Ár', 'Kutyák'];
const EXPENSES_HEADERS = ['Dátum', 'Megjegyzés', 'Összeg'];

export async function ensureSpreadsheetSetup(spreadsheetId, token) {
  const api = (path, opts) => fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}${path}`,
    { ...opts, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
  );

  // Fetch spreadsheet metadata
  const metaRes = await api('?fields=sheets.properties');
  if (!metaRes.ok) throw new Error('Nem sikerült elérni a táblázatot.');
  const { sheets } = await metaRes.json();

  const batchRequests = [];

  // Ensure "Bevétel" sheet exists (rename first sheet if needed)
  if (!sheets.find(s => s.properties.title === INCOME_SHEET)) {
    batchRequests.push({
      updateSheetProperties: {
        properties: { sheetId: sheets[0].properties.sheetId, title: INCOME_SHEET },
        fields: 'title',
      },
    });
  }

  // Ensure "Kiadások" sheet exists
  if (!sheets.find(s => s.properties.title === EXPENSES_SHEET)) {
    batchRequests.push({
      addSheet: { properties: { title: EXPENSES_SHEET } },
    });
  }

  if (batchRequests.length > 0) {
    const res = await api(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: batchRequests }) });
    if (!res.ok) throw new Error('Táblázat beállítási hiba.');
  }

  await ensureIncomeHeaders(api);
  await ensureExpensesHeaders(api);
}

async function ensureIncomeHeaders(api) {
  const enc = encodeURIComponent(INCOME_SHEET);
  const res = await api(`/values/${enc}!A:F`);
  if (!res.ok) return;
  const { values: rows = [] } = await res.json();

  if (rows.length === 0) {
    await api(`/values/${enc}!A1:F1?valueInputOption=RAW`, {
      method: 'PUT', body: JSON.stringify({ values: [INCOME_HEADERS] }),
    });
    return;
  }

  // Already has correct headers
  if (rows[0][0] === 'Dátum' && rows[0][4] === 'Ár') return;

  // Migrate: old [Date, Time, Title, Price, Dogs, Duration] → new [Date, Time, Title, Duration, Price, Dogs]
  const migrated = rows.map(r => [r[0] || '', r[1] || '', r[2] || '', r[5] || '', r[3] || '', r[4] || '']);
  const all = [INCOME_HEADERS, ...migrated];
  await api(`/values/${enc}!A1:F${all.length}?valueInputOption=RAW`, {
    method: 'PUT', body: JSON.stringify({ values: all }),
  });
}

async function ensureExpensesHeaders(api) {
  const enc = encodeURIComponent(EXPENSES_SHEET);
  const res = await api(`/values/${enc}!A:C`);
  if (!res.ok) return;
  const { values: rows = [] } = await res.json();

  if (rows.length === 0) {
    await api(`/values/${enc}!A1:C1?valueInputOption=RAW`, {
      method: 'PUT', body: JSON.stringify({ values: [EXPENSES_HEADERS] }),
    });
    return;
  }

  // Already has headers
  if (rows[0][0] === 'Dátum') return;

  // Prepend headers to existing data
  const all = [EXPENSES_HEADERS, ...rows];
  await api(`/values/${enc}!A1:C${all.length}?valueInputOption=RAW`, {
    method: 'PUT', body: JSON.stringify({ values: all }),
  });
}
