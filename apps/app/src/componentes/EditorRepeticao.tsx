// Editor Repetir (T2.5–T2.7): escolhe o tipo (data fixa, depois de concluir, frequência) e os
// campos de cada um. A validação é a do domínio (`validarRecorrencia`); a prévia mostra a
// repetição em palavras antes de salvar. Término e vários horários no dia chegam na A4.8: se a
// repetição já tiver, eles são mantidos como estão.

import {
  type DataLocal,
  DIAS_CURTOS,
  type DiaSemana,
  descreverRecorrencia,
  diaDaSemana,
  diasNoMes,
  MESES,
  partesDaData,
  type Recorrencia,
  type RecorrenciaDataFixa,
  type RegraDataFixa,
  validarRecorrencia,
} from "@prancheta/dominio";
import { useState } from "react";
import { mensagemDeErro } from "../dados/useDados";

type Tipo = "nenhuma" | Recorrencia["tipo"];
type Freq = RegraDataFixa["freq"];

const TIPOS: { id: Tipo; nome: string }[] = [
  { id: "nenhuma", nome: "Não repete" },
  { id: "data_fixa", nome: "Data fixa" },
  { id: "apos_conclusao", nome: "Após concluir" },
  { id: "frequencia", nome: "Frequência" },
];

const FREQUENCIAS: { id: Freq; nome: string }[] = [
  { id: "diaria", nome: "Todo dia" },
  { id: "semanal", nome: "Toda semana" },
  { id: "mensal", nome: "Todo mês" },
  { id: "anual", nome: "Todo ano" },
];

const DIAS: DiaSemana[] = [1, 2, 3, 4, 5, 6, 7];
const NUMEROS = Array.from({ length: 31 }, (_, i) => i + 1);

interface Rascunho {
  tipo: Tipo;
  // data fixa
  inicio: DataLocal;
  freq: Freq;
  dias: DiaSemana[];
  diaDoMes: string; // "1".."31" ou "ultimo"
  mes: number;
  diaDoAno: number;
  extras: Pick<RecorrenciaDataFixa, "termino" | "horarios">;
  // após conclusão
  intervalo: string;
  unidade: "dia" | "semana" | "mes";
  // frequência
  meta: string;
  periodo: "semana" | "mes";
}

/** Rascunho inicial: o valor atual, e o resto com padrões a partir de hoje. */
function rascunhoDe(valor: Recorrencia | null, hoje: DataLocal): Rascunho {
  const { mes, dia } = partesDaData(hoje);
  const r: Rascunho = {
    tipo: valor?.tipo ?? "nenhuma",
    inicio: hoje,
    freq: "semanal",
    dias: [diaDaSemana(hoje)],
    diaDoMes: String(dia),
    mes,
    diaDoAno: dia,
    extras: {},
    intervalo: "1",
    unidade: "mes",
    meta: "3",
    periodo: "semana",
  };
  if (valor?.tipo === "data_fixa") {
    r.inicio = valor.inicio;
    r.freq = valor.regra.freq;
    if (valor.regra.freq === "semanal") r.dias = valor.regra.dias;
    if (valor.regra.freq === "mensal") r.diaDoMes = String(valor.regra.dia);
    if (valor.regra.freq === "anual") {
      r.mes = valor.regra.mes;
      r.diaDoAno = valor.regra.dia;
    }
    if (valor.termino) r.extras.termino = valor.termino;
    if (valor.horarios) r.extras.horarios = valor.horarios;
  } else if (valor?.tipo === "apos_conclusao") {
    r.intervalo = String(valor.intervalo);
    r.unidade = valor.unidade;
  } else if (valor?.tipo === "frequencia") {
    r.meta = String(valor.meta);
    r.periodo = valor.periodo;
  }
  return r;
}

function regraDe(r: Rascunho): RegraDataFixa {
  switch (r.freq) {
    case "diaria":
      return { freq: "diaria" };
    case "semanal":
      return { freq: "semanal", dias: r.dias };
    case "mensal":
      return { freq: "mensal", dia: r.diaDoMes === "ultimo" ? "ultimo" : Number(r.diaDoMes) };
    case "anual":
      return { freq: "anual", mes: r.mes, dia: r.diaDoAno };
  }
}

/** Monta e valida pelo domínio. `null` = não repete. Lança `ErroDominio` se faltar algo. */
function recorrenciaDe(r: Rascunho): Recorrencia | null {
  switch (r.tipo) {
    case "nenhuma":
      return null;
    case "data_fixa":
      return validarRecorrencia({ tipo: "data_fixa", inicio: r.inicio, regra: regraDe(r), ...r.extras });
    case "apos_conclusao":
      return validarRecorrencia({
        tipo: "apos_conclusao",
        intervalo: Number(r.intervalo),
        unidade: r.unidade,
      });
    case "frequencia":
      return validarRecorrencia({ tipo: "frequencia", meta: Number(r.meta), periodo: r.periodo });
  }
}

interface Props {
  valor: Recorrencia | null;
  hoje: DataLocal;
  aoSalvar: (recorrencia: Recorrencia | null) => void;
  aoCancelar: () => void;
}

