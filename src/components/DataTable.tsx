import type { TableBlock } from '../types/grammar';

interface DataTableProps {
  table: TableBlock;
  caption?: string;
  firstColBold?: boolean;
}

export function DataTable({ table, caption, firstColBold = true }: DataTableProps) {
  return (
    <div className="w-full overflow-x-auto border border-hairline rounded-lg bg-surface">
      <table className="w-full border-collapse text-left">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="bg-surface-muted border-b border-hairline">
            {table.headers.map((header, idx) => (
              <th
                key={idx}
                scope="col"
                className="px-4 py-2.5 text-xs font-semibold text-ink-secondary whitespace-nowrap"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {table.rows.map((row, rIdx) => (
            <tr
              key={rIdx}
              className="hover:bg-paper/60 transition-colors align-top"
            >
              {row.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className={`px-4 py-2.5 text-sm leading-relaxed tabular-nums ${
                    cIdx === 0 && firstColBold
                      ? 'font-medium text-ink whitespace-nowrap'
                      : 'text-ink-secondary'
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
