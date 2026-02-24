import { useState, useEffect, useRef } from 'react';
import { Loader2, AlertCircle, Wallet, Plus, Trash2, ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';

export default function ExpensesTab({
  expenses, loadingExpenses, savingExpense, deletingExpenseId,
  monthlyFixExpense, spreadsheetId,
  onSaveMonthlyFix, onSaveExpense, onDeleteExpense, onRefresh, onToast,
}) {
  const [newDate, setNewDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newNote, setNewNote] = useState('');
  const [newValue, setNewValue] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => newDate.substring(0, 7));
  const calendarRef = useRef(null);

  useEffect(() => {
    setCalendarMonth(newDate.substring(0, 7));
  }, [newDate]);

  useEffect(() => {
    if (!showCalendar) return;
    const handler = (e) => {
      if (calendarRef.current && !calendarRef.current.contains(e.target)) {
        setShowCalendar(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showCalendar]);

  const handleSubmit = async () => {
    if (!newDate || !newValue) {
      onToast('error', 'Kérlek add meg a dátumot és az összeget!');
      return;
    }
    const success = await onSaveExpense(newDate, newNote, newValue);
    if (success) {
      setNewNote('');
      setNewValue('');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-8">
      <div className="flex items-center justify-between mb-4 px-2">
        <h2 className="text-2xl font-bold text-gray-800">Kiadások</h2>
        <button
          onClick={onRefresh}
          disabled={loadingExpenses}
          className="p-2 text-fuchsia-600 hover:bg-fuchsia-50 rounded-full transition-colors disabled:opacity-50"
          title="Frissítés"
        >
          <Loader2 className={`w-5 h-5 ${loadingExpenses ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Monthly Fix Expense */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h3 className="text-sm font-bold text-gray-500 uppercase mb-3 flex items-center">
          <Wallet className="w-4 h-4 mr-1.5 text-fuchsia-500" /> Havi Fix Költség
        </h3>
        <div className="relative">
          <input
            type="number"
            min="0"
            value={monthlyFixExpense}
            onChange={(e) => onSaveMonthlyFix(e.target.value)}
            placeholder="Pl. 50000"
            className="w-full pl-4 pr-10 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-fuchsia-500 focus:border-fuchsia-500 outline-none text-gray-800 font-semibold text-lg"
          />
          <span className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-gray-400 font-medium">Ft</span>
        </div>
        <p className="text-xs text-gray-400 mt-2">Ez az összeg minden hónapban hozzáadódik a kiadásokhoz a statisztikáknál.</p>
      </div>

      {/* Add Expense Form */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h3 className="text-sm font-bold text-gray-500 uppercase mb-3 flex items-center">
          <Plus className="w-4 h-4 mr-1.5 text-fuchsia-500" /> Új Kiadás
        </h3>
        <div className="space-y-3">
          <div ref={calendarRef} className="relative">
            <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Dátum</label>
            <button
              type="button"
              onClick={() => setShowCalendar(prev => !prev)}
              className="w-full border border-gray-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-fuchsia-500 focus:border-fuchsia-500 outline-none text-gray-800 text-left flex items-center justify-between bg-white"
            >
              <span className="capitalize">
                {new Date(newDate + 'T12:00:00').toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
              </span>
              <CalendarDays className="w-4 h-4 text-gray-400" />
            </button>

            {showCalendar && (() => {
              const [viewYear, viewMonth] = calendarMonth.split('-').map(Number);
              const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
              let startDow = new Date(viewYear, viewMonth - 1, 1).getDay() - 1;
              if (startDow < 0) startDow = 6;

              const todayStr = new Date().toISOString().split('T')[0];
              const dayNames = ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'];

              const prevMonth = () => {
                const d = new Date(viewYear, viewMonth - 2, 1);
                setCalendarMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
              };
              const nextMonth = () => {
                const d = new Date(viewYear, viewMonth, 1);
                setCalendarMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
              };

              const cells = [];
              for (let i = 0; i < startDow; i++) cells.push(null);
              for (let d = 1; d <= daysInMonth; d++) cells.push(d);

              return (
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 z-50 bg-white rounded-2xl shadow-xl border border-fuchsia-100 p-4 w-[320px] animate-in fade-in slide-in-from-top-1">
                  <div className="flex items-center justify-between mb-3">
                    <button onClick={prevMonth} type="button" className="p-1.5 rounded-lg text-gray-500 hover:bg-fuchsia-50 hover:text-fuchsia-600 transition-colors">
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <span className="text-sm font-bold text-gray-800 capitalize">
                      {new Date(viewYear, viewMonth - 1, 1).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long' })}
                    </span>
                    <button onClick={nextMonth} type="button" className="p-1.5 rounded-lg text-gray-500 hover:bg-fuchsia-50 hover:text-fuchsia-600 transition-colors">
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 mb-1">
                    {dayNames.map(name => (
                      <div key={name} className="text-center text-[10px] font-bold text-gray-400 uppercase py-1">{name}</div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7">
                    {cells.map((day, i) => {
                      if (day === null) return <div key={`empty-${i}`} />;

                      const dateStr = `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                      const isSelected = dateStr === newDate;
                      const isDayToday = dateStr === todayStr;

                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            setNewDate(dateStr);
                            setShowCalendar(false);
                          }}
                          className={`relative flex flex-col items-center justify-center w-10 h-10 mx-auto rounded-xl text-sm font-semibold transition-all
                            ${isSelected
                              ? 'bg-fuchsia-500 text-white shadow-md shadow-fuchsia-500/25'
                              : isDayToday
                                ? 'bg-fuchsia-50 text-fuchsia-600 ring-1 ring-fuchsia-200'
                                : 'text-gray-700 hover:bg-fuchsia-50 hover:text-fuchsia-600'
                            }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Megjegyzés</label>
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Pl. Szőrszárító, sampon..."
              className="w-full border border-gray-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-fuchsia-500 focus:border-fuchsia-500 outline-none text-gray-800"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Összeg (Ft)</label>
            <input
              type="number"
              min="0"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              placeholder="Pl. 5000"
              className="w-full border border-gray-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-fuchsia-500 focus:border-fuchsia-500 outline-none text-gray-800"
            />
          </div>
          <button
            onClick={handleSubmit}
            disabled={savingExpense}
            className="w-full bg-fuchsia-500 text-white py-3 rounded-xl font-semibold hover:bg-fuchsia-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
          >
            {savingExpense ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <Plus className="w-5 h-5" />
                <span>Hozzáadás</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expenses List */}
      {!spreadsheetId ? (
        <div className="bg-white rounded-2xl shadow-sm border border-fuchsia-200 p-8 text-center">
          <AlertCircle className="w-12 h-12 text-fuchsia-400 mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Kérlek előbb állítsd be a Táblázat ID-t a beállításokban!</p>
        </div>
      ) : loadingExpenses && expenses.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-fuchsia-500 animate-spin mb-4" />
          <p className="text-gray-500 font-medium">Kiadások betöltése...</p>
        </div>
      ) : expenses.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
          <Wallet className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Még nincsenek rögzített kiadások.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {[...expenses].sort((a, b) => b.date.localeCompare(a.date)).map((expense) => {
            const formatter = new Intl.NumberFormat('hu-HU');
            const dateObj = new Date(expense.date + 'T12:00:00');
            const dateDisplay = dateObj.toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
            const isDeletingThis = deletingExpenseId === expense.id;

            return (
              <div key={expense.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="inline-block px-2 py-0.5 bg-gray-50 text-gray-500 text-xs font-medium rounded">{dateDisplay}</span>
                  </div>
                  {expense.note && <p className="text-sm text-gray-700 truncate">{expense.note}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-lg font-bold text-gray-800">{formatter.format(Number(expense.value))} Ft</span>
                  <button
                    onClick={() => onDeleteExpense(expense)}
                    disabled={isDeletingThis}
                    className="p-2 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors disabled:opacity-50"
                    title="Törlés"
                  >
                    {isDeletingThis ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
