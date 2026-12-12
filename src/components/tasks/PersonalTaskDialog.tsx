import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { secureFetch } from "@/api/apiClient";
import { uploadErrorMessage } from "@/lib/uploadError";
import { AttachmentsSection, type AttachmentItem } from "@/components/tasks/AttachmentsSection";

export interface PersonalTask {
  id: string;
  name: string;
  description?: string | null;
  status: "planning" | "in-progress" | "completed";
  deadline?: string | null;
  linked_projects: { id: string; name: string }[];
  attachments?: AttachmentItem[];
  is_personal: true;
}

interface PersonalTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: PersonalTask | null;
  linkableProjects: { id: string; name: string }[];
  onSaved: (task: PersonalTask) => void;
  onDeleted: (id: string) => void;
}

export function PersonalTaskDialog({
  open,
  onOpenChange,
  task,
  linkableProjects,
  onSaved,
  onDeleted,
}: PersonalTaskDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState("");
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);

  useEffect(() => {
    if (!open) return;
    setName(task?.name ?? "");
    setDescription(task?.description ?? "");
    setDeadline(task?.deadline ?? "");
    setProjectIds(task?.linked_projects.map((p) => p.id) ?? []);
    setAttachments(task?.attachments ?? []);
  }, [open, task]);

  // Files and links are saved as soon as they're added (the task must exist first).
  const attachmentsUrl = task ? `/api/v2/personal-tasks/${task.id}/attachments/` : "";

  const sendAttachment = async (url: string, init: RequestInit, failure: string) => {
    let res: Response;
    try {
      res = await secureFetch(url, init);
    } catch (err) {
      throw new Error(uploadErrorMessage(undefined, err, failure));
    }
    if (!res.ok) throw new Error(uploadErrorMessage(res.status, undefined, failure));
    return res;
  };

  const updateAttachments = (next: AttachmentItem[]) => {
    setAttachments(next);
    if (task) onSaved({ ...task, attachments: next });
  };

  const addAttachmentLink = async (url: string) => {
    const res = await sendAttachment(attachmentsUrl, { method: "POST", body: JSON.stringify({ url }) }, "Couldn't add that link.");
    updateAttachments([(await res.json()) as AttachmentItem, ...attachments]);
  };

  const addAttachmentFile = async (file: File) => {
    const body = new FormData();
    body.append("file", file);
    const res = await sendAttachment(attachmentsUrl, { method: "POST", body }, "Couldn't upload that file.");
    updateAttachments([(await res.json()) as AttachmentItem, ...attachments]);
  };

  const removeAttachment = async (id: string) => {
    await sendAttachment(`${attachmentsUrl}${id}/`, { method: "DELETE" }, "Couldn't remove that attachment.");
    updateAttachments(attachments.filter((a) => a.id !== id));
  };

  const toggleProject = (id: string) =>
    setProjectIds((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));

  const save = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      const res = await secureFetch(
        task ? `/api/v2/personal-tasks/${task.id}/` : "/api/v2/personal-tasks/",
        {
          method: task ? "PATCH" : "POST",
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim() || null,
            deadline: deadline || null,
            linked_project_ids: projectIds,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.detail || "Couldn't save the task. Please try again.");
        return;
      }
      onSaved(data as PersonalTask);
      onOpenChange(false);
    } catch {
      toast.error("Couldn't save the task. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!task || saving) return;
    setSaving(true);
    try {
      const res = await secureFetch(`/api/v2/personal-tasks/${task.id}/`, { method: "DELETE" });
      if (!res.ok) {
        toast.error("Couldn't delete the task. Please try again.");
        return;
      }
      onDeleted(task.id);
      onOpenChange(false);
    } catch {
      toast.error("Couldn't delete the task. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Phones: inset from the screen edges and never taller than the screen. The title and the
          Save/Delete row stay put while the fields between them scroll. */}
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md flex-col gap-4 rounded-2xl p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle>{task ? "Edit personal task" : "Add a task"}</DialogTitle>
        </DialogHeader>

        <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1 pb-1">
          <div className="space-y-1.5">
            <Label htmlFor="personal-task-name">Task</Label>
            <Input
              id="personal-task-name"
              autoFocus
              value={name}
              placeholder="What do you need to get done?"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") save(); }}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="personal-task-description">Notes (optional)</Label>
            <Textarea
              id="personal-task-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="personal-task-deadline">Due date (optional)</Label>
            <Input
              id="personal-task-deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>

          {linkableProjects.length > 0 && (
            <div className="space-y-1.5">
              <Label>Link to projects (optional)</Label>
              <div className="max-h-36 space-y-2 overflow-y-auto rounded-md border border-border p-3">
                {linkableProjects.map((p) => (
                  <label key={p.id} className="flex min-w-0 cursor-pointer items-center gap-2 text-sm">
                    <Checkbox
                      className="shrink-0"
                      checked={projectIds.includes(p.id)}
                      onCheckedChange={() => toggleProject(p.id)}
                    />
                    <span className="min-w-0 truncate">{p.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {task ? (
            <AttachmentsSection
              attachments={attachments}
              onAddLink={addAttachmentLink}
              onAddFile={addAttachmentFile}
              onRemove={removeAttachment}
              hint="Only you can see these."
            />
          ) : (
            <p className="text-xs text-muted-foreground">Add the task first, then reopen it to attach files and links.</p>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          {task ? (
            <Button variant="ghost" className="text-destructive" onClick={remove} disabled={saving}>
              Delete
            </Button>
          ) : (
            <span />
          )}
          <Button onClick={save} disabled={saving || !name.trim()}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {task ? "Save" : "Add task"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
