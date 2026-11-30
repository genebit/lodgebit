"use client";

// Responsive contract: add row (input grows, Add button keeps its width) on one line at every
// size; amenities render as removable Tokens that wrap onto new lines. While an add is saving a
// Skeleton token holds its place at the end; a token being removed is disabled until the server
// answers, and the token list is aria-busy meanwhile.

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Token } from "@astryxdesign/core/Token";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useToast } from "@astryxdesign/core/Toast";
import type { ResidenceAmenity } from "@/types";

interface AmenitiesManagerProps {
  residenceId: string;
  initialAmenities: ResidenceAmenity[];
}

export default function AmenitiesManager({ residenceId, initialAmenities }: AmenitiesManagerProps) {
  const [amenities, setAmenities] = useState<ResidenceAmenity[]>(initialAmenities);
  const [loading, setLoading] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());
  // The amenity waiting for the remove confirmation.
  const [confirming, setConfirming] = useState<ResidenceAmenity | null>(null);
  const showToast = useToast();

  async function handleAdd() {
    const name = inputValue.trim();
    if (!name) return;

    setLoading(true);
    const res = await fetch(`/api/residences/${residenceId}/amenities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setLoading(false);

    if (!res.ok) { showToast({ body: "Failed to add amenity", type: "error" }); return; }
    const added: ResidenceAmenity = await res.json();
    setAmenities((prev) => [...prev, added]);
    setInputValue("");
    showToast({ body: "Amenity added" });
  }

  async function handleDelete(id: string) {
    setRemovingIds((prev) => new Set(prev).add(id));
    const res = await fetch(`/api/residences/${residenceId}/amenities`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amenityId: id }),
    });
    setRemovingIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (!res.ok) { showToast({ body: "Failed to delete amenity", type: "error" }); return; }
    setAmenities((prev) => prev.filter((a) => a.id !== id));
    showToast({ body: "Amenity removed" });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <TextInput
          label="Amenity name"
          isLabelHidden
          width="100%"
          value={inputValue}
          onChange={setInputValue}
          placeholder="e.g. WiFi, Air Conditioning, Pool…"
          enterKeyHint="done"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAdd(); } }}
          containerClassName="min-w-0 flex-1"
        />
        <Button
          type="button"
          label="Add"
          variant="secondary"
          icon={<Plus className="h-4 w-4" />}
          onClick={handleAdd}
          isLoading={loading}
          isDisabled={loading}
          className="shrink-0"
        />
      </div>

      {amenities.length > 0 || loading ? (
        <div className="flex flex-wrap gap-2" aria-busy={loading || removingIds.size > 0 || undefined}>
          {amenities.map((a) => (
            <Token
              key={a.id}
              label={a.name}
              size="lg"
              isDisabled={removingIds.has(a.id)}
              onRemove={() => setConfirming(a)}
            />
          ))}
          {loading && <Skeleton width={112} height={32} radius="rounded" />}
        </div>
      ) : (
        <Text color="secondary">No amenities added yet.</Text>
      )}
      <AlertDialog
        isOpen={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={`Remove "${confirming?.name ?? ""}"?`}
        description="It disappears from this residence's public page. You can add it again later."
        actionLabel="Remove amenity"
        onAction={() => {
          if (confirming) void handleDelete(confirming.id);
          setConfirming(null);
        }}
      />
    </div>
  );
}
