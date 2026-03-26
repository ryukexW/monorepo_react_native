import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Switch,
  ActivityIndicator,
  Modal,
} from "react-native";
import {
  SERVICE_CATEGORIES,
  type ServicesRow,
  type ServicesInsert,
  type ServiceCategory,
} from "@voir-ensemble/shared";
import { getAdminSupabase } from "../_layout";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ServiceFormState {
  id?: string;
  label: string;
  category: ServiceCategory;
  description: string;
  icon: string;
}

const EMPTY_FORM: ServiceFormState = {
  label: "",
  category: "transport",
  description: "",
  icon: "",
};

// ---------------------------------------------------------------------------
// Category badge component
// ---------------------------------------------------------------------------

function CategoryBadge({ category }: { category: ServiceCategory }) {
  const info = SERVICE_CATEGORIES.find((c) => c.id === category);

  const colorMap: Record<ServiceCategory, string> = {
    transport: "bg-blue-100 text-blue-700",
    lecture: "bg-amber-100 text-amber-700",
    loisirs: "bg-green-100 text-green-700",
    soutien_social: "bg-pink-100 text-pink-700",
    sport: "bg-purple-100 text-purple-700",
    assistance_numerique: "bg-indigo-100 text-indigo-700",
  };
  const cls = colorMap[category] ?? "bg-gray-100 text-gray-700";

  return (
    <View className={`px-2.5 py-0.5 rounded-full self-start ${cls.split(" ")[0]}`}>
      <Text className={`text-xs font-semibold ${cls.split(" ")[1]}`}>
        {info?.label ?? category}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Service form modal
// ---------------------------------------------------------------------------

function ServiceFormModal({
  visible,
  editMode,
  formState,
  onChangeField,
  onSave,
  onClose,
  saving,
}: {
  visible: boolean;
  editMode: boolean;
  formState: ServiceFormState;
  onChangeField: <K extends keyof ServiceFormState>(
    key: K,
    value: ServiceFormState[K],
  ) => void;
  onSave: () => void;
  onClose: () => void;
  saving: boolean;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        className="flex-1 bg-black/50 items-center justify-center"
        onPress={onClose}
      >
        <Pressable
          className="bg-white rounded-2xl p-6 w-[500px] max-w-[90%]"
          onPress={(e) => e.stopPropagation()}
        >
          <Text className="text-xl font-bold text-gray-900 mb-6">
            {editMode ? "Modifier le service" : "Ajouter un service"}
          </Text>

          {/* Label */}
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-700 mb-1">
              Nom du service *
            </Text>
            <TextInput
              value={formState.label}
              onChangeText={(v) => onChangeField("label", v)}
              placeholder="ex: Accompagnement en transport"
              placeholderTextColor="#9CA3AF"
              accessibilityLabel="Nom du service"
              className="border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 bg-white"
            />
          </View>

          {/* Category */}
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-700 mb-1">
              Categorie *
            </Text>
            <View className="flex-row flex-wrap gap-1.5">
              {SERVICE_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat.id}
                  onPress={() => onChangeField("category", cat.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: formState.category === cat.id }}
                  className={`px-3 py-1.5 rounded-lg border ${
                    formState.category === cat.id
                      ? "border-indigo-500 bg-indigo-50"
                      : "border-gray-200 bg-white"
                  }`}
                >
                  <Text
                    className={`text-xs font-medium ${
                      formState.category === cat.id
                        ? "text-indigo-700"
                        : "text-gray-600"
                    }`}
                  >
                    {cat.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Description */}
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-700 mb-1">
              Description
            </Text>
            <TextInput
              value={formState.description}
              onChangeText={(v) => onChangeField("description", v)}
              placeholder="Description du service..."
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={3}
              accessibilityLabel="Description du service"
              className="border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 bg-white min-h-[80px]"
              style={{ textAlignVertical: "top" }}
            />
          </View>

          {/* Icon */}
          <View className="mb-6">
            <Text className="text-sm font-medium text-gray-700 mb-1">
              Icone (nom Feather Icons)
            </Text>
            <TextInput
              value={formState.icon}
              onChangeText={(v) => onChangeField("icon", v)}
              placeholder="ex: car, book-open, heart..."
              placeholderTextColor="#9CA3AF"
              accessibilityLabel="Icone du service"
              className="border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 bg-white"
            />
          </View>

          {/* Action buttons */}
          <View className="flex-row gap-3 justify-end">
            <Pressable
              onPress={onClose}
              className="bg-gray-100 hover:bg-gray-200 px-4 py-2.5 rounded-xl"
            >
              <Text className="text-gray-700 text-sm font-medium">Annuler</Text>
            </Pressable>
            <Pressable
              onPress={onSave}
              disabled={saving || !formState.label.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 px-6 py-2.5 rounded-xl disabled:opacity-50"
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text className="text-white text-sm font-semibold">
                  {editMode ? "Mettre a jour" : "Creer"}
                </Text>
              )}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Delete confirmation modal
// ---------------------------------------------------------------------------

function DeleteConfirmModal({
  visible,
  serviceName,
  onConfirm,
  onClose,
  deleting,
}: {
  visible: boolean;
  serviceName: string;
  onConfirm: () => void;
  onClose: () => void;
  deleting: boolean;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        className="flex-1 bg-black/50 items-center justify-center"
        onPress={onClose}
      >
        <Pressable
          className="bg-white rounded-2xl p-6 w-[400px] max-w-[90%]"
          onPress={(e) => e.stopPropagation()}
        >
          <Text className="text-xl font-bold text-gray-900 mb-3">
            Supprimer le service
          </Text>
          <Text className="text-sm text-gray-600 mb-6">
            Etes-vous sur de vouloir supprimer le service "{serviceName}" ? Cette action est
            irreversible.
          </Text>
          <View className="flex-row gap-3 justify-end">
            <Pressable
              onPress={onClose}
              className="bg-gray-100 hover:bg-gray-200 px-4 py-2.5 rounded-xl"
            >
              <Text className="text-gray-700 text-sm font-medium">Annuler</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700 px-6 py-2.5 rounded-xl disabled:opacity-50"
            >
              {deleting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text className="text-white text-sm font-semibold">Supprimer</Text>
              )}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function ServicesScreen() {
  const [services, setServices] = useState<ServicesRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [editingService, setEditingService] = useState<ServicesRow | null>(null);
  const [formState, setFormState] = useState<ServiceFormState>({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<ServicesRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  // ---- Fetch services -------------------------------------------------------

  const fetchServices = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = getAdminSupabase();
      const { data, error } = await supabase
        .from("services")
        .select("*")
        .order("category", { ascending: true })
        .order("label", { ascending: true });

      if (error) throw error;
      setServices(data ?? []);
    } catch (err) {
      console.error("Failed to fetch services:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  // ---- Form handlers --------------------------------------------------------

  const openCreateForm = useCallback(() => {
    setEditingService(null);
    setFormState({ ...EMPTY_FORM });
    setShowForm(true);
  }, []);

  const openEditForm = useCallback((service: ServicesRow) => {
    setEditingService(service);
    setFormState({
      id: service.id,
      label: service.label,
      category: service.category,
      description: service.description ?? "",
      icon: service.icon ?? "",
    });
    setShowForm(true);
  }, []);

  const handleChangeField = useCallback(
    <K extends keyof ServiceFormState>(key: K, value: ServiceFormState[K]) => {
      setFormState((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const supabase = getAdminSupabase();

      if (editingService) {
        // Update
        const { error } = await supabase
          .from("services")
          .update({
            label: formState.label.trim(),
            category: formState.category,
            description: formState.description.trim() || null,
            icon: formState.icon.trim() || null,
          })
          .eq("id", editingService.id);

        if (error) throw error;
      } else {
        // Create
        const insert: ServicesInsert = {
          label: formState.label.trim(),
          category: formState.category,
          description: formState.description.trim() || null,
          icon: formState.icon.trim() || null,
        };

        const { error } = await supabase.from("services").insert(insert);
        if (error) throw error;
      }

      setShowForm(false);
      setEditingService(null);
      setFormState({ ...EMPTY_FORM });
      await fetchServices();
    } catch (err) {
      console.error("Failed to save service:", err);
      alert("Erreur lors de la sauvegarde du service.");
    } finally {
      setSaving(false);
    }
  }, [editingService, formState, fetchServices]);

  // ---- Delete handler -------------------------------------------------------

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = getAdminSupabase();
      const { error } = await supabase
        .from("services")
        .delete()
        .eq("id", deleteTarget.id);

      if (error) throw error;

      setDeleteTarget(null);
      await fetchServices();
    } catch (err) {
      console.error("Failed to delete service:", err);
      alert("Erreur lors de la suppression du service.");
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget, fetchServices]);

  // ---- Render ---------------------------------------------------------------

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <ActivityIndicator size="large" color="#6366F1" />
        <Text className="text-gray-400 mt-3">Chargement des services...</Text>
      </View>
    );
  }

  // Group by category
  const grouped = SERVICE_CATEGORIES.map((cat) => ({
    category: cat,
    items: services.filter((s) => s.category === cat.id),
  })).filter((g) => g.items.length > 0);

  return (
    <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
      {/* Page header */}
      <View className="flex-row items-center justify-between mb-6">
        <View>
          <Text className="text-2xl font-bold text-gray-900">Catalogue de services</Text>
          <Text className="text-sm text-gray-500 mt-1">
            Gerez les services disponibles sur la plateforme.
          </Text>
        </View>

        <Pressable
          onPress={openCreateForm}
          accessibilityRole="button"
          accessibilityLabel="Ajouter un nouveau service"
          className="bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-xl px-4 py-2.5 flex-row items-center gap-2"
        >
          <Text className="text-white text-lg" accessibilityElementsHidden>+</Text>
          <Text className="text-white text-sm font-semibold">Ajouter un service</Text>
        </Pressable>
      </View>

      {/* Summary stats */}
      <View className="flex-row gap-3 mb-6">
        <View className="bg-white rounded-xl border border-gray-200 px-4 py-3">
          <Text className="text-sm text-gray-500">Total services</Text>
          <Text className="text-2xl font-bold text-gray-900">{services.length}</Text>
        </View>
        {SERVICE_CATEGORIES.map((cat) => {
          const count = services.filter((s) => s.category === cat.id).length;
          if (count === 0) return null;
          return (
            <View key={cat.id} className="bg-white rounded-xl border border-gray-200 px-4 py-3">
              <Text className="text-sm text-gray-500">{cat.label}</Text>
              <Text className="text-2xl font-bold text-gray-900">{count}</Text>
            </View>
          );
        })}
      </View>

      {/* Services table */}
      <View className="bg-white rounded-2xl border border-gray-200 overflow-hidden mb-6">
        {/* Table header */}
        <View className="flex-row bg-gray-50 border-b border-gray-200 px-4 py-3">
          <Text className="text-xs font-semibold text-gray-500 uppercase w-10">#</Text>
          <Text className="text-xs font-semibold text-gray-500 uppercase flex-1">Nom</Text>
          <Text className="text-xs font-semibold text-gray-500 uppercase w-40">Categorie</Text>
          <Text className="text-xs font-semibold text-gray-500 uppercase flex-1">Description</Text>
          <Text className="text-xs font-semibold text-gray-500 uppercase w-20">Icone</Text>
          <Text className="text-xs font-semibold text-gray-500 uppercase w-28">Actions</Text>
        </View>

        {/* Table rows */}
        {services.length === 0 ? (
          <View className="items-center justify-center py-12">
            <Text className="text-gray-400 text-sm">Aucun service. Ajoutez-en un !</Text>
          </View>
        ) : (
          services.map((service, index) => (
            <View
              key={service.id}
              className={`flex-row items-center px-4 py-3 border-b border-gray-50 ${
                index % 2 === 0 ? "bg-white" : "bg-gray-50/30"
              }`}
            >
              <Text className="text-sm text-gray-400 w-10">{index + 1}</Text>
              <Text className="text-sm font-medium text-gray-900 flex-1" numberOfLines={1}>
                {service.label}
              </Text>
              <View className="w-40">
                <CategoryBadge category={service.category} />
              </View>
              <Text className="text-sm text-gray-600 flex-1" numberOfLines={2}>
                {service.description ?? "-"}
              </Text>
              <Text className="text-sm text-gray-500 w-20 font-mono" numberOfLines={1}>
                {service.icon ?? "-"}
              </Text>
              <View className="flex-row gap-2 w-28">
                <Pressable
                  onPress={() => openEditForm(service)}
                  accessibilityRole="button"
                  accessibilityLabel={`Modifier ${service.label}`}
                  className="bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg"
                >
                  <Text className="text-indigo-700 text-xs font-semibold">Modifier</Text>
                </Pressable>
                <Pressable
                  onPress={() => setDeleteTarget(service)}
                  accessibilityRole="button"
                  accessibilityLabel={`Supprimer ${service.label}`}
                  className="bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg"
                >
                  <Text className="text-red-700 text-xs font-semibold">Suppr.</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Modals */}
      <ServiceFormModal
        visible={showForm}
        editMode={!!editingService}
        formState={formState}
        onChangeField={handleChangeField}
        onSave={handleSave}
        onClose={() => {
          setShowForm(false);
          setEditingService(null);
        }}
        saving={saving}
      />

      <DeleteConfirmModal
        visible={!!deleteTarget}
        serviceName={deleteTarget?.label ?? ""}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
        deleting={deleting}
      />
    </ScrollView>
  );
}
