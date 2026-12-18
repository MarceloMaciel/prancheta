// Ícones de traço simples. Cor sempre `currentColor`: quem decide a cor é o token do componente.

import type { ReactNode } from "react";

function Icone({ children, rotulo }: { children: ReactNode; rotulo?: string }) {
  return (
    <svg
      className="icone"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={rotulo ? undefined : true}
      role={rotulo ? "img" : undefined}
      aria-label={rotulo}
    >
      {children}
    </svg>
  );
}

export const IconeEntrada = () => (
  <Icone>
    <path d="M4 13l2.5-7h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
    <path d="M4 13h4.5l1 2h5l1-2H20" />
  </Icone>
);

export const IconeTarefas = () => (
  <Icone>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M8.5 12.5l2.5 2.5 4.5-5" />
  </Icone>
);

export const IconeAjustes = () => (
  <Icone>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
  </Icone>
);

export const IconeVoltar = () => (
  <Icone>
    <path d="M15 5l-7 7 7 7" />
  </Icone>
);

export const IconeMais = () => (
  <Icone>
    <path d="M12 5v14M5 12h14" />
  </Icone>
);

export const IconeMarca = () => (
  <Icone>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icone>
);

export const IconeSubir = () => (
  <Icone>
    <path d="M6 15l6-6 6 6" />
  </Icone>
);

export const IconeDescer = () => (
  <Icone>
    <path d="M6 9l6 6 6-6" />
  </Icone>
);
