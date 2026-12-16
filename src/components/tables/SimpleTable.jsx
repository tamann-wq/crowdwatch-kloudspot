/** Compact, accessible table used for the chart "Table" views. */
export default function SimpleTable({ caption, columns, rows, rowKey }) {
  return (
    <table className="w-full text-[13px]">
      <caption className="sr-only">{caption}</caption>
      <thead className="sticky top-0 bg-surface-2">
        <tr className="border-b border-line">
          {columns.map((c) => (
            <th
              key={c.key}
              scope="col"
              className={`px-3 py-2 text-[11px] font-semibold tracking-wide text-ink-3 uppercase ${c.align === 'right' ? 'text-right' : 'text-left'}`}
            >
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)} className="border-b border-line/70 transition-colors last:border-0 hover:bg-surface-2">
            {columns.map((c) => (
              <td key={c.key} className={`px-3 py-2 text-ink tabular ${c.align === 'right' ? 'text-right' : ''}`}>
                {c.render ? c.render(row) : row[c.key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
