import { RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PageEditorToolbar({ title, dirty, saving, uploading = false, onSave, onDiscard }: {
  title: string; dirty: boolean; saving: boolean; uploading?: boolean;
  onSave: () => void; onDiscard?: () => void;
}) {
  return <div className="tf-editor-toolbar">
    <div className="min-w-0">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <p role="status" className="mt-1 text-xs text-muted-foreground">{saving ? "Saving changes…" : uploading ? "Uploading media…" : dirty ? "Unsaved changes" : "All changes saved"}</p>
    </div>
    <div className="tf-editor-save-actions">
      {onDiscard && <Button variant="outline" onClick={onDiscard} disabled={!dirty || saving}><RotateCcw />Discard</Button>}
      <Button onClick={onSave} disabled={!dirty || saving || uploading}><Save />{saving ? "Saving…" : "Save changes"}</Button>
    </div>
  </div>;
}