import { useState, useEffect } from 'react';
import { Loader2, FileSpreadsheet, AlertCircle } from 'lucide-react';

export default function SpreadsheetPicker({ token, onSelect }) {
  const [spreadsheets, setSpreadsheets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchSpreadsheets() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          q: "mimeType='application/vnd.google-apps.spreadsheet'",
          fields: 'files(id,name,modifiedTime)',
          orderBy: 'modifiedTime desc',
          pageSize: '20',
        });
        const res = await fetch(
          `https://www.googleapis.com/drive/v3/files?${params}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) throw new Error('Nem sikerült lekérni a táblázatokat.');
        const data = await res.json();
        if (!cancelled) setSpreadsheets(data.files || []);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchSpreadsheets();
    return () => { cancelled = true; };
  }, [token]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6">
        <Loader2 className="w-5 h-5 text-fuchsia-500 animate-spin mr-2" />
        <span className="text-sm text-gray-500">Táblázatok betöltése...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center py-4 px-3 text-sm text-red-600 bg-red-50 rounded-lg">
        <AlertCircle className="w-4 h-4 mr-2 shrink-0" />
        {error}
      </div>
    );
  }

  if (spreadsheets.length === 0) {
    return (
      <p className="text-sm text-gray-500 py-4 text-center">Nem találhatók táblázatok.</p>
    );
  }

  return (
    <ul className="max-h-60 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
      {spreadsheets.map((file) => (
        <li key={file.id}>
          <button
            type="button"
            onClick={() => onSelect(file.id, file.name)}
            className="w-full text-left px-3 py-2.5 hover:bg-fuchsia-50 transition-colors flex items-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4 text-green-600 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-800 truncate">{file.name}</p>
              <p className="text-xs text-gray-400">
                {new Date(file.modifiedTime).toLocaleDateString('hu-HU')}
              </p>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
