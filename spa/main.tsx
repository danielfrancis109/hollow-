// Browser-only entry: boots the same routes without the TanStack Start server,
// using hash URLs so it works from any static host.
import "../src/styles.css";
import { createRoot } from "react-dom/client";
import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createRouter, createMemoryHistory } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { routeTree } from "../src/routeTree.gen";
import { Route as RootRoute } from "../src/routes/__root";

// the server shell renders <html>/<body>; in the browser we mount into #app instead
(RootRoute.options as { shellComponent?: unknown }).shellComponent = ({ children }: { children: ReactNode }) => children;

const router = createRouter({
  routeTree,
  context: { queryClient: new QueryClient() },
  // open on the original "Enter the Hollow" title screen, which leads to the menu
  history: createMemoryHistory({ initialEntries: ["/"] }),
});

createRoot(document.getElementById("app")!).render(<RouterProvider router={router} />);
