import { useState } from 'react';
import { EyeOff, X, Check, Pencil, Loader2 } from 'lucide-react';
import { DOG_BREEDS } from '../constants';

export default function EventCard({ event, isSaving, isSkipped, onToggleSkipped, onPriceChange, onAddDog, onRemoveDog, onSave }) {
  const [isManualEditing, setIsManualEditing] = useState(false);
  const [isAddingCustomDog, setIsAddingCustomDog] = useState(false);
  const [customDogValue, setCustomDogValue] = useState('');

  const hasUnsavedChanges =
    event.price !== event.originalPrice ||
    JSON.stringify(event.dogs) !== JSON.stringify(event.originalDogs);

  const isSaved = event.originalPrice !== '' && !hasUnsavedChanges && !isSaving;
  const isEditing = !isSkipped && (isManualEditing || !isSaved);

  const handleAddDog = (breed) => {
    if (!breed) return;
    if (breed === 'EGYEB') {
      setIsAddingCustomDog(true);
      setCustomDogValue('');
      return;
    }
    onAddDog(event.id, breed);
  };

  const handleSaveCustomDog = () => {
    const val = customDogValue.trim();
    if (val) onAddDog(event.id, val);
    setIsAddingCustomDog(false);
    setCustomDogValue('');
  };

  return (
    <div className={`bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition-all hover:shadow-md ${isSkipped ? 'opacity-50' : ''}`}>
      {/* Left Side: Event Details */}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="inline-block px-2 py-1 bg-gray-50 text-gray-500 text-xs font-medium rounded">
            {event.displayTime}{event.duration ? ` (${event.duration})` : ''}
          </span>
          <button
            onClick={() => onToggleSkipped(event.id)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
              isSkipped
                ? 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                : 'bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-gray-600'
            }`}
            title={isSkipped ? 'Visszaállítás munka eseménynek' : 'Kihagyás (nem munka)'}
          >
            <EyeOff className="w-3 h-3" />
            {isSkipped ? 'Kihagyva' : 'Kihagy'}
          </button>
        </div>
        <h4 className={`text-lg font-bold leading-tight mb-2 truncate ${isSkipped ? 'text-gray-400 line-through' : 'text-gray-800'}`}>{event.title}</h4>

        {/* Dog Breeds */}
        {!isSkipped && (
          <div className="flex flex-wrap items-center gap-2 mt-2">
            {event.dogs.map(dog => (
              <span key={dog} className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100 max-w-full">
                <span className="truncate">{dog}</span>
                <button
                  onClick={() => onRemoveDog(event.id, dog)}
                  className="ml-1.5 p-0.5 shrink-0 rounded-full hover:bg-blue-200 text-blue-500 hover:text-blue-800 transition-colors focus:outline-none"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {isAddingCustomDog ? (
              <input
                autoFocus
                type="text"
                value={customDogValue}
                onChange={(e) => setCustomDogValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveCustomDog();
                  if (e.key === 'Escape') setIsAddingCustomDog(false);
                }}
                onBlur={handleSaveCustomDog}
                className="text-xs font-medium bg-white border border-fuchsia-400 text-gray-800 rounded-md px-2 py-1 outline-none focus:ring-2 focus:ring-fuchsia-500 transition-colors w-32 shadow-sm"
                placeholder="Írd be..."
              />
            ) : (
              <select
                value=""
                onChange={(e) => handleAddDog(e.target.value)}
                className="appearance-none text-xs font-medium bg-gray-50 hover:bg-gray-100 border border-dashed border-gray-300 text-gray-600 rounded-md px-3 py-1 outline-none cursor-pointer transition-colors"
                style={{ width: 'calc(12ch + 1.5rem)' }}
              >
                <option value="" disabled>+ Szolgáltatás</option>
                {DOG_BREEDS.filter(b => !event.dogs.includes(b)).map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
                <option value="EGYEB">Egyéb (szabad szöveg)...</option>
              </select>
            )}
          </div>
        )}
      </div>

      {/* Right Side: Price and Action */}
      {!isSkipped && (
        <div className="flex items-center justify-between space-x-2 w-full sm:w-auto mt-4 sm:mt-0 pt-4 sm:pt-0 border-t sm:border-t-0 border-gray-100 shrink-0">
          {isEditing ? (
            <>
              <div className="relative flex-1 sm:w-36">
                <input
                  autoFocus={isManualEditing}
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Összeg..."
                  value={event.price}
                  onChange={(e) => onPriceChange(event.id, e.target.value)}
                  className="w-full pl-3 pr-9 py-2 bg-white border border-fuchsia-200 rounded-lg focus:border-fuchsia-400 focus:ring-1 focus:ring-fuchsia-300 outline-none text-gray-800 font-semibold text-lg transition-all"
                />
                <span className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-gray-400 font-medium text-sm">Ft</span>
              </div>
              <button
                onClick={() => {
                  if (hasUnsavedChanges) onSave(event);
                  setIsManualEditing(false);
                }}
                disabled={isSaving}
                className={`p-2 shrink-0 rounded-lg flex items-center justify-center transition-all ${
                  !isSaving
                    ? 'bg-fuchsia-500 text-white hover:bg-fuchsia-600 shadow-md shadow-fuchsia-500/20'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
                title="Mentés a táblázatba"
              >
                {isSaving ? (
                  <Loader2 className="w-6 h-6 animate-spin text-fuchsia-600" />
                ) : (
                  <Check className="w-6 h-6" />
                )}
              </button>
            </>
          ) : (
            <>
              <span className={`text-xl font-bold ${isSaved ? 'text-green-600' : 'text-gray-800'}`}>
                {new Intl.NumberFormat('hu-HU').format(Number(event.price))} Ft
              </span>
              <button
                onClick={() => setIsManualEditing(true)}
                className="p-2 shrink-0 rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                title="Szerkesztés"
              >
                <Pencil className="w-5 h-5" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
