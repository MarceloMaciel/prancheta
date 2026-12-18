import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../../design/tokens/tokens.css";
import "./estilo.css";
import { App } from "./App";
import { acompanharAparencia } from "./tema";

// `public/tema-inicial.js` já aplicou tema e modo antes do primeiro desenho; daqui em diante,
// as trocas pelos Ajustes e o claro/escuro do sistema.
acompanharAparencia();

const raiz = document.getElementById("app");
if (!raiz) throw new Error("Elemento #app não encontrado");
createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
