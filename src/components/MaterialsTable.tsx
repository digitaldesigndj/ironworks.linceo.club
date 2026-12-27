import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { MaterialItem } from '../types/datapack';

interface MaterialsTableProps {
  materials: MaterialItem[];
}

export function MaterialsTable({ materials }: MaterialsTableProps) {
  const [category, setCategory] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const m of materials) set.add(m.category);
    return Array.from(set);
  }, [materials]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return materials.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q)
      );
    });
  }, [materials, category, query]);

  const totalBlocks = useMemo(
    () => materials.reduce((sum, item) => sum + item.count, 0),
    [materials],
  );

  const completedCount = useMemo(
    () => materials.filter((m) => checkedIds[m.id]).length,
    [materials, checkedIds],
  );

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
            {completedCount}/{materials.length} gathered · {totalBlocks} total
          </span>
          <div className="relative w-44 sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search blocks..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/40 text-xs font-medium text-slate-500">
              <th className="w-10 py-2.5 pl-4 pr-2">Done</th>
              <th className="py-2.5 px-3">Block / Item</th>
              <th className="py-2.5 px-3">Namespace ID</th>
              <th className="py-2.5 px-3">Purpose</th>
              <th className="py-2.5 px-3 text-right">Qty</th>
              <th className="py-2.5 pl-3 pr-4 text-right">Stacks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                  No blocks match your current filter. Reset the search or switch back to All categories.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const isDone = Boolean(checkedIds[item.id]);
                return (
                  <tr
                    key={item.id}
                    onClick={() => toggleChecked(item.id)}
                    className={`transition-colors cursor-pointer ${
                      isDone ? 'bg-slate-50/70 text-slate-400' : 'hover:bg-slate-50/80 text-slate-800'
                    }`}
                  >
                    <td className="py-2.5 pl-4 pr-2">
                      <span
                        className={`w-4 h-4 rounded border inline-flex items-center justify-center transition-colors ${
                          isDone
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {isDone && <Check className="w-3 h-3" />}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-medium">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-slate-900/20 shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className={isDone ? 'line-through' : ''}>{item.name}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {item.id}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-500 max-w-xs truncate">
                      {item.role}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {item.count}
                    </td>
                    <td className="py-2.5 pl-3 pr-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {item.stacks}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
