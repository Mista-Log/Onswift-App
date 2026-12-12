import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { InviteMemberModal } from "@/components/dashboard/InviteMemberModal";
import { useTeam } from "@/contexts/TeamContext";

const MAX_SHOWN = 3;

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

/**
 * The creator's team in the top bar: overlapping avatars (opening the Team page) and a plus that
 * invites someone new. Replaces the Team card that used to sit on the dashboard.
 */
export function TeamQuickAccess() {
  const navigate = useNavigate();
  const { teamMembers } = useTeam();
  const [inviteOpen, setInviteOpen] = useState(false);

  const shown = teamMembers.slice(0, MAX_SHOWN);
  const extra = teamMembers.length - shown.length;

  return (
    // One capsule: the team's avatars, then a purple + and "Add member". Phones skip it (hidden below md).
    <div className="hidden items-center gap-1 rounded-full border border-border bg-muted/50 p-1 md:flex">
      {shown.length > 0 && (
        <button
          type="button"
          onClick={() => navigate("/team")}
          aria-label={`Team: ${teamMembers.length} ${teamMembers.length === 1 ? "member" : "members"}`}
          title="Your team"
          className="flex items-center -space-x-2 rounded-full transition-opacity hover:opacity-85"
        >
          {shown.map((member) => (
            <Avatar key={member.id} className="h-7 w-7 border-2 border-background">
              <AvatarImage src={member.avatar} alt="" />
              <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">
                {initials(member.name)}
              </AvatarFallback>
            </Avatar>
          ))}
          {extra > 0 && (
            <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-muted text-[10px] font-semibold text-muted-foreground">
              +{extra}
            </span>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={() => setInviteOpen(true)}
        className="group flex items-center gap-2 rounded-full pr-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors group-hover:bg-primary/90">
          <Plus className="h-4 w-4" aria-hidden />
        </span>
        Add member
      </button>

      <InviteMemberModal
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onNavigateToTalent={() => navigate("/talent")}
      />
    </div>
  );
}
