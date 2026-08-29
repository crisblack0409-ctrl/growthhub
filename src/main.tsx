import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Registra o service worker (necessário para o navegador liberar o
// evento `beforeinstallprompt` e considerar o app instalável).
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Falha silenciosa: instalar o PWA é um "nice to have", não deve
      // quebrar o carregamento do app em ambientes sem suporte.
    });
  });
}
