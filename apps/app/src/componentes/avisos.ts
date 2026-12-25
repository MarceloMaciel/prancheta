// Um aviso por vez, sem perder a nota que está sendo escrita (T2.13). O campo da nota vive dentro
// do aviso; se outro aviso tomar o lugar dele, o que já foi digitado é gravado antes.

export interface AcaoAviso {
  rotulo: string;
  fazer: () => void;
}

/** "+ nota" do aviso de conclusão. */
export interface NotaDoAviso {
  /** Texto que a conclusão já tem. */
  inicial: string;
  /** Grava a nota, sem mexer no aviso. Resolve `true` se gravou. */
  gravar: (texto: string) => Promise<boolean>;
  /** Depois de guardar pelo botão: mostra o próximo aviso. */
  aoGuardar: (texto: string) => void;
}

export interface DadosAviso {
  id: number;
  texto: string;
  acoes?: readonly AcaoAviso[];
  nota?: NotaDoAviso;
}

export interface ControleDeAvisos {
  /** Troca o aviso (`undefined` fecha). Um rascunho de nota ainda aberto é gravado. */
  trocar(novo: DadosAviso | undefined): void;
  /** O que está no campo da nota; `null` se ele está fechado (ou foi cancelado). */
  rascunhar(texto: string | null): void;
  /** Botão "Guardar". Se não gravou, o aviso fica, com o texto no campo. */
  guardar(texto: string): Promise<void>;
}

export function criarControleDeAvisos(desenhar: (aviso: DadosAviso | undefined) => void): ControleDeAvisos {
  let atual: DadosAviso | undefined;
  let rascunho: string | null = null;

  return {
    trocar(novo) {
      const nota = atual?.nota;
      const texto = rascunho?.trim();
      atual = novo;
      rascunho = null;
      desenhar(novo);
      // Campo vazio não grava: apagar uma nota só vale pelo "Guardar".
      if (nota && texto && texto !== nota.inicial.trim()) void nota.gravar(texto);
    },
    rascunhar(texto) {
      rascunho = texto;
    },
    async guardar(texto) {
      const aviso = atual;
      if (!aviso?.nota) return;
      const gravou = await aviso.nota.gravar(texto);
      // Outro aviso entrou enquanto gravava: ele fica.
      if (!gravou || atual !== aviso) return;
      rascunho = null;
      aviso.nota.aoGuardar(texto);
    },
  };
}
