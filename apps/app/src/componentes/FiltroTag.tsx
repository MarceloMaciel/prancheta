// Filtro por tag da tela Tarefas (T2.10): uma tag por vez; tocar na ativa desliga. Some se nenhuma
// tarefa da lista tiver tag. Diferente do filtro de área, é só desta tela e não é lembrado.

interface Props {
  tags: readonly string[];
  ativa: string | null;
  aoTrocar: (tag: string | null) => void;
}

export function FiltroTag({ tags, ativa, aoTrocar }: Props) {
  if (tags.length === 0) return null;
  return (
    <fieldset className="filtro-area filtro-tag">
      <legend className="so-leitor">Filtro por tag</legend>
      {tags.map((tag) => (
        <button
          key={tag}
          type="button"
          className="chip"
          aria-pressed={tag === ativa}
          onClick={() => aoTrocar(tag === ativa ? null : tag)}
        >
          #{tag}
        </button>
      ))}
    </fieldset>
  );
}
