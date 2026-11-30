import { useState } from "react";
import { RECORD_PAGE_SIZE } from "./record-history";

export function useLocalRecordHistory<T>(items: T[], queryKey: string) {
  const [view, setView] = useState({ key: queryKey, page: 1 });
  const totalPages = Math.max(1, Math.ceil(items.length / RECORD_PAGE_SIZE));
  const page = view.key === queryKey ? Math.min(view.page, totalPages) : 1;
  if (view.key !== queryKey || view.page !== page) setView({ key: queryKey, page });
  return {
    items: items.slice((page - 1) * RECORD_PAGE_SIZE, page * RECORD_PAGE_SIZE),
    page, totalPages,
    setPage: (value: number) => setView({ key: queryKey, page: Math.max(1, Math.min(totalPages, value)) }),
  };
}
