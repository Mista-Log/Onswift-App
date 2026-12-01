/**
 * App.tsx loads every page except Landing with React.lazy, so a wrong import path or a renamed export
 * only surfaces when someone opens that route (the error boundary instead of the page). This reads the
 * lazy imports straight out of App.tsx, so new routes are covered without updating a list, and checks
 * each one loads and exposes a component under the name App.tsx asks for.
 */
import { describe, it, expect, vi } from "vitest";
import appSource from "./App.tsx?raw";

// The admin and blog pages import the Supabase client, which throws at import time without
// VITE_SUPABASE_* (CI has no .env). This test only loads modules, so a stub client is enough.
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const pageModules = import.meta.glob("./pages/**/*.tsx");

const routes = [
  // const Login = lazy(() => import("./pages/auth/Login"));
  ...[...appSource.matchAll(/^const \w+ = lazy\(\(\) => import\("(.+?)"\)\);/gm)].map((m) => ({ path: m[1], exportName: "default" })),
  // const AdminLogin = named(() => import("./pages/admin/AdminLogin"), "AdminLogin");
  ...[...appSource.matchAll(/^const \w+ = named\(\(\) => import\("(.+?)"\), "(\w+)"\);/gm)].map((m) => ({ path: m[1], exportName: m[2] })),
];

const isComponent = (value: unknown) =>
  typeof value === "function" || (typeof value === "object" && value !== null && "$$typeof" in value);

describe("App routes", () => {
  it("finds the lazy routes in App.tsx (guards against this test's patterns going stale)", () => {
    expect(routes.length).toBeGreaterThan(50);
    expect(routes.filter((r) => r.exportName !== "default").length).toBeGreaterThanOrEqual(6);
  });

  it.each(routes)("$path loads and exports $exportName as a component", async ({ path, exportName }) => {
    const load = pageModules[`${path}.tsx`];
    expect(load, `${path}.tsx does not exist`).toBeDefined();
    const mod = (await load()) as Record<string, unknown>;
    expect(isComponent(mod[exportName]), `${path} has no component export "${exportName}"`).toBe(true);
  }, 30_000);
});
