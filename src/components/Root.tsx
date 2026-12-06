import { Outlet, ScrollRestoration } from "react-router-dom";
import { chapterForPath } from "../story/chapters";

/** Top of every route: new pages open at the top, Back returns to where it was. */
export const Root = () => (
  <>
    <ScrollRestoration
      getKey={(location) => {
        const chapter = chapterForPath(location.pathname);
        return chapter ? `story:${chapter.id}` : location.key;
      }}
    />
    <Outlet />
  </>
);
