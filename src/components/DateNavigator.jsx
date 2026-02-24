import { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function DateNavigator({ selectedDate, onSelectDate, incompleteDays, cachedMonth }) {
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(selectedDate.substring(0, 7));
  const calendarRef = useRef(null);

  // Keep calendarMonth in sync when selectedDate changes to a different month
  useEffect(() => {
    setCalendarMonth(selectedDate.substring(0, 7));
  }, [selectedDate]);

  // Close calendar on click outside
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

  const handleDateChange = (daysToAdd) => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + daysToAdd);
    onSelectDate(current.toISOString().split('T')[0]);
  };

  const isToday = selectedDate === new Date().toISOString().split('T')[0];

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-2 flex items-center justify-between relative" ref={calendarRef}>
      <button
        onClick={() => handleDateChange(-1)}
        className="p-3 text-gray-600 hover:bg-fuchsia-50 hover:text-fuchsia-600 rounded-xl transition-colors"
      >
        <ChevronLeft className="w-6 h-6" />
      </button>

      <div className="flex flex-wrap-reverse items-center justify-center px-4 py-2 gap-x-2 gap-y-1">
        {!isToday && (
          <button
            onClick={() => onSelectDate(new Date().toISOString().split('T')[0])}
            className="text-[10px] bg-fuchsia-100 text-fuchsia-700 px-2 py-0.5 rounded-full font-bold hover:bg-fuchsia-200 transition-colors whitespace-nowrap"
          >
            Ugrás a mai napra
          </button>
        )}
        <button
          onClick={() => setShowCalendar(prev => !prev)}
          className="text-lg font-bold text-gray-800 hover:text-fuchsia-600 transition-colors capitalize cursor-pointer"
        >
          {new Date(selectedDate + 'T12:00:00').toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
        </button>
      </div>

      <button
        onClick={() => handleDateChange(1)}
        className="p-3 text-gray-600 hover:bg-fuchsia-50 hover:text-fuchsia-600 rounded-xl transition-colors"
      >
        <ChevronRight className="w-6 h-6" />
      </button>

      {/* Calendar Dropdown */}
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
            {/* Month nav */}
            <div className="flex items-center justify-between mb-3">
              <button onClick={prevMonth} className="p-1.5 rounded-lg text-gray-500 hover:bg-fuchsia-50 hover:text-fuchsia-600 transition-colors">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-sm font-bold text-gray-800 capitalize">
                {new Date(viewYear, viewMonth - 1, 1).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long' })}
              </span>
              <button onClick={nextMonth} className="p-1.5 rounded-lg text-gray-500 hover:bg-fuchsia-50 hover:text-fuchsia-600 transition-colors">
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Day-of-week headers */}
            <div className="grid grid-cols-7 mb-1">
              {dayNames.map(name => (
                <div key={name} className="text-center text-[10px] font-bold text-gray-400 uppercase py-1">{name}</div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7">
              {cells.map((day, i) => {
                if (day === null) return <div key={`empty-${i}`} />;

                const dateStr = `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const isSelected = dateStr === selectedDate;
                const isDayToday = dateStr === todayStr;
                const isIncomplete = calendarMonth === cachedMonth && dateStr <= todayStr && incompleteDays.has(dateStr);

                return (
                  <button
                    key={day}
                    onClick={() => {
                      onSelectDate(dateStr);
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
                    {isIncomplete && (
                      <span className={`absolute bottom-1 w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-fuchsia-400'}`} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
