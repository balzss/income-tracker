import { useState } from 'react';
import { DollarSign, Dog, Clock, CalendarDays, TrendingUp, Wallet, BarChart3, Loader2, AlertCircle, AlertTriangle, ChevronUp } from 'lucide-react';
import EventCard from './EventCard';

export default function StatsTab({
  statsData, loadingStats, spreadsheetId, onRefresh,
  missingDays, statsEvents, statsSavingId, loadingStatsCalendar,
  skippedEvents, onLoadDay, onToggleSkipped, onPriceChange,
  onAddDog, onRemoveDog, onSave,
}) {
  const [expandedDay, setExpandedDay] = useState(null); // dateStr or null

  const handleDayClick = (dateStr) => {
    if (expandedDay === dateStr) {
      setExpandedDay(null);
      return;
    }
    setExpandedDay(dateStr);
    if (!statsEvents[dateStr]) {
      onLoadDay(dateStr);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-8">
      <div className="flex items-center justify-between mb-4 px-2">
        <h2 className="text-2xl font-bold text-gray-800">Statisztikák</h2>
        <button
          onClick={onRefresh}
          disabled={loadingStats}
          className="p-2 text-fuchsia-600 hover:bg-fuchsia-50 rounded-full transition-colors disabled:opacity-50"
          title="Frissítés"
        >
          <Loader2 className={`w-5 h-5 ${loadingStats ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {!spreadsheetId ? (
        <div className="bg-white rounded-2xl shadow-sm border border-fuchsia-200 p-8 text-center">
          <AlertCircle className="w-12 h-12 text-fuchsia-400 mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Kérlek előbb állítsd be a Táblázat ID-t a beállításokban!</p>
        </div>
      ) : loadingStats && statsData.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-fuchsia-500 animate-spin mb-4" />
          <p className="text-gray-500 font-medium">Adatok feldolgozása...</p>
        </div>
      ) : statsData.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
          <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Még nincsenek elmentett adatok a táblázatban.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {statsData.map((stat) => {
            const [year, month] = stat.month.split('-');
            const monthName = new Date(year, parseInt(month) - 1, 1).toLocaleDateString('hu-HU', { month: 'long' });
            const now = new Date();
            const isCurrentMonth = stat.month === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

            const hours = Math.round((stat.minutes / 60) * 10) / 10;
            const formatter = new Intl.NumberFormat('hu-HU', { style: 'currency', currency: 'HUF', maximumFractionDigits: 0 });

            const monthMissing = missingDays[stat.month] || [];

            return (
              <div key={stat.month} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="bg-gray-50 px-5 py-3 border-b border-gray-100">
                  <h3 className="font-bold text-gray-800 text-lg capitalize">{year}. {monthName}</h3>
                </div>

                <div className="p-5 grid grid-cols-2 gap-y-6 gap-x-4">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-gray-500 uppercase flex items-center">
                      <DollarSign className="w-3 h-3 mr-1" /> Bevétel
                    </span>
                    <p className="text-xl font-bold text-gray-800">{formatter.format(stat.earnings)}</p>
                  </div>

                  {!isCurrentMonth && (
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-gray-500 uppercase flex items-center">
                        <Wallet className="w-3 h-3 mr-1" /> Kiadások
                      </span>
                      <p className="text-xl font-bold text-orange-500">{formatter.format(stat.expensesTotal)}</p>
                    </div>
                  )}

                  {!isCurrentMonth && (
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-gray-500 uppercase flex items-center">
                        <TrendingUp className="w-3 h-3 mr-1" /> Profit
                      </span>
                      <p className={`text-xl font-bold ${stat.profit >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                        {formatter.format(stat.profit)}
                      </p>
                    </div>
                  )}

                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-gray-500 uppercase flex items-center">
                      <Dog className="w-3 h-3 mr-1" /> Kutyák száma
                    </span>
                    <p className="text-lg font-bold text-gray-700">{stat.dogsCount} db</p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-gray-500 uppercase flex items-center">
                      <Clock className="w-3 h-3 mr-1" /> Munkaórák
                    </span>
                    <p className="text-lg font-bold text-gray-700">{hours} óra</p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-gray-500 uppercase flex items-center">
                      <Clock className="w-3 h-3 mr-1" /> Munkahelyen
                    </span>
                    <p className="text-lg font-bold text-gray-700">{Math.round((stat.workMinutes / 60) * 10) / 10} óra</p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-gray-500 uppercase flex items-center">
                      <CalendarDays className="w-3 h-3 mr-1" /> Munkanapok
                    </span>
                    <p className="text-lg font-bold text-gray-700">{stat.daysCount} nap</p>
                  </div>
                </div>

                {/* Missing days section */}
                {monthMissing.length > 0 && (
                  <div className="border-t border-gray-100 px-5 py-4">
                    <div className="flex items-center gap-2 mb-3">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      <span className="text-sm font-semibold text-amber-700">Hiányzó napok</span>
                      <span className="text-xs text-amber-500 font-medium">({monthMissing.length})</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {monthMissing.map(dateStr => {
                        const day = parseInt(dateStr.split('-')[2], 10);
                        const isActive = expandedDay === dateStr;
                        return (
                          <button
                            key={dateStr}
                            onClick={() => handleDayClick(dateStr)}
                            className={`inline-flex items-center px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${
                              isActive
                                ? 'bg-amber-500 text-white shadow-md shadow-amber-500/20'
                                : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                            }`}
                          >
                            {day}.
                            {isActive && <ChevronUp className="w-3.5 h-3.5 ml-1" />}
                          </button>
                        );
                      })}
                    </div>

                    {/* Expanded day inline EventCard section */}
                    {expandedDay && monthMissing.includes(expandedDay) && (
                      <div className="mt-4 space-y-3">
                        <div className="flex items-center gap-2 pb-2 border-b border-amber-100">
                          <CalendarDays className="w-4 h-4 text-amber-600" />
                          <span className="text-sm font-bold text-gray-700">
                            {new Date(expandedDay + 'T00:00:00').toLocaleDateString('hu-HU', {
                              month: 'long', day: 'numeric', weekday: 'short',
                            })}
                          </span>
                        </div>
                        {!statsEvents[expandedDay] ? (
                          <div className="flex items-center justify-center py-6">
                            <Loader2 className="w-5 h-5 text-amber-500 animate-spin" />
                          </div>
                        ) : statsEvents[expandedDay].length === 0 ? (
                          <p className="text-sm text-gray-400 text-center py-4">Nincsenek események erre a napra.</p>
                        ) : (
                          statsEvents[expandedDay].map(event => (
                            <EventCard
                              key={event.id}
                              event={event}
                              isSaving={statsSavingId === event.id}
                              isSkipped={skippedEvents.has(event.id)}
                              onToggleSkipped={onToggleSkipped}
                              onPriceChange={onPriceChange}
                              onAddDog={onAddDog}
                              onRemoveDog={onRemoveDog}
                              onSave={onSave}
                            />
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Loading indicator for calendar data */}
                {loadingStatsCalendar && !missingDays[stat.month] && (
                  <div className="border-t border-gray-100 px-5 py-3 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />
                    <span className="text-xs text-gray-400">Naptáradatok betöltése...</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
