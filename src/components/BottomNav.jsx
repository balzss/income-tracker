import { CalendarDays, Wallet, BarChart3 } from 'lucide-react';

const tabs = [
  { id: 'logging', icon: CalendarDays, label: 'Napi Rögzítés' },
  { id: 'expenses', icon: Wallet, label: 'Kiadások' },
  { id: 'stats', icon: BarChart3, label: 'Statisztikák' },
];

export default function BottomNav({ activeTab, onTabChange }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-6 py-2 shadow-[0_-4px_15px_rgba(0,0,0,0.02)] z-50">
      <div className="max-w-md mx-auto flex justify-around">
        {tabs.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => onTabChange(id)}
            className={`flex flex-col items-center p-2 min-w-[5rem] transition-colors ${
              activeTab === id ? 'text-fuchsia-600' : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            <Icon className={`w-6 h-6 mb-1 ${activeTab === id ? 'fill-fuchsia-50' : ''}`} />
            <span className="text-xs font-semibold">{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
