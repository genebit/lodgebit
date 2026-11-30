"use client";

// Responsive contract: add row (input grows, Add button keeps its width) on one line at every
// size; inclusions are List rows whose text wraps, each with a visible remove IconButton.
// While an add is saving a Skeleton row holds its place at the end; a row being removed has its
// remove button disabled until the server answers, and the list is aria-busy meanwhile.

import { useState } from "react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Check, Plus, X } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { IconButton } from "@astryxdesign/core/IconButton";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import type { ResidenceInclusion } from "@/types";

interface InclusionsManagerProps {
  residenceId: string;
  initialInclusions: ResidenceInclusion[];
}

export default function InclusionsManager({ residenceId, initialInclusions }: InclusionsManagerProps) {
  const [inclusions, setInclusions] = useState<ResidenceInclusion[]>(initialInclusions);
  const [loading, setLoading] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());
  // The inclusion waiting for the remove confirmation.
  const [confirming, setConfirming] = useState<ResidenceInclusion | null>(null);
  const showToast = useToast();

  async function handleAdd() {
    const description = inputValue.trim();
    if (!description) return;

    setLoading(true);
    const res = await fetch(`/api/residences/${residenceId}/inclusions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description }),
    });
    setLoading(false);

    if (!res.ok) { showToast({ body: "Failed to add inclusion", type: "error" }); return; }
    const added: ResidenceInclusion = await res.json();
    setInclusions((prev) => [...prev, added]);
    setInputValue("");
    showToast({ body: "Inclusion added" });
  }

  async function handleDelete(id: string) {
    setRemovingIds((prev) => new Set(prev).add(id));
    const res = await fetch(`/api/residences/${residenceId}/inclusions`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inclusionId: id }),
    });
    setRemovingIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (!res.ok) { showToast({ body: "Failed to delete inclusion", type: "error" }); return; }
    setInclusions((prev) => prev.filter((i) => i.id !== id));
    showToast({ body: "Inclusion removed" });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <TextInput
          label="Inclusion description"
          isLabelHidden
          width="100%"
          value={inputValue}
          onChange={setInputValue}
          placeholder="e.g. Free parking, Bedsheets provided…"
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

      {inclusions.length > 0 || loading ? (
        <div aria-busy={loading || removingIds.size > 0 || undefined}>
          <List hasDividers edge="flush" density="compact">
            {inclusions.map((item) => (
              <ListItem
                key={item.id}
                label={<Text textWrap="pretty">{item.description}</Text>}
                startContent={<Check className="h-4 w-4 text-muted-foreground" aria-hidden />}
                endContent={
                  <IconButton
                    size="sm"
                    variant="ghost"
                    label={`Remove ${item.description}`}
                    tooltip="Remove"
                    icon={<X className="h-4 w-4" />}
                    onClick={() => setConfirming(item)}
                    isLoading={removingIds.has(item.id)}
                  />
                }
              />
            ))}
            {loading && (
              <ListItem
                label={<Skeleton width="60%" height={16} />}
                startContent={<Skeleton width={16} height={16} radius={1} />}
              />
            )}
          </List>
        </div>
      ) : (
        <Text color="secondary">No inclusions added yet.</Text>
      )}
      <AlertDialog
        isOpen={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title="Remove this inclusion?"
        description={`"${confirming?.description ?? ""}" disappears from this residence's public page. You can add it again later.`}
        actionLabel="Remove inclusion"
        onAction={() => {
          if (confirming) void handleDelete(confirming.id);
          setConfirming(null);
        }}
      />
    </div>
  );
}
