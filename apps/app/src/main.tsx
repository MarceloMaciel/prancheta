import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../../design/tokens/tokens.css";
import "./estilo.css";
import { App } from "./App";
import { acompanharModoDoSistema } from "./tema";

acompanharModoDoSistema();

const raiz = document.getElementById("app");
if (!raiz) throw new Error("Elemento #app não encontrado");
createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
