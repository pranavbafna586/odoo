"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  header: string;
  /** Cell renderer. */
  render: (row: T) => ReactNode;
  /** Value used for sorting (string or number). Omit to make column unsortable. */
  sortValue?: (row: T) => string | number;
  /** Right-align + tabular nums (for money/measurements). */
  numeric?: boolean;
  className?: string;
}

interface Props<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Row -> searchable text; enables client-side filtering by the search box. */
  searchText?: (row: T) => string;
  /** External search query (from topbar or page-level filter). */
  search?: string;
  emptyTitle?: string;
  emptyHint?: string;
  emptyAction?: ReactNode;
  onRowClick?: (row: T) => void;
}

type SortDir = "asc" | "desc";

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  searchText,
  search = "",
  emptyTitle = "Nothing here yet",
  emptyHint,
  emptyAction,
  onRowClick,
}: Props<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const filtered = useMemo(() => {
    if (!search.trim() || !searchText) return rows;
    const q = search.trim().toLowerCase();
    return rows.filter((r) => searchText(r).toLowerCase().includes(q));
  }, [rows, search, searchText]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return filtered;
    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return 0;
    });
  }, [filtered, sortKey, sortDir, columns]);

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  if (sorted.length === 0) {
    return (
      <div className="data-table-wrap">
        <div className="empty-state">
          <Inbox />
          <div className="font-medium text-foreground">{emptyTitle}</div>
          {emptyHint && <div className="text-sm max-w-sm">{emptyHint}</div>}
          {emptyAction && <div className="mt-1">{emptyAction}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="data-table-wrap overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((col) => {
              const active = sortKey === col.key;
              return (
                <th
                  key={col.key}
                  className={cn(col.sortValue && "sortable", col.numeric && "text-right", col.className)}
                  onClick={col.sortValue ? () => toggleSort(col.key) : undefined}
                >
                  <span className={cn("inline-flex items-center gap-1", col.numeric && "flex-row-reverse")}>
                    {col.header}
                    {col.sortValue &&
                      (active ? (
                        sortDir === "asc" ? (
                          <ArrowUp className="size-3" />
                        ) : (
                          <ArrowDown className="size-3" />
                        )
                      ) : (
                        <ChevronsUpDown className="size-3 opacity-40" />
                      ))}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={onRowClick ? "cursor-pointer" : undefined}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn(col.numeric && "text-right tabular", col.className)}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
