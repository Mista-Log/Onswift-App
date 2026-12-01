import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate, useParams, useLocation } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProjectProvider } from "@/contexts/ProjectContext";
import { TeamProvider } from "@/contexts/TeamContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { AgentProvider } from "@/contexts/AgentContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { HomeRedirect } from "@/components/auth/HomeRedirect";
import { useAuth } from "@/contexts/AuthContext";

import { RouteErrorBoundary } from "./components/ErrorBoundary";

// Route-level code splitting: only the landing page ships in the main bundle (it's the first screen
// most visitors see). Every other page is its own chunk, downloaded when its route is first opened.
// Named exports go through `named()` because React.lazy needs a default export.
const named = <K extends string>(load: () => Promise<Record<K, ComponentType>>, key: K) =>
  lazy(() => load().then((m) => ({ default: m[key] })));

// Public pages
import Landing from "./pages/Landing";
const Login = lazy(() => import("./pages/auth/Login"));
const GetStarted = lazy(() => import("./pages/GetStarted"));
const SignUp = lazy(() => import("./pages/auth/SignUp"));
const SignUpCreator = lazy(() => import("./pages/auth/SignUpCreator"));
const SignUpTalent = lazy(() => import("./pages/auth/SignUpTalent"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const VerifyEmail = lazy(() => import("./pages/auth/VerifyEmail"));

// Protected pages
const Chat = lazy(() => import("./pages/Chat"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const TalentMarketplace = lazy(() => import("./pages/TalentMarketplace"));
const Team = lazy(() => import("./pages/Team"));
const Projects = lazy(() => import("./pages/Projects"));
const ProjectDetail = lazy(() => import("./pages/ProjectDetail"));
const Settings = lazy(() => import("./pages/Settings"));
const Calendar = lazy(() => import("./pages/Calendar"));
const AnalyticsPage = lazy(() => import("./pages/Analytics"));
const TalentProfileEdit = lazy(() => import("./pages/TalentProfileEdit"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const PublicProfile = lazy(() => import("./pages/PublicProfile"));
const CreatorProfileEdit = lazy(() => import("./pages/CreatorProfileEdit"));
// import TalentPublicProfile from "./pages/TalentPublicProfile";
const Messages = lazy(() => import("./pages/Messages"));
const Deliverables = lazy(() => import("./pages/Deliverables"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ResetPassword = lazy(() => import("./pages/auth/ResetPassword"));
const GoogleOAuthCallback = lazy(() => import("./pages/auth/GoogleOAuthCallback"));

// Onboarding (creator)
const OnboardingTemplates = lazy(() => import("./pages/onboarding/OnboardingFormPage"));
const OnboardingBuilder = lazy(() => import("./pages/onboarding/OnboardingBuilder"));
const FormsListPage = lazy(() => import("./pages/forms/FormsListPage"));
const StandaloneFormBuilder = lazy(() => import("./pages/forms/StandaloneFormBuilder"));
const StandaloneFormFill = lazy(() => import("./pages/forms/StandaloneFormFill"));
const FormResponsesPage = lazy(() => import("./pages/forms/FormResponsesPage"));
const FormResponseDetail = lazy(() => import("./pages/forms/FormResponseDetail"));
const ClientHistoryPage = lazy(() => import("./pages/onboarding/ClientHistoryPage"));
// Onboarding (public client-facing)
const ClientOnboard = lazy(() => import("./pages/onboarding/ClientOnboard"));

// Client workspace pages (unified shell)
const ClientProjects = lazy(() => import("./pages/client/ClientProjects"));
const ClientProjectDetail = lazy(() => import("./pages/client/ClientProjectDetail"));
const ClientMessages = lazy(() => import("./pages/client/ClientMessages"));
const ClientPortalView = lazy(() => import("./pages/client/ClientPortalView"));

// Invite acceptance
// const InviteAccept = lazy(() => import("./pages/client/InviteAccept"));
const InvitePage = lazy(() => import("./pages/InvitePage"));

// Library & CRM
const DocumentLibrary = lazy(() => import("./pages/library/DocumentLibrary"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));
const CRMBuilder = lazy(() => import("./pages/tools/CRMBuilder"));

// Docs editor
const DocsPage = lazy(() => import("./pages/docs/DocsPage"));

// Admin CMS
const AdminLogin = named(() => import("./pages/admin/AdminLogin"), "AdminLogin");
const AdminDashboard = named(() => import("./pages/admin/AdminDashboard"), "AdminDashboard");
const AdminPostEditor = named(() => import("./pages/admin/AdminPostEditor"), "AdminPostEditor");
const AdminCategoriesPage = named(() => import("./pages/admin/AdminCategoriesPage"), "AdminCategoriesPage");
import { AdminProtectedRoute } from "./components/admin/AdminProtectedRoute";
import { AdminAuthProvider } from "./contexts/AdminAuthContext";
// Admin email campaigns: lazy so their Material 3 styles and fonts only load there.
const EmailCampaignsPage = lazy(() => import("./pages/admin/email/CampaignsPage"));
const EmailCampaignDetailPage = lazy(() => import("./pages/admin/email/CampaignDetailPage"));
const EmailSenderSettingsPage = lazy(() => import("./pages/admin/email/SenderSettingsPage"));
const EmailOptOutsPage = lazy(() => import("./pages/admin/email/OptOutsPage"));

// Public Blog
const BlogListPage = named(() => import("./pages/blog/BlogListPage"), "BlogListPage");
const BlogDetailPage = named(() => import("./pages/blog/BlogDetailPage"), "BlogDetailPage");

// Analytics
import { PageTracker } from "./components/analytics/PageTracker";

/** Signed-in users skip the landing page and go straight to the app. */
function RootRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (isAuthenticated) return <Navigate to="/home" replace />;
  return <Landing />;
}

/** Role-based router for /projects */
function ProjectsRoute() {
  const { user } = useAuth();
  if (user?.role === 'client') return <ClientProjects />;
  return <Projects />;
}

/** Role-based router for /projects/:id */
function ProjectDetailRoute() {
  const { user } = useAuth();
  if (user?.role === 'client') return <ClientProjectDetail />;
  return <ProjectDetail />;
}

/** Role-based router for /onboarding */
function OnboardingRoute() {
  const { user } = useAuth();
  if (user?.role === 'client') return <ClientPortalView />;
  return <OnboardingTemplates />;
}

/** Redirects /portal/:projectId → /projects/:projectId */
function PortalDetailRedirect() {
  const { projectId } = useParams<{ projectId: string }>();
  return <Navigate to={`/projects/${projectId}`} replace />;
}

/** Redirects /portal/:projectId/messages → /projects/:projectId/messages */
function PortalMessagesRedirect() {
  const { projectId } = useParams<{ projectId: string }>();
  return <Navigate to={`/projects/${projectId}/messages`} replace />;
}

const queryClient = new QueryClient();

// The sign-in and sign-up pages are always light, whatever theme the main app is using. Forcing the
// theme here leaves the saved preference alone, so the app is still dark when the user gets back in.
const AUTH_PATHS = /^\/(login|get-started|signup|forgot-password|verify-email|reset-password|auth)(\/|$)/;

function RouteAwareThemeProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <ThemeProvider attribute="class" defaultTheme="light" forcedTheme={AUTH_PATHS.test(pathname) ? "light" : undefined}>
      {children}
    </ThemeProvider>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <ProjectProvider>
          <TeamProvider>
            <NotificationProvider>
              <BrowserRouter>
                <RouteAwareThemeProvider>
                <Toaster />
                <Sonner />
                <Analytics />
                  <PageTracker />
                  <AgentProvider>
                  <RouteErrorBoundary>
                  {/* One boundary for every lazy page; renders nothing for the split second a chunk loads */}
                  <Suspense fallback={null}>
                  <Routes>
                    {/* Admin CMS — all admin routes wrapped in AdminAuthProvider */}
                    <Route
                      path="/admin/*"
                      element={
                        <AdminAuthProvider>
                          <Routes>
                            <Route path="login" element={<AdminLogin />} />
                            <Route
                              path="*"
                              element={
                                <AdminProtectedRoute>
                                  <Routes>
                                    <Route path="dashboard" element={<AdminDashboard />} />
                                    <Route path="posts/new" element={<AdminPostEditor />} />
                                    <Route path="posts/:id/edit" element={<AdminPostEditor />} />
                                    <Route path="categories" element={<AdminCategoriesPage />} />
                                    <Route path="email/campaigns" element={<Suspense fallback={null}><EmailCampaignsPage /></Suspense>} />
                                    <Route path="email/campaigns/:id" element={<Suspense fallback={null}><EmailCampaignDetailPage /></Suspense>} />
                                    <Route path="email/sender" element={<Suspense fallback={null}><EmailSenderSettingsPage /></Suspense>} />
                                    <Route path="email/opt-outs" element={<Suspense fallback={null}><EmailOptOutsPage /></Suspense>} />
                                    <Route index element={<Navigate to="dashboard" replace />} />
                                  </Routes>
                                </AdminProtectedRoute>
                              }
                            />
                          </Routes>
                        </AdminAuthProvider>
                      }
                    />

                    {/* Public blog */}
                    <Route path="/blog" element={<BlogListPage />} />
                    <Route path="/blog/:slug" element={<BlogDetailPage />} />

                    {/* Public routes */}
                    <Route path="/" element={<RootRoute />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/get-started" element={<GetStarted />} />
                    <Route path="/signup" element={<SignUp />} />
                    <Route path="/signup/creator" element={<SignUpCreator />} />
                    <Route path="/signup/talent" element={<SignUpTalent />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/verify-email" element={<VerifyEmail />} />
                    <Route path="/invite/:token" element={<InvitePage />} />

                    {/* Protected routes — unified shell, role-filtered nav */}
                    {/* Default landing after sign-in: creators → /chat, everyone else → /dashboard */}
                    <Route path="/home" element={<ProtectedRoute><HomeRedirect /></ProtectedRoute>} />
                    {/* Agent — creators only (Chat redirects other roles; the API enforces it too) */}
                    <Route path="/chat" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
                    <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                    <Route path="/talent" element={<ProtectedRoute><TalentMarketplace /></ProtectedRoute>} />
                    <Route path="/team" element={<ProtectedRoute><Team /></ProtectedRoute>} />
                    <Route path="/projects" element={<ProtectedRoute><ProjectsRoute /></ProtectedRoute>} />
                    {/* Client messages route must precede /:id to avoid param collision */}
                    <Route path="/projects/:projectId/messages" element={<ProtectedRoute><ClientMessages /></ProtectedRoute>} />
                    <Route path="/projects/:id" element={<ProtectedRoute><ProjectDetailRoute /></ProtectedRoute>} />
                    <Route path="/calendar" element={<ProtectedRoute><Calendar /></ProtectedRoute>} />
                    <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
                    <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
                    <Route path="/profile/edit" element={<ProtectedRoute><TalentProfileEdit /></ProtectedRoute>} />
                    <Route path="/profile/creator/edit" element={<ProtectedRoute><CreatorProfileEdit /></ProtectedRoute>} />
                    <Route path="/profile/:userId" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                    <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
                    <Route path="/deliverables" element={<ProtectedRoute><Deliverables /></ProtectedRoute>} />
                    {/* <Route path="/talent/:userId" element={<ProtectedRoute><TalentPublicProfile /></ProtectedRoute>} /> */}
                    <Route path="/reset-password/:uid/:token" element={<ResetPassword />} />
                    <Route path="/auth/google/callback" element={<GoogleOAuthCallback />} />

                    {/* Onboarding — role-aware (creator builds, client previews their submission) */}
                    <Route path="/onboarding" element={<ProtectedRoute><OnboardingRoute /></ProtectedRoute>} />
                    <Route path="/onboarding/new" element={<ProtectedRoute><OnboardingBuilder /></ProtectedRoute>} />
                    <Route path="/onboarding/clients" element={<ProtectedRoute><ClientHistoryPage /></ProtectedRoute>} />
                    <Route path="/onboarding/:id" element={<ProtectedRoute><OnboardingBuilder /></ProtectedRoute>} />

                    {/* Onboarding — public client page */}
                    <Route path="/onboard/:slug" element={<ClientOnboard />} />

                    {/* Standalone forms — plain, project/client-independent forms */}
                    <Route path="/forms" element={<ProtectedRoute><FormsListPage /></ProtectedRoute>} />
                    <Route path="/forms/new" element={<ProtectedRoute><StandaloneFormBuilder /></ProtectedRoute>} />
                    <Route path="/forms/:id" element={<ProtectedRoute><StandaloneFormBuilder /></ProtectedRoute>} />
                    <Route path="/forms/:id/responses" element={<ProtectedRoute><FormResponsesPage /></ProtectedRoute>} />
                    <Route path="/forms/:id/responses/:responseId" element={<ProtectedRoute><FormResponseDetail /></ProtectedRoute>} />

                    {/* Standalone forms — public fill page */}
                    <Route path="/f/:slug" element={<StandaloneFormFill />} />

                    {/* Invite acceptance — public, token-based */}
                    {/* <Route path="/invite/:token" element={<InviteAccept />} /> */}

                    {/* Legacy portal routes — hard redirect to unified shell */}
                    <Route path="/portal" element={<Navigate to="/dashboard" replace />} />
                    <Route path="/portal/:projectId/messages" element={<PortalMessagesRedirect />} />
                    <Route path="/portal/:projectId" element={<PortalDetailRedirect />} />

                    {/* Library & CRM — all roles */}
                    <Route path="/library" element={<ProtectedRoute><DocumentLibrary /></ProtectedRoute>} />
                    <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
                    <Route path="/library/crm" element={<ProtectedRoute><CRMBuilder /></ProtectedRoute>} />
                    {/* Legacy CRM path redirect */}
                    <Route path="/tools/crm" element={<Navigate to="/library/crm" replace />} />

                    {/* Docs editor — creator + talent */}
                    <Route path="/docs" element={<ProtectedRoute><DocsPage /></ProtectedRoute>} />
                    <Route path="/docs/:docId" element={<ProtectedRoute><DocsPage /></ProtectedRoute>} />

                    {/* Public creator profile: onswift.org/<handle>. Every fixed page above wins over this,
                        and handles can't be named after one (the server refuses them). Unknown handles
                        show the same "not found" as the catch-all. */}
                    <Route path="/:handle" element={<PublicProfile />} />

                    {/* Catch-all */}
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                  </Suspense>
                  </RouteErrorBoundary>
                  </AgentProvider>
                </RouteAwareThemeProvider>
              </BrowserRouter>
            </NotificationProvider>
          </TeamProvider>
        </ProjectProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
