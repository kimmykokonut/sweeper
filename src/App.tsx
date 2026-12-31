import { createHashRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Primiera from "./pages/Primiera";
import ScoreCard from "./pages/ScoreCard";
import PlayScopa from "./pages/PlayScopa";
import GameHistory from "./pages/GameHistory";
import ErrorPage from "./pages/ErrorPage";

const router = createHashRouter([
  {
    path: "/",
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <Home />, handle: { title: "Scopa Scorecard Home" } },
      {
        path: "primiera",
        element: <Primiera />,
        handle: { title: "Primiera Calculator" },
      },
      { path: "score", element: <ScoreCard />, handle: { title: "Scorecard" } },
      {
        path: "play",
        element: <PlayScopa />,
        handle: { title: "Play vs. CPU" },
      },
      {
        path: "history",
        element: <GameHistory />,
        handle: { title: "Game History" },
      },
      {
        path: "*",
        element: <ErrorPage />,
        handle: { title: "Page Not Found", hideNav: true },
      },
    ],
  },
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
