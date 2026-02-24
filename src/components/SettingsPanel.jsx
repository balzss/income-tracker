import { useState } from 'react';
import { Settings, LogOut, FileSpreadsheet, Pencil, ExternalLink } from 'lucide-react';
import SpreadsheetPicker from './SpreadsheetPicker';

export default function SettingsPanel({ spreadsheetId, spreadsheetName, onSave, onLogout, token }) {
  const [editing, setEditing] = useState(!spreadsheetId);
  const [inputValue, setInputValue] = useState(spreadsheetId);
  const [selectedName, setSelectedName] = useState('');

  const handleSelect = (id, name) => {
    setInputValue(id);
    setSelectedName(name);
  };

  const handleSave = () => {
    onSave(inputValue, selectedName);
    setEditing(false);
    setSelectedName('');
  };

  const handleCancel = () => {
    setInputValue(spreadsheetId);
    setSelectedName('');
    setEditing(false);
  };

  const handleEdit = () => {
    setInputValue(spreadsheetId);
    setSelectedName('');
    setEditing(true);
  };

  const isConnected = spreadsheetId && !editing;

  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-fuchsia-200 animate-in slide-in-from-top-2">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-gray-800 flex items-center">
          <Settings className="w-5 h-5 mr-2 text-fuchsia-500" /> Beállítások
        </h2>
        <button
          onClick={onLogout}
          className="text-gray-500 hover:bg-gray-100 px-3 py-1.5 rounded-lg text-sm font-semibold flex items-center transition-colors"
        >
          <LogOut className="w-4 h-4 mr-1.5" /> Kijelentkezés
        </button>
      </div>

      {isConnected ? (
        /* --- Connected mode --- */
        <div className="flex items-center gap-3 p-3 bg-green-50 rounded-xl border border-green-200">
          <FileSpreadsheet className="w-5 h-5 text-green-600 shrink-0" />
          <a
            href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-0 text-sm font-medium text-gray-800 hover:text-fuchsia-600 transition-colors truncate flex items-center gap-1"
          >
            <span className="truncate">{spreadsheetName || spreadsheetId}</span>
            {spreadsheetName && (
              <span className="text-xs text-gray-400 truncate shrink min-w-0">({spreadsheetId})</span>
            )}
            <ExternalLink className="w-3.5 h-3.5 shrink-0 text-gray-400" />
          </a>
          <button
            onClick={handleEdit}
            className="shrink-0 text-sm font-medium text-gray-600 hover:text-gray-800 hover:bg-green-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5" />
            Szerkesztés
          </button>
        </div>
      ) : (
        /* --- Edit mode --- */
        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Táblázat URL vagy ID</label>
            <input
              type="text"
              value={inputValue}
              onChange={(e) => { setInputValue(e.target.value); setSelectedName(''); }}
              placeholder="Pl. https://docs.google.com/spreadsheets/d/1BxiMVs0.../edit"
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-fuchsia-500 focus:border-fuchsia-500 outline-none text-gray-800"
            />
          </div>

          <SpreadsheetPicker token={token} onSelect={handleSelect} />

          <div className="flex gap-3 pt-1">
            {spreadsheetId && (
              <button
                onClick={handleCancel}
                className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium hover:bg-gray-50 transition-colors"
              >
                Mégse
              </button>
            )}
            <button
              onClick={handleSave}
              className="flex-1 bg-gray-800 text-white px-4 py-2 rounded-lg font-medium hover:bg-gray-900 transition-colors"
            >
              Mentés
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
