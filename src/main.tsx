import React from "react";
import ReactDOM from "react-dom/client";
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
} from "react-router-dom";
import { Flowbite } from "flowbite-react";
import "./index.css";

import { MainLayout } from "./components/MainLayout";
import { Root } from "./components/Root";
import { applyTheme } from "./lib/theme";
import { StoryShell } from "./story/StoryShell";
import { chapterForPath } from "./story/chapters";
import { prefetch } from "./story/loaders";

import { Pheonix } from "./pages/Resume/Pheonix";
import { ComingSoon } from "./pages/ComingSoon";
import { TimeLineKli } from "./components/Timeline";
import { Landing } from "./pages/Resume";
import { Hacks } from "./pages/Hacks";
import { Scribbles, ScribblePost } from "./pages/Scribbles";
import { Creator } from "./pages/Creator";
import { Vibes } from "./pages/Vibes";
import { WalkRoute } from "./pages/Walk";
import { SiteMapRoute } from "./pages/SiteMap";
import { LibraryRoute } from "./pages/Library";

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      {
        // The story: three full-bleed chapters, deliberately outside MainLayout.
        element: <StoryShell />,
        children: [
          { path: "/", element: <LibraryRoute /> },
          { path: "/library/:stage", element: <LibraryRoute /> },
          { path: "/walk/:stage?", element: <WalkRoute /> },
          { path: "/map/:section?", element: <SiteMapRoute /> },
        ],
      },
      {
        path: "/library",
        element: <Navigate to="/" replace />,
      },
      {
        path: "/s",
        element: <Navigate to="/resume" replace />,
      },
      {
        element: (
          <Flowbite>
            <MainLayout>
              <Outlet />
            </MainLayout>
          </Flowbite>
        ),
        children: [
          { path: "/k", element: <Pheonix /> },
          { path: "/l", element: <ComingSoon /> },
          { path: "/i", element: <TimeLineKli /> },
          { path: "/resume", element: <Landing /> },
          { path: "/hacks", element: <Hacks /> },
          { path: "/scribbles", element: <Scribbles /> },
          { path: "/scribbles/:slug", element: <ScribblePost /> },
          { path: "/creator", element: <Creator /> },
          { path: "/vibes", element: <Vibes /> },
        ],
      },
    ],
  },
]);

// Before the first render: the right theme, and the opening chapter's scene
// already on its way.
applyTheme();
const opening = chapterForPath(window.location.pathname);
if (opening) prefetch(opening.id);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
