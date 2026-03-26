import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Image,
  TextInput,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import type { VerificationsRow, UsersRow, ProfilesRow } from "@voir-ensemble/shared";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface VerificationItem {
  verification: VerificationsRow;
  user: UsersRow;
  profile: ProfilesRow | null;
}

export interface VerificationQueueProps {
  items: VerificationItem[];
  loading: boolean;
  /** Called when admin approves a single verification. */
  onApprove: (verificationId: string, notes: string) => Promise<void>;
  /** Called when admin rejects a single verification. */
  onReject: (verificationId: string, reason: string) => Promise<void>;
  /** Called for batch approve of selected items. */
  onBatchApprove?: (verificationIds: string[]) => Promise<void>;
  /** Called for batch reject of selected items. */
  onBatchReject?: (verificationIds: string[], reason: string) => Promise<void>;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; text: string }> = {
    pending:  { bg: "bg-amber-100",  text: "text-amber-700" },
    approved: { bg: "bg-green-100",  text: "text-green-700" },
    rejected: { bg: "bg-red-100",    text: "text-red-700" },
    expired:  { bg: "bg-gray-100",   text: "text-gray-600" },
  };
  const s = styles[status] ?? styles.pending!;

  return (
    <View className={`${s.bg} px-2.5 py-1 rounded-full`} accessibilityRole="text">
      <Text className={`${s.text} text-xs font-semibold capitalize`}>{status}</Text>
    </View>
  );
}

