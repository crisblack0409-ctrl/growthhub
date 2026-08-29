// Service worker mínimo — necessário para o navegador considerar o app
// "instalável" (critério do beforeinstallprompt), sem cache agressivo por
// enquanto. Evoluir para uma estratégia de cache real quando o app tiver
// assets estáticos versionados a valer a pena cachear offline.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Passthrough — sem interceptação de rede por ora.
});
