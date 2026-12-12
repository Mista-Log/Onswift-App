import { AlertTriangle, LogIn, Loader2, WifiOff } from "lucide-react";
import { retryFailed, useSyncStatus } from "@/lib/syncQueue";

const changes = (n: number) => `${n} change${n === 1 ? "" : "s"}`;

/**
 * Shows when task changes are still being saved, or when the device is offline (changes made
 * offline are stored on the device and sent automatically once the connection returns). Also shows
 * when a sign-in is needed before they can be sent, and offers Retry for changes the server kept
 * failing on. Renders nothing when everything is saved and online.
 */
export function SyncStatusPill() {
  const { pending, syncing, online, failed, authRequired } = useSyncStatus();

  if (online && pending === 0) return null;

  const pill =
    "flex max-w-[11rem] items-center gap-1.5 rounded-full border border-border/60 bg-secondary/60 px-2.5 py-1 text-xs text-muted-foreground sm:max-w-none";

  if (online && authRequired && pending > 0) {
    const label = `Sign in to save ${changes(pending)}`;
    return (
      <a role="status" aria-live="polite" href="/login" title={label} className={`${pill} hover:text-foreground`}>
        <LogIn className="h-3.5 w-3.5 flex-shrink-0 text-warning" />
        <span className="hidden truncate sm:inline">{label}</span>
        <span className="sm:hidden">{pending}</span>
      </a>
    );
  }

  if (online && failed > 0) {
    const label = `${changes(failed)} not saved`;
    return (
      <div role="status" aria-live="polite" title={label} className={pill}>
        <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 text-destructive" />
        <span className="hidden truncate sm:inline">{label}</span>
        <span className="sm:hidden">{failed}</span>
        <button
          type="button"
          onClick={retryFailed}
          className="font-medium text-primary hover:underline"
        >
          Retry
        </button>
      </div>
    );
  }

  const offline = !online;
  const label = offline
    ? pending > 0
      ? `Offline · ${changes(pending)} saved on this device`
      : "Offline"
    : syncing || pending > 0
    ? "Saving…"
    : "";

  return (
    <div role="status" aria-live="polite" title={label} className={pill}>
      {offline ? (
        <WifiOff className="h-3.5 w-3.5 flex-shrink-0 text-warning" />
      ) : (
        <Loader2 className="h-3.5 w-3.5 flex-shrink-0 animate-spin text-primary" />
      )}
      <span className="hidden truncate sm:inline">{label}</span>
      {pending > 0 && <span className="sm:hidden">{pending}</span>}
    </div>
  );
}
