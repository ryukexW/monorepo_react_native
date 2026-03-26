import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import type {
  ReportsRow,
  ReportStatus,
  UsersRow,
  ProfilesRow,
} from "@voir-ensemble/shared";
import { getAdminSupabase } from "../_layout";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ReportWithUsers extends ReportsRow {
  reporter_name: string | null;
  reporter_email: string;
  reported_name: string | null;
  reported_email: string;
}

type StatusFilter = "all" | ReportStatus;

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const styles: Record<ReportStatus, { bg: string; text: string; label: string }> = {
    pending:   { bg: "bg-amber-100",   text: "text-amber-700",  label: "En attente" },
    reviewing: { bg: "bg-blue-100",    text: "text-blue-700",   label: "En revue" },
    resolved:  { bg: "bg-green-100",   text: "text-green-700",  label: "Resolu" },
    dismissed: { bg: "bg-gray-100",    text: "text-gray-600",   label: "Rejete" },
  };
  const s = styles[status] ?? styles.pending;
  return (
    <View className={`${s.bg} px-2.5 py-0.5 rounded-full self-start`}>
      <Text className={`${s.text} text-xs font-semibold`}>{s.label}</Text>
    </View>
  );
}

const REASON_LABELS: Record<string, string> = {
  harassment: "Harcelement",
  inappropriate_behavior: "Comportement inapproprie",
  no_show: "Absence",
  fraud: "Fraude",
  safety_concern: "Probleme de securite",
  other: "Autre",
};