function DocumentPreview({ url, label }: { url: string | null; label: string }) {
  if (!url) {
    return (
      <View className="w-40 h-28 bg-gray-100 rounded-xl items-center justify-center border border-dashed border-gray-300">
        <Text className="text-gray-400 text-xs text-center">{label}{"\n"}non fourni</Text>
      </View>
    );
  }

  return (
    <View className="w-40 h-28 rounded-xl overflow-hidden border border-gray-200">
      <Image
        source={{ uri: url }}
        className="w-full h-full"
        resizeMode="cover"
        accessibilityLabel={label}
      />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Single verification card
// ---------------------------------------------------------------------------

function VerificationCard({
  item,
  selected,
  onToggleSelect,
  onApprove,
  onReject,
}: {
  item: VerificationItem;
  selected: boolean;
  onToggleSelect: () => void;
  onApprove: (verificationId: string, notes: string) => Promise<void>;
  onReject: (verificationId: string, reason: string) => Promise<void>;
}) {
  const [notes, setNotes] = useState("");
  const [processing, setProcessing] = useState(false);
  const { verification, user, profile } = item;

  const handleApprove = useCallback(async () => {
    setProcessing(true);
    try {
      await onApprove(verification.id, notes);
    } finally {
      setProcessing(false);
    }
  }, [verification.id, notes, onApprove]);

  const handleReject = useCallback(async () => {
    if (!notes.trim()) {
      // Reason required for rejection
      return;
    }
    setProcessing(true);
    try {
      await onReject(verification.id, notes);
    } finally {
      setProcessing(false);
    }
  }, [verification.id, notes, onReject]);

  return (
    <View
      className={`bg-white rounded-2xl border p-5 mb-4 ${
        selected ? "border-indigo-400 bg-indigo-50/30" : "border-gray-200"
      }`}
      accessible
      accessibilityRole="article"
      accessibilityLabel={`Verification de ${profile?.display_name ?? user.email}`}
    >
      {/* Header row */}
      <View className="flex-row items-center justify-between mb-4">
        <View className="flex-row items-center gap-3">
          {/* Batch selection checkbox */}
          <Pressable
            onPress={onToggleSelect}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
            accessibilityLabel="Selectionner pour traitement par lots"
            className={`w-5 h-5 rounded border-2 items-center justify-center ${
              selected ? "bg-indigo-600 border-indigo-600" : "border-gray-300"
            }`}
          >
            {selected && <Text className="text-white text-xs font-bold">{"\u2713"}</Text>}
          </Pressable>

          {/* User info */}
          <View className="flex-row items-center gap-2">
            {profile?.photo_url ? (
              <Image
                source={{ uri: profile.photo_url }}
                className="w-10 h-10 rounded-full"
                accessibilityLabel={`Photo de ${profile.display_name}`}
              />
            ) : (
              <View className="w-10 h-10 rounded-full bg-gray-200 items-center justify-center">
                <Text className="text-gray-500 font-bold">
                  {(profile?.display_name ?? user.email).charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View>
              <Text className="text-sm font-semibold text-gray-900">
                {profile?.display_name ?? "Sans nom"}
              </Text>
              <Text className="text-xs text-gray-500">{user.email}</Text>
            </View>
          </View>
        </View>

        <View className="flex-row items-center gap-2">
          <StatusBadge status={verification.status} />
          <Text className="text-xs text-gray-400">
            {verification.type === "liveness" ? "Liveness" : "Document ID"}
          </Text>
        </View>
      </View>

      {/* Documents side by side */}
      <View className="flex-row gap-4 mb-4">
        <View>
          <Text className="text-xs font-medium text-gray-500 mb-1.5">Document d'identite</Text>
          <DocumentPreview url={verification.document_url} label="Document d'identite" />
        </View>
        <View>
          <Text className="text-xs font-medium text-gray-500 mb-1.5">Selfie de verification</Text>
          <DocumentPreview url={verification.selfie_url} label="Selfie de verification" />
        </View>

        {/* Liveness result */}
        <View className="justify-center">
          <Text className="text-xs font-medium text-gray-500 mb-1.5">Resultat liveness</Text>
          <View className={`px-3 py-2 rounded-lg ${
            verification.type === "liveness"
              ? "bg-green-100"
              : "bg-gray-100"
          }`}>
            <Text className={`text-sm font-semibold ${
              verification.type === "liveness"
                ? "text-green-700"
                : "text-gray-500"
            }`}>
              {verification.type === "liveness" ? "Verifie" : "Non applicable"}
            </Text>
          </View>

          <Text className="text-xs text-gray-400 mt-2">
            Soumis le {new Date(verification.created_at).toLocaleDateString("fr-FR")}
          </Text>
        </View>
      </View>

      {/* Notes input + actions */}
      <View className="border-t border-gray-100 pt-4">
        <Text className="text-xs font-medium text-gray-500 mb-1.5">
          Notes administrateur (requis pour refus)
        </Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Ajouter des notes ou un motif de refus..."
          placeholderTextColor="#9CA3AF"
          multiline
          numberOfLines={2}
          accessibilityLabel="Notes de l'administrateur"
          className="border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 bg-gray-50 mb-3 min-h-[60px]"
          style={{ textAlignVertical: "top" }}
        />

        <View className="flex-row gap-3">
          <Pressable
            onPress={handleApprove}
            disabled={processing}
            accessibilityRole="button"
            accessibilityLabel="Approuver cette verification"
            className="flex-1 bg-green-600 hover:bg-green-700 active:bg-green-800 rounded-xl py-2.5 items-center disabled:opacity-50"
          >
            {processing ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text className="text-white text-sm font-semibold">Approuver</Text>
            )}
          </Pressable>

          <Pressable
            onPress={handleReject}
            disabled={processing || !notes.trim()}
            accessibilityRole="button"
            accessibilityLabel="Refuser cette verification"
            accessibilityHint="Necessite une raison dans les notes"
            className="flex-1 bg-red-600 hover:bg-red-700 active:bg-red-800 rounded-xl py-2.5 items-center disabled:opacity-50"
          >
            {processing ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text className="text-white text-sm font-semibold">Refuser</Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main queue component
// ---------------------------------------------------------------------------

export function VerificationQueue({
  items,
  loading,
  onApprove,
  onReject,
  onBatchApprove,
  onBatchReject,
}: VerificationQueueProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [batchReason, setBatchReason] = useState("");
  const [batchProcessing, setBatchProcessing] = useState(false);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.verification.id)));
    }
  }, [selectedIds.size, items]);

  const handleBatchApprove = useCallback(async () => {
    if (!onBatchApprove || selectedIds.size === 0) return;
    setBatchProcessing(true);
    try {
      await onBatchApprove(Array.from(selectedIds));
      setSelectedIds(new Set());
    } finally {
      setBatchProcessing(false);
    }
  }, [onBatchApprove, selectedIds]);

  const handleBatchReject = useCallback(async () => {
    if (!onBatchReject || selectedIds.size === 0 || !batchReason.trim()) return;
    setBatchProcessing(true);
    try {
      await onBatchReject(Array.from(selectedIds), batchReason);
      setSelectedIds(new Set());
      setBatchReason("");
    } finally {
      setBatchProcessing(false);
    }
  }, [onBatchReject, selectedIds, batchReason]);

  if (loading) {
    return (
      <View className="items-center justify-center py-20">
        <ActivityIndicator size="large" color="#6366F1" />
        <Text className="text-gray-400 mt-3 text-sm">Chargement des verifications...</Text>
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View className="items-center justify-center py-20 px-4">
        <Text className="text-4xl mb-3" accessibilityElementsHidden>
          {"\u2705"}
        </Text>
        <Text className="text-gray-500 text-center text-base font-medium">
          Aucune verification en attente
        </Text>
        <Text className="text-gray-400 text-center text-sm mt-1">
          Toutes les verifications ont ete traitees.
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-1">
      {/* Batch actions toolbar */}
      {(onBatchApprove || onBatchReject) && (
        <View className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
          <View className="flex-row items-center justify-between mb-3">
            <Pressable
              onPress={toggleSelectAll}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selectedIds.size === items.length }}
              accessibilityLabel="Selectionner toutes les verifications"
              className="flex-row items-center gap-2"
            >
              <View
                className={`w-5 h-5 rounded border-2 items-center justify-center ${
                  selectedIds.size === items.length
                    ? "bg-indigo-600 border-indigo-600"
                    : selectedIds.size > 0
                      ? "bg-indigo-200 border-indigo-400"
                      : "border-gray-300"
                }`}
              >
                {selectedIds.size > 0 && (
                  <Text className="text-white text-xs font-bold">{"\u2713"}</Text>
                )}
              </View>
              <Text className="text-sm text-gray-700">
                {selectedIds.size > 0
                  ? `${selectedIds.size} selectionne${selectedIds.size > 1 ? "s" : ""}`
                  : "Tout selectionner"}
              </Text>
            </Pressable>

            {selectedIds.size > 0 && (
              <View className="flex-row gap-2 items-center">
                {onBatchReject && (
                  <TextInput
                    value={batchReason}
                    onChangeText={setBatchReason}
                    placeholder="Motif du refus par lots..."
                    placeholderTextColor="#9CA3AF"
                    accessibilityLabel="Motif de refus par lots"
                    className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-gray-900 w-56"
                  />
                )}

                {onBatchApprove && (
                  <Pressable
                    onPress={handleBatchApprove}
                    disabled={batchProcessing}
                    accessibilityRole="button"
                    accessibilityLabel={`Approuver ${selectedIds.size} verifications`}
                    className="bg-green-600 hover:bg-green-700 rounded-lg px-4 py-1.5 disabled:opacity-50"
                  >
                    <Text className="text-white text-sm font-semibold">
                      Approuver ({selectedIds.size})
                    </Text>
                  </Pressable>
                )}

                {onBatchReject && (
                  <Pressable
                    onPress={handleBatchReject}
                    disabled={batchProcessing || !batchReason.trim()}
                    accessibilityRole="button"
                    accessibilityLabel={`Refuser ${selectedIds.size} verifications`}
                    className="bg-red-600 hover:bg-red-700 rounded-lg px-4 py-1.5 disabled:opacity-50"
                  >
                    <Text className="text-white text-sm font-semibold">
                      Refuser ({selectedIds.size})
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        </View>
      )}

      {/* Verification cards */}
      <ScrollView showsVerticalScrollIndicator={false}>
        {items.map((item) => (
          <VerificationCard
            key={item.verification.id}
            item={item}
            selected={selectedIds.has(item.verification.id)}
            onToggleSelect={() => toggleSelect(item.verification.id)}
            onApprove={onApprove}
            onReject={onReject}
          />
        ))}
      </ScrollView>
    </View>
  );
}
