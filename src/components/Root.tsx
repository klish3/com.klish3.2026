import { Outlet, ScrollRestoration } from "react-router-dom";

/** Top of every route: new pages open at the top, Back returns to where it was. */
export const Root = () => (
  <>
    <ScrollRestoration />
    <Outlet />
  </>
);