function ReasonBadge({ reason }: { reason: string }) {
  return (
    <View className="bg-gray-100 px-2 py-0.5 rounded-full self-start">
      <Text className="text-gray-700 text-xs font-medium">
        {REASON_LABELS[reason] ?? reason}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Report detail expandable card
// ---------------------------------------------------------------------------

function ReportCard({
  report,
  onAction,
  actionLoading,
}: {
  report: ReportWithUsers;
  onAction: (reportId: string, action: "warn" | "suspend" | "ban" | "dismiss", notes: string) => Promise<void>;
  actionLoading: boolean;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [notes, setNotes] = useState(report.admin_notes ?? "");
  const [processing, setProcessing] = useState(false);

  const handleAction = useCallback(
    async (action: "warn" | "suspend" | "ban" | "dismiss") => {
      setProcessing(true);
      try {
        await onAction(report.id, action, notes);
      } finally {
        setProcessing(false);
      }
    },
    [report.id, notes, onAction],
  );

  const isPending = report.status === "pending" || report.status === "reviewing";

  return (
    <View
      className={`bg-white rounded-2xl border mb-3 overflow-hidden ${
        report.status === "pending" ? "border-amber-200" : "border-gray-200"
      }`}
    >
      {/* Summary row */}
      <Pressable
        onPress={() => setExpanded(!expanded)}
        accessibilityRole="button"
        accessibilityLabel={`Signalement de ${report.reporter_name ?? report.reporter_email} contre ${report.reported_name ?? report.reported_email}`}
        accessibilityHint={expanded ? "Replier les details" : "Afficher les details"}
        className="flex-row items-center px-5 py-4 hover:bg-gray-50"
      >
        <View className="flex-1 flex-row items-center gap-3">
          {/* Expand arrow */}
          <Text className="text-gray-400 text-sm">
            {expanded ? "\u25BC" : "\u25B6"}
          </Text>

          {/* Reporter */}
          <View className="min-w-[140px]">
            <Text className="text-xs text-gray-400">Rapporteur</Text>
            <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
              {report.reporter_name ?? "Sans nom"}
            </Text>
          </View>

          {/* Arrow */}
          <Text className="text-gray-300 mx-1">{"\u2192"}</Text>

          {/* Reported */}
          <View className="min-w-[140px]">
            <Text className="text-xs text-gray-400">Signale</Text>
            <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
              {report.reported_name ?? "Sans nom"}
            </Text>
          </View>

          {/* Reason */}
          <View className="min-w-[160px]">
            <ReasonBadge reason={report.reason_category} />
          </View>

          {/* Mission link */}
          <View className="min-w-[90px]">
            {report.mission_id ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  router.push(`/missions/${report.mission_id}` as never);
                }}
                accessibilityRole="link"
                accessibilityLabel="Voir la mission liee"
                className="bg-indigo-50 px-2 py-0.5 rounded self-start"
              >
                <Text className="text-indigo-700 text-xs font-medium">
                  Mission {report.mission_id.slice(0, 6)}...
                </Text>
              </Pressable>
            ) : (
              <Text className="text-xs text-gray-400">Pas de mission</Text>
            )}
          </View>
        </View>

        {/* Status + date */}
        <View className="items-end gap-1">
          <ReportStatusBadge status={report.status} />
          <Text className="text-xs text-gray-400">
            {new Date(report.created_at).toLocaleDateString("fr-FR")}
          </Text>
        </View>
      </Pressable>

      {/* Expanded details */}
      {expanded && (
        <View className="px-5 pb-5 border-t border-gray-100">
          {/* Full description */}
          <View className="mt-4 mb-4">
            <Text className="text-xs font-medium text-gray-500 mb-1">Description du signalement</Text>
            <View className="bg-gray-50 rounded-xl p-4">
              <Text className="text-sm text-gray-800 leading-relaxed">{report.description}</Text>
            </View>
          </View>

          {/* User profiles side by side */}
          <View className="flex-row gap-4 mb-4">
            <View className="flex-1 bg-gray-50 rounded-xl p-4">
              <Text className="text-xs font-medium text-gray-500 mb-2">Profil du rapporteur</Text>
              <Text className="text-sm font-semibold text-gray-900">
                {report.reporter_name ?? "Sans nom"}
              </Text>
              <Text className="text-xs text-gray-500">{report.reporter_email}</Text>
              <Pressable
                onPress={() => router.push(`/users/${report.reporter_id}` as never)}
                className="mt-2 bg-indigo-50 hover:bg-indigo-100 px-3 py-1 rounded-lg self-start"
              >
                <Text className="text-indigo-700 text-xs font-semibold">Voir le profil</Text>
              </Pressable>
            </View>

            <View className="flex-1 bg-red-50 rounded-xl p-4">
              <Text className="text-xs font-medium text-gray-500 mb-2">Profil du signale</Text>
              <Text className="text-sm font-semibold text-gray-900">
                {report.reported_name ?? "Sans nom"}
              </Text>
              <Text className="text-xs text-gray-500">{report.reported_email}</Text>
              <Pressable
                onPress={() => router.push(`/users/${report.reported_user_id}` as never)}
                className="mt-2 bg-indigo-50 hover:bg-indigo-100 px-3 py-1 rounded-lg self-start"
              >
                <Text className="text-indigo-700 text-xs font-semibold">Voir le profil</Text>
              </Pressable>
            </View>
          </View>

          {/* Admin notes + actions */}
          {isPending && (
            <View className="border-t border-gray-100 pt-4">
              <Text className="text-xs font-medium text-gray-500 mb-1">Notes administrateur</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Ajouter des notes pour cette decision..."
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={2}
                accessibilityLabel="Notes administrateur"
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 bg-gray-50 mb-4 min-h-[60px]"
                style={{ textAlignVertical: "top" }}
              />

              <View className="flex-row gap-2">
                {/* Warn */}
                <Pressable
                  onPress={() => handleAction("warn")}
                  disabled={processing || actionLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Avertir l'utilisateur signale"
                  className="bg-amber-500 hover:bg-amber-600 rounded-xl px-4 py-2 disabled:opacity-50"
                >
                  {processing ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text className="text-white text-xs font-semibold">Avertir</Text>
                  )}
                </Pressable>

                {/* Suspend */}
                <Pressable
                  onPress={() => handleAction("suspend")}
                  disabled={processing || actionLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Suspendre l'utilisateur signale"
                  className="bg-orange-600 hover:bg-orange-700 rounded-xl px-4 py-2 disabled:opacity-50"
                >
                  {processing ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text className="text-white text-xs font-semibold">Suspendre</Text>
                  )}
                </Pressable>

                {/* Ban */}
                <Pressable
                  onPress={() => handleAction("ban")}
                  disabled={processing || actionLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Bannir l'utilisateur signale"
                  className="bg-red-600 hover:bg-red-700 rounded-xl px-4 py-2 disabled:opacity-50"
                >
                  {processing ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text className="text-white text-xs font-semibold">Bannir</Text>
                  )}
                </Pressable>

                {/* Dismiss */}
                <Pressable
                  onPress={() => handleAction("dismiss")}
                  disabled={processing || actionLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Rejeter ce signalement"
                  className="bg-gray-200 hover:bg-gray-300 rounded-xl px-4 py-2 disabled:opacity-50 ml-auto"
                >
                  {processing ? (
                    <ActivityIndicator size="small" color="#666" />
                  ) : (
                    <Text className="text-gray-700 text-xs font-semibold">Rejeter</Text>
                  )}
                </Pressable>
              </View>
            </View>
          )}

          {/* Resolved state */}
          {!isPending && (
            <View className="bg-gray-50 rounded-xl p-4 mt-2">
              <Text className="text-sm text-gray-500">
                Ce signalement a ete traite ({report.status}).
              </Text>
              {report.admin_notes && (
                <Text className="text-sm text-gray-700 mt-1">
                  Notes: {report.admin_notes}
                </Text>
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function ReportsScreen() {
  const [reports, setReports] = useState<ReportWithUsers[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [actionLoading, setActionLoading] = useState(false);

  // ---- Fetch reports --------------------------------------------------------

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = getAdminSupabase();

      let query = supabase
        .from("reports")
        .select(
          `
          *,
          reporter:users!reports_reporter_id_fkey(email, profiles(display_name)),
          reported:users!reports_reported_user_id_fkey(email, profiles(display_name))
          `,
        )
        .order("created_at", { ascending: false });

      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter);
      }

      const { data, error } = await query;

      if (error) throw error;

      const mapped: ReportWithUsers[] = (data ?? []).map((r: any) => ({
        ...r,
        reporter_name:
          r.reporter?.profiles?.[0]?.display_name ??
          r.reporter?.profiles?.display_name ??
          null,
        reporter_email: r.reporter?.email ?? "",
        reported_name:
          r.reported?.profiles?.[0]?.display_name ??
          r.reported?.profiles?.display_name ??
          null,
        reported_email: r.reported?.email ?? "",
      }));

      setReports(mapped);
    } catch (err) {
      console.error("Failed to fetch reports:", err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  // ---- Report actions -------------------------------------------------------

  const handleReportAction = useCallback(
    async (
      reportId: string,
      action: "warn" | "suspend" | "ban" | "dismiss",
      notes: string,
    ) => {
      setActionLoading(true);
      try {
        const supabase = getAdminSupabase();
        const report = reports.find((r) => r.id === reportId);
        if (!report) return;

        // Determine new report status
        const newStatus: ReportStatus = action === "dismiss" ? "dismissed" : "resolved";

        // Update report
        await supabase
          .from("reports")
          .update({
            status: newStatus,
            admin_notes: notes || `Action: ${action}`,
          })
          .eq("id", reportId);

        // Apply user action
        if (action === "warn") {
          // Create a notification to warn the user
          await supabase.from("notifications").insert({
            user_id: report.reported_user_id,
            type: "report_update",
            title: "Avertissement",
            body: "Vous avez recu un avertissement suite a un signalement. Veuillez respecter les regles de la communaute.",
            data: { report_id: reportId },
          });
        } else if (action === "suspend") {
          await supabase
            .from("users")
            .update({ status: "suspended" })
            .eq("id", report.reported_user_id);

          await supabase.from("notifications").insert({
            user_id: report.reported_user_id,
            type: "report_update",
            title: "Compte suspendu",
            body: "Votre compte a ete suspendu suite a un signalement.",
            data: { report_id: reportId },
          });
        } else if (action === "ban") {
          await supabase
            .from("users")
            .update({ status: "suspended" })
            .eq("id", report.reported_user_id);

          await supabase.from("notifications").insert({
            user_id: report.reported_user_id,
            type: "report_update",
            title: "Compte banni",
            body: "Votre compte a ete definitivement suspendu suite a un signalement grave.",
            data: { report_id: reportId },
          });
        }

        // Notify reporter
        await supabase.from("notifications").insert({
          user_id: report.reporter_id,
          type: "report_update",
          title: "Signalement traite",
          body:
            action === "dismiss"
              ? "Votre signalement a ete examine et rejete."
              : "Votre signalement a ete examine et des mesures ont ete prises.",
          data: { report_id: reportId },
        });

        await fetchReports();
      } catch (err) {
        console.error("Report action failed:", err);
        alert("Erreur lors du traitement du signalement.");
      } finally {
        setActionLoading(false);
      }
    },
    [reports, fetchReports],
  );

  // ---- Render ---------------------------------------------------------------

  const pendingCount = reports.filter(
    (r) => r.status === "pending" || r.status === "reviewing",
  ).length;

  return (
    <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
      {/* Page header */}
      <View className="flex-row items-center justify-between mb-6">
        <View>
          <Text className="text-2xl font-bold text-gray-900">Signalements</Text>
          <Text className="text-sm text-gray-500 mt-1">
            File de moderation des signalements utilisateurs.
          </Text>
        </View>

        {pendingCount > 0 && (
          <View className="bg-red-50 border border-red-200 rounded-xl px-4 py-2">
            <Text className="text-red-700 text-sm font-semibold">
              {pendingCount} signalement{pendingCount > 1 ? "s" : ""} en attente
            </Text>
          </View>
        )}
      </View>

      {/* Filter chips */}
      <View className="mb-4">
        <Text className="text-xs font-medium text-gray-500 mb-1.5">Filtrer par statut</Text>
        <View className="flex-row gap-1.5">
          {(
            [
              { value: "all" as const, label: "Tous" },
              { value: "pending" as const, label: "En attente" },
              { value: "reviewing" as const, label: "En revue" },
              { value: "resolved" as const, label: "Resolus" },
              { value: "dismissed" as const, label: "Rejetes" },
            ] as const
          ).map((filter) => {
            const isActive = statusFilter === filter.value;
            const count =
              filter.value === "all"
                ? reports.length
                : reports.filter((r) => r.status === filter.value).length;

            return (
              <Pressable
                key={filter.value}
                onPress={() => setStatusFilter(filter.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isActive }}
                className={`px-3 py-1.5 rounded-lg border ${
                  isActive
                    ? "border-indigo-500 bg-indigo-50"
                    : "border-gray-200 bg-white hover:bg-gray-50"
                }`}
              >
                <Text
                  className={`text-xs font-medium ${
                    isActive ? "text-indigo-700" : "text-gray-600"
                  }`}
                >
                  {filter.label} ({count})
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Loading */}
      {loading ? (
        <View className="items-center justify-center py-20">
          <ActivityIndicator size="large" color="#6366F1" />
          <Text className="text-gray-400 mt-3">Chargement des signalements...</Text>
        </View>
      ) : reports.length === 0 ? (
        <View className="items-center justify-center py-20">
          <Text className="text-4xl mb-3" accessibilityElementsHidden>
            {"\u2705"}
          </Text>
          <Text className="text-gray-500 text-base font-medium">
            Aucun signalement{statusFilter !== "all" ? " dans cette categorie" : ""}.
          </Text>
        </View>
      ) : (
        /* Report cards */
        <View>
          {reports.map((report) => (
            <ReportCard
              key={report.id}
              report={report}
              onAction={handleReportAction}
              actionLoading={actionLoading}
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
}
