import { useState, useEffect, useCallback, useRef } from 'react';
import { Calendar as CalendarIcon, Settings, Scissors, Loader2 } from 'lucide-react';
import { DOG_BREEDS, extractSpreadsheetId } from './constants';
import { ensureSpreadsheetSetup, INCOME_SHEET, EXPENSES_SHEET } from './utils/spreadsheetSetup';
import { useGoogleAuth } from './hooks/useGoogleAuth';
import LoginScreen from './components/LoginScreen';
import Toast from './components/Toast';
import SettingsPanel from './components/SettingsPanel';
import DateNavigator from './components/DateNavigator';
import EventCard from './components/EventCard';
import ExpensesTab from './components/ExpensesTab';
import StatsTab from './components/StatsTab';
import BottomNav from './components/BottomNav';

// Pure utility: compute missing (incomplete) days for a given month's data
function computeMissingDaysForMonth(calendarEvents, sheetRows, skippedEventsSet) {
  const today = new Date().toISOString().split('T')[0];

  const calendarByDate = {};
  calendarEvents.forEach(event => {
    if (skippedEventsSet.has(event.id)) return;
    if (!event.start.dateTime) return; // skip all-day events
    const dateStr = event.start.dateTime.substring(0, 10);
    if (dateStr > today) return; // skip future dates
    calendarByDate[dateStr] = (calendarByDate[dateStr] || 0) + 1;
  });

  const sheetByDate = {};
  sheetRows.forEach(row => {
    const [rowDate, , , , rowPrice] = row;
    if (!rowDate) return;
    if (!sheetByDate[rowDate]) sheetByDate[rowDate] = { withPrice: 0 };
    if (rowPrice && rowPrice !== '' && rowPrice !== '0') sheetByDate[rowDate].withPrice += 1;
  });

  const missing = [];
  for (const dateStr of Object.keys(calendarByDate)) {
    const calCount = calendarByDate[dateStr];
    const sheetInfo = sheetByDate[dateStr];
    if (calCount > 0 && (!sheetInfo || sheetInfo.withPrice < calCount)) {
      missing.push(dateStr);
    }
  }
  return missing.sort();
}

