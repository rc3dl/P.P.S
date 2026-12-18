import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/home.css";
import "./styles/public.css";
import "./styles/gate.css";
import "./styles/motion.css";

// La intro (una vez por sesión) se decide antes del primer render para que el hero
// sepa desde el principio que debe esperar a que la insignia se retire.
try {
  if (!sessionStorage.getItem("pps-intro")) document.documentElement.dataset.intro = "on";
} catch {
  /* sin almacenamiento: no hay intro */
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
