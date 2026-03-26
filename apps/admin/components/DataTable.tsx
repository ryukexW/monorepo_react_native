import React, { useCallback, useMemo, useState } from "react";
import { View, Text, Pressable, ScrollView, ActivityIndicator } from "react-native";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ColumnDef<T> {
  /** Unique column identifier. */
  id: string;
  /** Column header label. */
  header: string;
  /** Render the cell content for this column. */
  cell: (row: T) => React.ReactNode;
  /** If true the column header is clickable for sorting. */
  sortable?: boolean;
  /** Minimum width in pixels. */
  minWidth?: number;
  /** Maximum width in pixels. */
  maxWidth?: number;
  /** Accessible header hint. */
  headerHint?: string;
}

type SortDirection = "asc" | "desc";

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  /** Unique key extractor. */
  keyExtractor: (row: T) => string;
  /** Called when a data row is pressed. */
  onRowPress?: (row: T) => void;
  /** External sort handler. If omitted, sorting is visual-only. */
  onSort?: (columnId: string, direction: SortDirection) => void;
  /** Total number of items (for pagination info). */
  totalCount?: number;
  /** Current page (1-indexed). */
  page?: number;
  /** Items per page. */
  pageSize?: number;
  /** Called when the page changes. */
  onPageChange?: (page: number) => void;
  /** Whether data is loading. */
  loading?: boolean;
  /** Text shown when data is empty. */
  emptyText?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  onRowPress,
  onSort,
  totalCount,
  page = 1,
  pageSize = 20,
  onPageChange,
  loading = false,
  emptyText = "Aucune donnee a afficher.",
}: DataTableProps<T>) {
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>("asc");

  const handleSort = useCallback(
    (colId: string) => {
      const nextDir: SortDirection =
        sortColumn === colId && sortDir === "asc" ? "desc" : "asc";
      setSortColumn(colId);
      setSortDir(nextDir);
      onSort?.(colId, nextDir);
    },
    [sortColumn, sortDir, onSort],
  );

  const totalPages = useMemo(() => {
    if (!totalCount) return 1;
    return Math.max(1, Math.ceil(totalCount / pageSize));
  }, [totalCount, pageSize]);

  // ---- Render: Loading state ------------------------------------------------

  if (loading && data.length === 0) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <ActivityIndicator size="large" color="#6366F1" />
        <Text className="text-gray-400 mt-3 text-sm">Chargement...</Text>
      </View>
    );
  }

  // ---- Render: Empty state --------------------------------------------------

  if (!loading && data.length === 0) {
    return (
      <View className="flex-1 items-center justify-center py-20 px-4">
        <Text className="text-4xl mb-3" accessibilityElementsHidden>
          {"\uD83D\uDCC2"}
        </Text>
        <Text className="text-gray-400 text-center text-sm">{emptyText}</Text>
      </View>
    );
  }

  // ---- Render: Table --------------------------------------------------------

  return (
    <View className="flex-1">
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View accessibilityRole="grid">
          {/* Header row */}
          <View className="flex-row bg-gray-50 border-b border-gray-200" accessibilityRole="row">
            {columns.map((col) => {
              const isSorted = sortColumn === col.id;
              const arrow = isSorted ? (sortDir === "asc" ? " \u25B2" : " \u25BC") : "";

              return (
                <Pressable
                  key={col.id}
                  onPress={col.sortable ? () => handleSort(col.id) : undefined}
                  disabled={!col.sortable}
                  accessibilityRole={col.sortable ? "button" : "columnheader"}
                  accessibilityLabel={col.header}
                  accessibilityHint={
                    col.sortable
                      ? col.headerHint ?? `Trier par ${col.header}`
                      : undefined
                  }
                  className="px-4 py-3 justify-center"
                  style={{
                    minWidth: col.minWidth ?? 120,
                    maxWidth: col.maxWidth ?? 300,
                  }}
                >
                  <Text
                    className={`text-xs font-semibold uppercase tracking-wide ${
                      isSorted ? "text-indigo-600" : "text-gray-500"
                    }`}
                    numberOfLines={1}
                  >
                    {col.header}
                    {arrow}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Data rows */}
          {data.map((row, rowIndex) => (
            <Pressable
              key={keyExtractor(row)}
              onPress={onRowPress ? () => onRowPress(row) : undefined}
              accessibilityRole="row"
              className={`flex-row border-b border-gray-100 ${
                onRowPress ? "hover:bg-gray-50 active:bg-gray-100 cursor-pointer" : ""
              } ${rowIndex % 2 === 0 ? "bg-white" : "bg-gray-50/30"}`}
            >
              {columns.map((col) => (
                <View
                  key={col.id}
                  className="px-4 py-3 justify-center"
                  accessibilityRole="gridcell"
                  style={{
                    minWidth: col.minWidth ?? 120,
                    maxWidth: col.maxWidth ?? 300,
                  }}
                >
                  {col.cell(row)}
                </View>
              ))}
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {/* Pagination footer */}
      {totalCount != null && totalCount > pageSize && (
        <View className="flex-row items-center justify-between px-4 py-3 border-t border-gray-200 bg-white">
          <Text className="text-sm text-gray-500">
            Page {page} sur {totalPages} ({totalCount.toLocaleString("fr-FR")} resultats)
          </Text>

          <View className="flex-row gap-2">
            <Pressable
              onPress={() => onPageChange?.(page - 1)}
              disabled={page <= 1}
              accessibilityRole="button"
              accessibilityLabel="Page precedente"
              className={`px-3 py-1.5 rounded-lg border ${
                page <= 1
                  ? "border-gray-200 bg-gray-100 opacity-50"
                  : "border-gray-300 bg-white hover:bg-gray-50 active:bg-gray-100"
              }`}
            >
              <Text className={`text-sm font-medium ${page <= 1 ? "text-gray-400" : "text-gray-700"}`}>
                Precedent
              </Text>
            </Pressable>

            <Pressable
              onPress={() => onPageChange?.(page + 1)}
              disabled={page >= totalPages}
              accessibilityRole="button"
              accessibilityLabel="Page suivante"
              className={`px-3 py-1.5 rounded-lg border ${
                page >= totalPages
                  ? "border-gray-200 bg-gray-100 opacity-50"
                  : "border-gray-300 bg-white hover:bg-gray-50 active:bg-gray-100"
              }`}
            >
              <Text
                className={`text-sm font-medium ${
                  page >= totalPages ? "text-gray-400" : "text-gray-700"
                }`}
              >
                Suivant
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Loading overlay for page transitions */}
      {loading && data.length > 0 && (
        <View className="absolute inset-0 bg-white/60 items-center justify-center">
          <ActivityIndicator size="small" color="#6366F1" />
        </View>
      )}
    </View>
  );
}