export function EditorRepeticao({ valor, hoje, aoSalvar, aoCancelar }: Props) {
  const [r, setR] = useState(() => rascunhoDe(valor, hoje));
  const mudar = (m: Partial<Rascunho>) => setR((atual) => ({ ...atual, ...m }));

  let previa: { ok: true; rec: Recorrencia | null } | { ok: false; erro: string };
  try {
    previa = { ok: true, rec: recorrenciaDe(r) };
  } catch (e) {
    previa = {
      ok: false,
      erro:
        r.tipo === "data_fixa" && r.freq === "semanal" && r.dias.length === 0
          ? "Escolha pelo menos um dia da semana."
          : mensagemDeErro(e),
    };
  }

  const alternarDia = (d: DiaSemana) =>
    mudar({
      dias: r.dias.includes(d) ? r.dias.filter((x) => x !== d) : [...r.dias, d].sort((a, b) => a - b),
    });

  return (
    <section className="cartao editor-repeticao" aria-labelledby="editor-repeticao-titulo">
      <h2 id="editor-repeticao-titulo" className="rotulo">
        Repetir
      </h2>
      <fieldset className="grupo">
        <legend className="so-leitor">Tipo de repetição</legend>
        <div className="segmentado segmentado-quebra">
          {TIPOS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={r.tipo === t.id}
              onClick={() => mudar({ tipo: t.id })}
            >
              {t.nome}
            </button>
          ))}
        </div>
      </fieldset>

      {r.tipo === "data_fixa" && (
        <div className="editor-campos">
          <p className="dica">No calendário, faça ou não: a conta do dia 10 vence todo dia 10.</p>
          <label className="editor-linha">
            <span>Repete</span>
            <select value={r.freq} onChange={(e) => mudar({ freq: e.target.value as Freq })}>
              {FREQUENCIAS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
            </select>
          </label>
          {r.freq === "semanal" && (
            <fieldset className="grupo editor-dias">
              <legend className="so-leitor">Dias da semana</legend>
              {DIAS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className="chip"
                  aria-pressed={r.dias.includes(d)}
                  onClick={() => alternarDia(d)}
                >
                  {DIAS_CURTOS[d - 1]}
                </button>
              ))}
            </fieldset>
          )}
          {r.freq === "mensal" && (
            <label className="editor-linha">
              <span>No dia</span>
              <select value={r.diaDoMes} onChange={(e) => mudar({ diaDoMes: e.target.value })}>
                {NUMEROS.map((n) => (
                  <option key={n} value={String(n)}>
                    {n}
                  </option>
                ))}
                <option value="ultimo">Último dia</option>
              </select>
            </label>
          )}
          {r.freq === "anual" && (
            <div className="editor-linha">
              <span>Em</span>
              <span className="editor-par">
                <select
                  aria-label="Dia"
                  value={r.diaDoAno}
                  onChange={(e) => mudar({ diaDoAno: Number(e.target.value) })}
                >
                  {NUMEROS.slice(0, diasNoMes(2000, r.mes)).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Mês"
                  value={r.mes}
                  onChange={(e) => {
                    const mes = Number(e.target.value);
                    mudar({ mes, diaDoAno: Math.min(r.diaDoAno, diasNoMes(2000, mes)) });
                  }}
                >
                  {MESES.map((nome, i) => (
                    <option key={nome} value={i + 1}>
                      {nome}
                    </option>
                  ))}
                </select>
              </span>
            </div>
          )}
          <label className="editor-linha">
            <span>A partir de</span>
            <input
              type="date"
              value={r.inicio}
              onChange={(e) => e.target.value && mudar({ inicio: e.target.value })}
            />
          </label>
        </div>
      )}

      {r.tipo === "apos_conclusao" && (
        <div className="editor-campos">
          <p className="dica">Conta a partir do dia em que você fizer: trocar a escova 3 meses depois.</p>
          <div className="editor-linha">
            <span>Depois de</span>
            <span className="editor-par">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                aria-label="Quantos"
                value={r.intervalo}
                onChange={(e) => mudar({ intervalo: e.target.value })}
              />
              <select
                aria-label="Unidade"
                value={r.unidade}
                onChange={(e) => mudar({ unidade: e.target.value as Rascunho["unidade"] })}
              >
                <option value="dia">dias</option>
                <option value="semana">semanas</option>
                <option value="mes">meses</option>
              </select>
            </span>
          </div>
        </div>
      )}

      {r.tipo === "frequencia" && (
        <div className="editor-campos">
          <p className="dica">
            Sem dia certo: o que conta é o total do período. Virou a semana, começa do zero.
          </p>
          <div className="editor-linha">
            <span>Vezes</span>
            <span className="editor-par">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                aria-label="Quantas vezes"
                value={r.meta}
                onChange={(e) => mudar({ meta: e.target.value })}
              />
              <select
                aria-label="Por período"
                value={r.periodo}
                onChange={(e) => mudar({ periodo: e.target.value as Rascunho["periodo"] })}
              >
                <option value="semana">por semana</option>
                <option value="mes">por mês</option>
              </select>
            </span>
          </div>
        </div>
      )}

      <p className={previa.ok ? "editor-previa" : "editor-previa editor-previa-erro"} aria-live="polite">
        {previa.ok ? (previa.rec ? descreverRecorrencia(previa.rec) : "Não repete") : previa.erro}
      </p>

      <div className="detalhe-acoes">
        <button type="button" className="botao botao-contorno" onClick={aoCancelar}>
          Cancelar
        </button>
        <button
          type="button"
          className="botao botao-principal"
          disabled={!previa.ok}
          onClick={() => previa.ok && aoSalvar(previa.rec)}
        >
          Salvar
        </button>
      </div>
    </section>
  );
}