export default function App() {
  // --- TOAST ---
  const [toast, setToast] = useState(null);
  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }, []);

  // --- AUTH ---
  const { token, isGoogleLoaded, login, clearAuth, refreshToken } = useGoogleAuth({ onToast: showToast });

  // --- APP STATE ---
  const [spreadsheetId, setSpreadsheetId] = useState(localStorage.getItem('income_spreadsheet_id') || '');
  const [spreadsheetName, setSpreadsheetName] = useState(localStorage.getItem('income_spreadsheet_name') || '');
  const [showSettings, setShowSettings] = useState(!localStorage.getItem('income_spreadsheet_id'));
  const [activeTab, setActiveTab] = useState('logging');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [monthlyFixExpense, setMonthlyFixExpense] = useState(localStorage.getItem('income_monthly_cost') || '0');

  // --- EVENTS STATE ---
  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [savingId, setSavingId] = useState(null);

  // --- STATS STATE ---
  const [statsData, setStatsData] = useState([]);
  const [loadingStats, setLoadingStats] = useState(false);
  const statsCacheRef = useRef({}); // { [monthKey]: { calendarEvents, sheetRows } }
  const [statsMissingDays, setStatsMissingDays] = useState({}); // { [monthKey]: string[] }
  const [statsEvents, setStatsEvents] = useState({}); // { [dateStr]: mappedEvent[] }
  const [statsSavingId, setStatsSavingId] = useState(null);
  const [loadingStatsCalendar, setLoadingStatsCalendar] = useState(false);

  // --- EXPENSES STATE ---
  const [expenses, setExpenses] = useState([]);
  const [loadingExpenses, setLoadingExpenses] = useState(false);
  const [savingExpense, setSavingExpense] = useState(false);
  const [deletingExpenseId, setDeletingExpenseId] = useState(null);

  // --- SKIPPED EVENTS ---
  const [skippedEvents, setSkippedEvents] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('income_skipped_events') || '[]')); }
    catch { return new Set(); }
  });

  const toggleSkipped = (eventId) => {
    setSkippedEvents(prev => {
      const next = new Set(prev);
      if (next.has(eventId)) next.delete(eventId); else next.add(eventId);
      localStorage.setItem('income_skipped_events', JSON.stringify([...next]));
      return next;
    });
  };

  // --- REFS ---
  const cacheRef = useRef({ month: null, calendarEvents: null, sheetData: null });
  const expensesSheetIdRef = useRef(null);

  // --- SPREADSHEET SETUP ---
  const [spreadsheetReady, setSpreadsheetReady] = useState(() => {
    const id = localStorage.getItem('income_spreadsheet_id');
    if (!id) return true;
    return localStorage.getItem(`income_setup_${id}`) === 'v1';
  });

  useEffect(() => {
    if (!token || !spreadsheetId) return;
    const setupKey = `income_setup_${spreadsheetId}`;
    if (localStorage.getItem(setupKey) === 'v1') return;

    setSpreadsheetReady(false);
    let cancelled = false;
    (async () => {
      try {
        await ensureSpreadsheetSetup(spreadsheetId, token);
        if (!cancelled) {
          localStorage.setItem(setupKey, 'v1');
          setSpreadsheetReady(true);
        }
      } catch (err) {
        if (!cancelled) showToast('error', `Táblázat beállítási hiba: ${err.message}`);
      }
    })();
    return () => { cancelled = true; };
  }, [token, spreadsheetId, showToast]);

  // --- LOGOUT ---
  const logout = useCallback(() => {
    clearAuth();
    setEvents([]);
    setShowSettings(false);
  }, [clearAuth]);

  // --- SHEET HELPERS ---
  const getExpensesSheetId = useCallback(async () => {
    if (expensesSheetIdRef.current) return expensesSheetIdRef.current;
    if (!spreadsheetId || !token) return null;
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const sheet = data.sheets?.find(s => s.properties?.title === EXPENSES_SHEET);
    if (sheet) expensesSheetIdRef.current = sheet.properties.sheetId;
    return expensesSheetIdRef.current;
  }, [spreadsheetId, token]);

  // --- BUILD MAPPED EVENTS ---
  const buildMappedEvents = useCallback((calendarItems, sheetRows, dateStr) => {
    const sheetDataMap = {};
    sheetRows.forEach((row, idx) => {
      const [rowDate, rowTime, rowTitle, , rowPrice, rowDogsStr] = row;
      if (rowDate === dateStr) {
        sheetDataMap[`${rowTime}-${rowTitle}`] = {
          price: rowPrice || '',
          dogs: rowDogsStr ? rowDogsStr.split(',').map(d => d.trim()).filter(Boolean) : [],
          sheetRowNumber: idx + 2,
        };
      }
    });

    const dayItems = calendarItems.filter(event => {
      const startStr = event.start.dateTime || event.start.date;
      return startStr.substring(0, 10) === dateStr;
    });

    return dayItems.map(event => {
      const startTimeStr = event.start.dateTime || event.start.date;
      const endTimeStr = event.end.dateTime || event.end.date;
      const startObj = new Date(startTimeStr);
      const endObj = new Date(endTimeStr);
      const isAllDay = !event.start.dateTime;

      const syncTime = isAllDay ? 'Egész napos' : startObj.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });
      const eventTitle = event.summary || 'Névtelen esemény';

      let displayTime = 'Egész napos';
      let durationDisplay = '';

      if (!isAllDay) {
        const startFormat = startObj.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });
        const endFormat = endObj.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });
        const diffMs = endObj - startObj;
        const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
        const diffMins = Math.round((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        let durationParts = [];
        if (diffHrs > 0) durationParts.push(`${diffHrs}ó`);
        if (diffMins > 0) durationParts.push(`${diffMins}p`);
        durationDisplay = durationParts.join(' ');
        displayTime = `${startFormat} - ${endFormat}`;
      }

      const totalMinutes = isAllDay ? 0 : Math.round((endObj - startObj) / (1000 * 60));
      const savedInfo = sheetDataMap[`${syncTime}-${eventTitle}`];
      let eventDogs = [];

      if (savedInfo && savedInfo.dogs.length > 0) {
        eventDogs = savedInfo.dogs;
      } else {
        const titleLower = eventTitle.toLowerCase();
        eventDogs = DOG_BREEDS.filter(breed => titleLower.includes(breed.toLowerCase()));
      }

      const savedPrice = savedInfo ? savedInfo.price : '';

      return {
        id: event.id, title: eventTitle, syncTime, displayTime, duration: durationDisplay,
        totalMinutes, rawDate: dateStr, price: savedPrice, originalPrice: savedPrice,
        dogs: eventDogs, originalDogs: [...eventDogs],
        sheetRowNumber: savedInfo ? savedInfo.sheetRowNumber : null,
      };
    });
  }, []);

  // --- FETCH CALENDAR EVENTS ---
  const fetchCalendarEvents = useCallback(async () => {
    if (!token) return;
    setLoadingEvents(true);

    try {
      const currentMonth = selectedDate.substring(0, 7);
      const cache = cacheRef.current;
      const isMonthCached = cache.month === currentMonth && cache.calendarEvents !== null;

      let calendarItems;
      if (isMonthCached) {
        calendarItems = cache.calendarEvents;
      } else {
        const [year, month] = currentMonth.split('-').map(Number);
        const startOfMonth = new Date(year, month - 1, 1);
        const endOfMonth = new Date(year, month, 0, 23, 59, 59, 999);

        const calendarRes = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${startOfMonth.toISOString()}&timeMax=${endOfMonth.toISOString()}&singleEvents=true&orderBy=startTime`,
          { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
        );

        if (!calendarRes.ok) {
          if (calendarRes.status === 401) {
            const refreshed = await refreshToken();
            if (!refreshed) { logout(); throw new Error('A munkamenet lejárt. Kérlek jelentkezz be újra.'); }
            return fetchCalendarEvents();
          }
          throw new Error(`Naptár API Hiba: ${calendarRes.statusText}`);
        }

        const calendarData = await calendarRes.json();
        calendarItems = calendarData.items || [];
        cache.month = currentMonth;
        cache.calendarEvents = calendarItems;
      }

      let sheetRows = [];
      if (spreadsheetId && spreadsheetReady) {
        if (cache.sheetData !== null) {
          sheetRows = cache.sheetData;
        } else {
          try {
            const sheetRes = await fetch(
              `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(INCOME_SHEET)}!A2:F`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            if (sheetRes.ok) {
              const sheetData = await sheetRes.json();
              sheetRows = sheetData.values || [];
              cache.sheetData = sheetRows;
            }
          } catch (sheetError) {
            console.warn("Nem sikerült lekérni a meglévő adatokat a táblázatból:", sheetError);
          }
        }
      }

      const mappedEvents = buildMappedEvents(calendarItems, sheetRows, selectedDate);
      setEvents(mappedEvents);
    } catch (error) {
      console.error(error);
      showToast('error', error.message || 'Nem sikerült betölteni az adatokat.');
    } finally {
      setLoadingEvents(false);
    }
  }, [token, selectedDate, spreadsheetId, spreadsheetReady, buildMappedEvents, refreshToken, logout, showToast]);

  useEffect(() => { fetchCalendarEvents(); }, [fetchCalendarEvents]);

  // --- SAVE EVENT TO SHEET (core helper, returns new row number) ---
  const saveEventToSheet = async (event) => {
    const encodedName = encodeURIComponent(INCOME_SHEET);

    const values = [[
      event.rawDate, event.syncTime, event.title,
      event.totalMinutes || 0,
      event.price ? parseFloat(event.price) : '',
      event.dogs.join(', '),
    ]];

    let response;
    let newRowNumber = event.sheetRowNumber;

    if (event.sheetRowNumber) {
      const updateRange = `${encodedName}!A${event.sheetRowNumber}:F${event.sheetRowNumber}`;
      response = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${updateRange}?valueInputOption=USER_ENTERED`,
        { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ values }) }
      );
    } else {
      response = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedName}!A:F:append?valueInputOption=USER_ENTERED`,
        { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ values }) }
      );
    }

    if (!response.ok) {
      if (response.status === 401) {
        const refreshed = await refreshToken();
        if (!refreshed) { logout(); throw new Error('A munkamenet lejárt.'); }
        return saveEventToSheet(event);
      }
      const errData = await response.json();
      throw new Error(errData.error?.message || 'Szinkronizálási hiba');
    }

    if (!event.sheetRowNumber) {
      const resData = await response.json();
      const updatedRange = resData.updates?.updatedRange || '';
      const match = updatedRange.match(/!A(\d+):/);
      if (match) newRowNumber = parseInt(match[1], 10);
    }

    return newRowNumber;
  };

  // --- SAVE SINGLE EVENT TO SHEETS (logging tab wrapper) ---
  const saveSingleEventToSheets = async (event) => {
    if (!spreadsheetId) {
      showToast('error', 'Kérlek előbb állítsd be a Táblázat ID-t a beállításokban.');
      setShowSettings(true);
      return;
    }

    setSavingId(event.id);
    try {
      const newRowNumber = await saveEventToSheet(event);

      showToast('success', `${event.title} mentve a táblázatba!`);
      cacheRef.current.sheetData = null;

      setEvents(prevEvents =>
        prevEvents.map(ev => ev.id === event.id ? {
          ...ev, originalPrice: ev.price, originalDogs: [...ev.dogs], sheetRowNumber: newRowNumber,
        } : ev)
      );
    } catch (error) {
      console.error(error);
      showToast('error', `Mentési hiba: ${error.message}`);
    } finally {
      setSavingId(null);
    }
  };

  // --- EXPENSES ---
  const fetchExpenses = useCallback(async () => {
    if (!spreadsheetId || !token || !spreadsheetReady) return;
    setLoadingExpenses(true);
    try {
      const res = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(EXPENSES_SHEET)}!A2:C`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) {
        if (res.status === 401) {
          const refreshed = await refreshToken();
          if (!refreshed) { logout(); throw new Error('A munkamenet lejárt.'); }
          return fetchExpenses();
        }
        throw new Error('Nem sikerült betölteni a kiadásokat.');
      }
      const data = await res.json();
      const rows = data.values || [];
      const mapped = rows.map((row, idx) => ({
        id: idx + 1, date: row[0] || '', note: row[1] || '', value: row[2] || '', sheetRow: idx + 2,
      })).filter(r => r.date && r.date.includes('-'));
      setExpenses(mapped);
    } catch (err) {
      console.error(err);
      showToast('error', err.message || 'Hiba a kiadások betöltésekor.');
    } finally {
      setLoadingExpenses(false);
    }
  }, [spreadsheetId, token, spreadsheetReady, refreshToken, logout, showToast]);

  const saveExpense = async (date, note, value) => {
    if (!spreadsheetId) {
      showToast('error', 'Kérlek előbb állítsd be a Táblázat ID-t a beállításokban.');
      return false;
    }
    setSavingExpense(true);
    try {
      const res = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(EXPENSES_SHEET)}!A:C:append?valueInputOption=USER_ENTERED`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ values: [[date, note, parseFloat(value) || 0]] }),
        }
      );
      if (!res.ok) {
        if (res.status === 401) {
          const refreshed = await refreshToken();
          if (!refreshed) { logout(); throw new Error('A munkamenet lejárt.'); }
          return saveExpense(date, note, value);
        }
        throw new Error('Nem sikerült menteni a kiadást.');
      }
      showToast('success', 'Kiadás mentve!');
      await fetchExpenses();
      return true;
    } catch (err) {
      console.error(err);
      showToast('error', err.message || 'Hiba a kiadás mentésekor.');
      return false;
    } finally {
      setSavingExpense(false);
    }
  };

  const deleteExpense = async (expense) => {
    if (!spreadsheetId) return;
    const sheetId = await getExpensesSheetId();
    if (sheetId == null) return;
    setDeletingExpenseId(expense.id);
    try {
      const res = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requests: [{
              deleteDimension: {
                range: { sheetId, dimension: 'ROWS', startIndex: expense.sheetRow - 1, endIndex: expense.sheetRow },
              },
            }],
          }),
        }
      );
      if (!res.ok) {
        if (res.status === 401) {
          const refreshed = await refreshToken();
          if (!refreshed) { logout(); throw new Error('A munkamenet lejárt.'); }
          return deleteExpense(expense);
        }
        throw new Error('Nem sikerült törölni a kiadást.');
      }
      showToast('success', 'Kiadás törölve!');
      await fetchExpenses();
    } catch (err) {
      console.error(err);
      showToast('error', err.message || 'Hiba a kiadás törlésekor.');
    } finally {
      setDeletingExpenseId(null);
    }
  };

  useEffect(() => {
    if (activeTab === 'expenses') fetchExpenses();
  }, [activeTab, fetchExpenses]);

  // --- STATS ---
  const fetchStats = useCallback(async () => {
    if (!spreadsheetId || !token || !spreadsheetReady) return;
    setLoadingStats(true);
    try {
      const response = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(INCOME_SHEET)}!A2:F`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!response.ok) {
        if (response.status === 401) {
          const refreshed = await refreshToken();
          if (!refreshed) { logout(); throw new Error('A munkamenet lejárt.'); }
          return fetchStats();
        }
        throw new Error('Nem sikerült letölteni a statisztikákat');
      }
      const data = await response.json();
      const rows = data.values || [];

      let expenseRows = [];
      try {
        {
          const expRes = await fetch(
            `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(EXPENSES_SHEET)}!A2:C`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (expRes.ok) {
            const expData = await expRes.json();
            expenseRows = expData.values || [];
          }
        }
      } catch (e) {
        console.warn('Nem sikerült lekérni a kiadásokat a statisztikákhoz:', e);
      }

      const monthlyExpenses = {};
      expenseRows.forEach(row => {
        const [dateStr, , valueStr] = row;
        if (!dateStr || !dateStr.includes('-')) return;
        const monthKey = dateStr.substring(0, 7);
        monthlyExpenses[monthKey] = (monthlyExpenses[monthKey] || 0) + (parseFloat(valueStr) || 0);
      });

      const monthly = {};
      const dayTimes = {}; // { "YYYY-MM-DD": { earliest: minutesFromMidnight, latest: minutesFromMidnight } }
      rows.forEach(row => {
        const [dateStr, syncTime, , durationStr, priceStr, dogsStr] = row;
        if (!dateStr || !dateStr.includes('-')) return;
        const monthKey = dateStr.substring(0, 7);
        if (!monthly[monthKey]) {
          monthly[monthKey] = { month: monthKey, earnings: 0, dogsCount: 0, minutes: 0, workMinutes: 0, days: new Set() };
        }
        monthly[monthKey].earnings += parseFloat(priceStr) || 0;
        if (dogsStr && dogsStr.trim().length > 0) {
          monthly[monthKey].dogsCount += dogsStr.split(',').filter(d => d.trim().length > 0).length;
        } else {
          monthly[monthKey].dogsCount += 1;
        }
        monthly[monthKey].minutes += parseInt(durationStr) || 0;
        monthly[monthKey].days.add(dateStr);

        // Track earliest start and latest end per day for work time calculation
        if (syncTime && syncTime.includes(':')) {
          const [h, m] = syncTime.split(':').map(Number);
          const startMin = h * 60 + m;
          const duration = parseInt(durationStr) || 0;
          const endMin = startMin + duration;
          if (!dayTimes[dateStr]) {
            dayTimes[dateStr] = { earliest: startMin, latest: endMin };
          } else {
            if (startMin < dayTimes[dateStr].earliest) dayTimes[dateStr].earliest = startMin;
            if (endMin > dayTimes[dateStr].latest) dayTimes[dateStr].latest = endMin;
          }
        }
      });

      // Calculate work minutes per month (span of day + 60 min for prep/cleanup)
      Object.entries(dayTimes).forEach(([dateStr, times]) => {
        const monthKey = dateStr.substring(0, 7);
        if (monthly[monthKey]) {
          monthly[monthKey].workMinutes += (times.latest - times.earliest) + 60;
        }
      });

      const fixCost = parseFloat(monthlyFixExpense) || 0;
      const formattedStats = Object.values(monthly).map(stat => {
        const expensesSum = monthlyExpenses[stat.month] || 0;
        const totalExpenses = expensesSum + fixCost;
        return { ...stat, daysCount: stat.days.size, expensesTotal: totalExpenses, profit: stat.earnings - totalExpenses };
      }).sort((a, b) => b.month.localeCompare(a.month));

      setStatsData(formattedStats);

      // Fetch calendar data for missing days computation
      fetchStatsCalendarData(formattedStats, rows);
    } catch (err) {
      console.error(err);
      showToast('error', 'Hiba a statisztikák betöltésekor.');
    } finally {
      setLoadingStats(false);
    }
  }, [token, spreadsheetId, spreadsheetReady, monthlyFixExpense, refreshToken, logout, showToast]);

  useEffect(() => {
    if (activeTab === 'stats') fetchStats();
  }, [activeTab, fetchStats]);

  // --- STATS CALENDAR DATA ---
  const fetchStatsCalendarData = async (stats, sheetRows) => {
    if (!token || stats.length === 0) return;
    setLoadingStatsCalendar(true);
    try {
      const monthKeys = stats.map(s => s.month);
      const results = await Promise.all(monthKeys.map(async (monthKey) => {
        // Use cached calendar events if available
        if (statsCacheRef.current[monthKey]?.calendarEvents) {
          return { monthKey, calendarEvents: statsCacheRef.current[monthKey].calendarEvents };
        }
        const [year, month] = monthKey.split('-').map(Number);
        const startOfMonth = new Date(year, month - 1, 1);
        const endOfMonth = new Date(year, month, 0, 23, 59, 59, 999);
        const calRes = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${startOfMonth.toISOString()}&timeMax=${endOfMonth.toISOString()}&singleEvents=true&orderBy=startTime`,
          { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
        );
        if (!calRes.ok) return { monthKey, calendarEvents: [] };
        const calData = await calRes.json();
        return { monthKey, calendarEvents: calData.items || [] };
      }));

      const newMissing = {};
      results.forEach(({ monthKey, calendarEvents }) => {
        statsCacheRef.current[monthKey] = { calendarEvents, sheetRows };
        newMissing[monthKey] = computeMissingDaysForMonth(calendarEvents, sheetRows, skippedEvents);
      });
      setStatsMissingDays(newMissing);
    } catch (err) {
      console.warn('Nem sikerült lekérni a naptáradatokat a statisztikákhoz:', err);
    } finally {
      setLoadingStatsCalendar(false);
    }
  };

  // --- LOAD STATS DAY ---
  const loadStatsDay = useCallback((dateStr) => {
    const monthKey = dateStr.substring(0, 7);
    const cached = statsCacheRef.current[monthKey];
    if (!cached) return;
    const mapped = buildMappedEvents(cached.calendarEvents, cached.sheetRows, dateStr);
    setStatsEvents(prev => ({ ...prev, [dateStr]: mapped }));
  }, [buildMappedEvents]);

  // --- STATS EVENT HANDLERS ---
  const handleStatsPriceChange = (id, newPrice) => {
    setStatsEvents(prev => {
      const next = {};
      for (const [date, evts] of Object.entries(prev)) {
        next[date] = evts.map(ev => ev.id === id ? { ...ev, price: newPrice } : ev);
      }
      return next;
    });
  };

  const handleStatsAddDog = (id, breed) => {
    setStatsEvents(prev => {
      const next = {};
      for (const [date, evts] of Object.entries(prev)) {
        next[date] = evts.map(ev => {
          if (ev.id === id && !ev.dogs.includes(breed)) return { ...ev, dogs: [...ev.dogs, breed] };
          return ev;
        });
      }
      return next;
    });
  };

  const handleStatsRemoveDog = (id, breedToRemove) => {
    setStatsEvents(prev => {
      const next = {};
      for (const [date, evts] of Object.entries(prev)) {
        next[date] = evts.map(ev => {
          if (ev.id === id) return { ...ev, dogs: ev.dogs.filter(d => d !== breedToRemove) };
          return ev;
        });
      }
      return next;
    });
  };

  // --- SAVE STATS EVENT ---
  const refreshStatsMonth = useCallback(async () => {
    if (!spreadsheetId || !token) return;
    try {
      const sheetRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(INCOME_SHEET)}!A2:F`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!sheetRes.ok) return;
      const sheetData = await sheetRes.json();
      const newSheetRows = sheetData.values || [];

      // Update all cached months with new sheet data and recompute missing days
      const newMissing = {};
      for (const [monthKey, cached] of Object.entries(statsCacheRef.current)) {
        cached.sheetRows = newSheetRows;
        newMissing[monthKey] = computeMissingDaysForMonth(cached.calendarEvents, newSheetRows, skippedEvents);
      }
      setStatsMissingDays(newMissing);

      // Rebuild statsEvents for any currently loaded days
      setStatsEvents(prev => {
        const next = {};
        for (const dateStr of Object.keys(prev)) {
          const mk = dateStr.substring(0, 7);
          const c = statsCacheRef.current[mk];
          if (c) next[dateStr] = buildMappedEvents(c.calendarEvents, newSheetRows, dateStr);
        }
        return next;
      });

      // Also invalidate the logging tab cache
      cacheRef.current.sheetData = null;
    } catch (err) {
      console.warn('Nem sikerült frissíteni a statisztikák adatait:', err);
    }
  }, [spreadsheetId, token, skippedEvents, buildMappedEvents]);

  const saveStatsEvent = async (event) => {
    if (!spreadsheetId) {
      showToast('error', 'Kérlek előbb állítsd be a Táblázat ID-t a beállításokban.');
      return;
    }
    setStatsSavingId(event.id);
    try {
      const newRowNumber = await saveEventToSheet(event);
      showToast('success', `${event.title} mentve a táblázatba!`);

      // Mark saved in statsEvents
      setStatsEvents(prev => {
        const next = {};
        for (const [date, evts] of Object.entries(prev)) {
          next[date] = evts.map(ev => ev.id === event.id ? {
            ...ev, originalPrice: ev.price, originalDogs: [...ev.dogs], sheetRowNumber: newRowNumber,
          } : ev);
        }
        return next;
      });

      await refreshStatsMonth();
    } catch (error) {
      console.error(error);
      showToast('error', `Mentési hiba: ${error.message}`);
    } finally {
      setStatsSavingId(null);
    }
  };

  // Recompute missing days when skippedEvents changes (if we have cached data)
  useEffect(() => {
    if (Object.keys(statsCacheRef.current).length === 0) return;
    const newMissing = {};
    for (const [monthKey, cached] of Object.entries(statsCacheRef.current)) {
      newMissing[monthKey] = computeMissingDaysForMonth(cached.calendarEvents, cached.sheetRows, skippedEvents);
    }
    setStatsMissingDays(newMissing);
  }, [skippedEvents]);

  // --- EVENT HANDLERS ---
  const handlePriceChange = (id, newPrice) => {
    setEvents(prev => prev.map(ev => ev.id === id ? { ...ev, price: newPrice } : ev));
  };

  const handleAddDog = (id, breed) => {
    setEvents(prev => prev.map(ev => {
      if (ev.id === id && !ev.dogs.includes(breed)) {
        return { ...ev, dogs: [...ev.dogs, breed] };
      }
      return ev;
    }));
  };

  const handleRemoveDog = (id, breedToRemove) => {
    setEvents(prev => prev.map(ev => {
      if (ev.id === id) return { ...ev, dogs: ev.dogs.filter(d => d !== breedToRemove) };
      return ev;
    }));
  };

  const saveSettings = async (inputValue, knownName) => {
    const extractedId = extractSpreadsheetId(inputValue || spreadsheetId);
    setSpreadsheetId(extractedId);
    localStorage.setItem('income_spreadsheet_id', extractedId);
    localStorage.setItem('income_monthly_cost', monthlyFixExpense);

    // Store the spreadsheet name — fetch from API if not already known
    let name = knownName || '';
    if (!name && extractedId && token) {
      try {
        const res = await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${extractedId}?fields=properties.title`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.ok) {
          const data = await res.json();
          name = data.properties?.title || '';
        }
      } catch (e) {
        console.warn('Nem sikerült lekérni a táblázat nevét:', e);
      }
    }
    setSpreadsheetName(name);
    localStorage.setItem('income_spreadsheet_name', name);

    cacheRef.current = { month: null, calendarEvents: null, sheetData: null };
    statsCacheRef.current = {};
    setStatsMissingDays({});
    setStatsEvents({});
    expensesSheetIdRef.current = null;

    // Trigger setup for new spreadsheet if needed
    if (localStorage.getItem(`income_setup_${extractedId}`) !== 'v1') {
      setSpreadsheetReady(false);
    }

    setShowSettings(false);
    showToast('success', 'Beállítások elmentve!');
  };

  const saveMonthlyFixExpense = (value) => {
    setMonthlyFixExpense(value);
    localStorage.setItem('income_monthly_cost', value);
  };

  // --- INCOMPLETE DAYS (for calendar dots) ---
  const getIncompleteDays = useCallback(() => {
    const cache = cacheRef.current;
    if (!cache.calendarEvents) return new Set();

    const calendarByDate = {};
    cache.calendarEvents.forEach(event => {
      if (skippedEvents.has(event.id)) return;
      const startStr = event.start.dateTime || event.start.date;
      const dateStr = startStr.substring(0, 10);
      calendarByDate[dateStr] = (calendarByDate[dateStr] || 0) + 1;
    });

    const eventDates = new Set(Object.keys(calendarByDate));
    const completeDates = new Set();

    if (cache.sheetData) {
      const sheetByDate = {};
      cache.sheetData.forEach(row => {
        const [rowDate, , , , rowPrice] = row;
        if (!rowDate) return;
        if (!sheetByDate[rowDate]) sheetByDate[rowDate] = { withPrice: 0 };
        if (rowPrice && rowPrice !== '' && rowPrice !== '0') sheetByDate[rowDate].withPrice += 1;
      });
      for (const dateStr of eventDates) {
        const calCount = calendarByDate[dateStr] || 0;
        const sheetInfo = sheetByDate[dateStr];
        if (calCount === 0 || (sheetInfo && sheetInfo.withPrice >= calCount)) {
          completeDates.add(dateStr);
        }
      }
    }

    const incomplete = new Set();
    for (const dateStr of eventDates) {
      if (!completeDates.has(dateStr)) incomplete.add(dateStr);
    }
    return incomplete;
  }, [skippedEvents]);

  // --- RENDER ---
  if (!token) {
    return <LoginScreen isGoogleLoaded={isGoogleLoaded} onLogin={login} />;
  }

  const incompleteDays = getIncompleteDays();

  return (
    <div className="min-h-screen bg-gray-50 font-sans pb-24">
      <Toast toast={toast} />

      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-40">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="bg-fuchsia-100 p-2 rounded-lg">
              <Scissors className="w-5 h-5 text-fuchsia-600" />
            </div>
            <h1 className="text-xl font-bold text-gray-800">Bevétel Nyilvántartó</h1>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 rounded-full transition-colors flex items-center ${showSettings ? 'bg-fuchsia-100 text-fuchsia-600' : 'text-gray-500 hover:bg-gray-100'}`}
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {showSettings && (
          <SettingsPanel
            spreadsheetId={spreadsheetId}
            spreadsheetName={spreadsheetName}
            onSave={saveSettings}
            onLogout={logout}
            token={token}
          />
        )}

        {activeTab === 'logging' && (
          <>
            <DateNavigator
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              incompleteDays={incompleteDays}
              cachedMonth={cacheRef.current.month}
            />
            <div className="space-y-4">
              {loadingEvents ? (
                <div className="flex flex-col items-center justify-center py-12 bg-white rounded-2xl shadow-sm border border-gray-100">
                  <Loader2 className="w-8 h-8 text-fuchsia-500 animate-spin mb-4" />
                  <p className="text-gray-500 font-medium">Adatok szinkronizálása...</p>
                </div>
              ) : events.length === 0 ? (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center mt-6">
                  <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CalendarIcon className="w-8 h-8 text-gray-400" />
                  </div>
                  <p className="text-gray-600 font-medium text-lg">Nincsenek időpontok</p>
                  <p className="text-gray-400 text-sm mt-1">Erre a napra nincsenek bejegyzések a naptáradban.</p>
                </div>
              ) : (
                events.map(event => (
                  <EventCard
                    key={event.id}
                    event={event}
                    isSaving={savingId === event.id}
                    isSkipped={skippedEvents.has(event.id)}
                    onToggleSkipped={toggleSkipped}
                    onPriceChange={handlePriceChange}
                    onAddDog={handleAddDog}
                    onRemoveDog={handleRemoveDog}
                    onSave={saveSingleEventToSheets}
                  />
                ))
              )}
            </div>
          </>
        )}

        {activeTab === 'expenses' && (
          <ExpensesTab
            expenses={expenses}
            loadingExpenses={loadingExpenses}
            savingExpense={savingExpense}
            deletingExpenseId={deletingExpenseId}
            monthlyFixExpense={monthlyFixExpense}
            spreadsheetId={spreadsheetId}
            onSaveMonthlyFix={saveMonthlyFixExpense}
            onSaveExpense={saveExpense}
            onDeleteExpense={deleteExpense}
            onRefresh={fetchExpenses}
            onToast={showToast}
          />
        )}

        {activeTab === 'stats' && (
          <StatsTab
            statsData={statsData}
            loadingStats={loadingStats}
            spreadsheetId={spreadsheetId}
            onRefresh={fetchStats}
            missingDays={statsMissingDays}
            statsEvents={statsEvents}
            statsSavingId={statsSavingId}
            loadingStatsCalendar={loadingStatsCalendar}
            skippedEvents={skippedEvents}
            onLoadDay={loadStatsDay}
            onToggleSkipped={toggleSkipped}
            onPriceChange={handleStatsPriceChange}
            onAddDog={handleStatsAddDog}
            onRemoveDog={handleStatsRemoveDog}
            onSave={saveStatsEvent}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
}
