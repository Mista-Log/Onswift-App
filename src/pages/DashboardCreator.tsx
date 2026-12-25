import { useRef, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { ListSkeleton } from "@/components/ui/skeletons";
import { ProjectCard } from "@/components/dashboard/ProjectCard";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useProjects } from "@/contexts/ProjectContext";
import { QuickToDo } from "@/components/tasks/QuickToDo";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const SLIDES = ["Active Projects", "Quick To-Dos"] as const;

export default function DashboardCreator() {
  const navigate = useNavigate();
  const { projects: allProjects, isLoading: isLoadingProjects, deleteProject } = useProjects();

  // The heading is just the day of the week, in the viewer's own time zone ("Monday").
  const today = new Date().toLocaleDateString("en-US", { weekday: "long" });

  // Phone slides: which one is showing follows the swipe; a dot scrolls to its slide.
  const trackRef = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);

  const onSlidesScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const nearest = Array.from(track.children).reduce(
      (best, child, i) =>
        Math.abs((child as HTMLElement).offsetLeft - track.scrollLeft) <
        Math.abs((track.children[best] as HTMLElement).offsetLeft - track.scrollLeft)
          ? i
          : best,
      0
    );
    setSlide(nearest);
  };

  const goToSlide = (i: number) => {
    setSlide(i);
    const track = trackRef.current;
    const child = track?.children[i] as HTMLElement | undefined;
    if (!track || !child) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo?.({ left: child.offsetLeft, behavior: reduce ? "auto" : "smooth" });
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await deleteProject(projectId);
      toast.success("Project deleted successfully");
    } catch (error) {
      toast.error("Failed to delete project");
    }
  };


  const projects = allProjects
    .filter((p) => p.status !== "completed")
    .sort((a, b) => {
      const pa = a.task_count ? a.completed_tasks / a.task_count : 0;
      const pb = b.task_count ? b.completed_tasks / b.task_count : 0;
      if (pb !== pa) return pb - pa;
      const da = a.due_date ? new Date(a.due_date).getTime() : Infinity;
      const db = b.due_date ? new Date(b.due_date).getTime() : Infinity;
      return da - db;
    })
    .slice(0, 3);

  return (
    <MainLayout>
      <div className="animate-fade-in space-y-8">
        {/* Welcome Header */}
        <div>
          <h2 className="text-muted-foreground mt-1">{today}</h2>
          <h2 className="text-3xl font-bold text-foreground">Season's Greetings</h2>
          {/* <p className="text-muted-foreground mt-1">Your work at a glance.</p> */}

        </div>

        {/* The team lives in the top bar now (avatars + invite), so projects and tasks get the full width.
            Phones: Active Projects and Quick To-Dos share one spot as two slides; swipe left for the to-dos,
            dots underneath. From md up they simply stack. */}
        <div>
          <div
            ref={trackRef}
            onScroll={onSlidesScroll}
            className="relative flex min-w-0 snap-x snap-mandatory items-stretch gap-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:block md:space-y-6 md:overflow-visible"
          >
            {/* Active Projects */}
            <section className="glass-card w-full shrink-0 snap-center p-5 sm:p-6 md:p-7 space-y-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-foreground truncate">
                  Active Projects
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                  onClick={() => navigate('/projects')}
                >
                  View All
                </Button>
              </div>

              {isLoadingProjects && projects.length === 0 ? (
                <ListSkeleton count={3} label="Loading your projects" />
              ) : projects.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 sm:py-12 text-center gap-4">
                  <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-primary/10">
                    <Plus className="h-7 w-7 sm:h-8 sm:w-8 text-primary" />
                  </div>
                  <div>
                    <p className="text-base font-semibold text-foreground mb-1">You have no projects yet!</p>
                    <p className="text-sm text-muted-foreground mb-4">
                      Create your first project to get started
                    </p>
                  </div>
                  <Button
                    variant="glow"
                    className="w-full sm:w-auto gap-2"
                    onClick={() => navigate('/projects')}
                  >
                    <Plus className="h-4 w-4" />
                    Create Now
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {projects.map((project) => (
                    <ProjectCard
                      key={project.id}
                      id={project.id}
                      name={project.name}
                      dueDate={project.due_date}
                      status={project.status}
                      teamMembers={project.teamMembers}
                      completedTasks={project.completed_tasks}
                      taskCount={project.task_count}
                      onClick={() => navigate(`/projects/${project.id}`)}
                      showActions={true}
                      onDelete={handleDeleteProject}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Quick To-Dos — the creator's own tasks */}
            {/* Phones: both slides match the taller one's height (the panel's card fills this wrapper). */}
            <div className="flex w-full shrink-0 snap-center flex-col [&>section]:flex-1">
              <QuickToDo variant="creator" />
            </div>
          </div>

          {/* Slide dots, phones only */}
          <div className="mt-4 flex justify-center gap-2 md:hidden">
            {SLIDES.map((label, i) => (
              <button
                key={label}
                type="button"
                onClick={() => goToSlide(i)}
                aria-label={`Show ${label}`}
                aria-current={slide === i ? "true" : undefined}
                className={cn(
                  "h-2 rounded-full transition-all duration-300",
                  slide === i ? "w-6 bg-primary" : "w-2 bg-muted-foreground/30"
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
