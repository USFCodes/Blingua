"use client";

import Template1 from "@/componentes/templates/Template1";
import Template2 from "@/componentes/templates/Template2";
import Template3 from "@/componentes/templates/Template3";
import Template4 from "@/componentes/templates/Template4";
import Template5 from "@/componentes/templates/Template5";
import Template6 from "@/componentes/templates/Template6";
import Template7 from "@/componentes/templates/Template7";
import Template8 from "@/componentes/templates/Template8";
import Template9 from "@/componentes/templates/Template9";
import { useAuthContext } from "@/componentes/geral/AuthContext";
import { resolverIdiomaPronunciacao } from "@/componentes/geral/speechLanguage";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import "../../../styles/frames.css";
import "../../../styles/modules.css";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

function parseJsonSeguro(raw) {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function TemplateDaLicao({ licao, onLessonAdvance, isSaving, idiomaEstudado }) {
  const tpl = String(licao.template || "T1").toUpperCase();
  const c = parseJsonSeguro(licao.conteudo_json);
  const propsBase = {
    sectionLabel: licao.tag || c.sectionLabel || "",
    lessonTitle: licao.titulo || c.lessonTitle || "",
    lessonDescription: licao.descricao || c.lessonDescription || "",
    lang: resolverIdiomaPronunciacao(idiomaEstudado) || c.lang || "pt-PT",
    onLessonAdvance,
    isSaving,
  };

  if (tpl === "T1") return <Template1 key={licao.id} {...propsBase} scene={c.scene || { lines: [] }} />;
  if (tpl === "T2") return <Template2 key={licao.id} {...propsBase} speaking={c.speaking || {}} scene={c.scene} />;
  if (tpl === "T3") return <Template3 key={licao.id} {...propsBase} data={c.data || {}} />;
  if (tpl === "T4") return <Template4 key={licao.id} {...propsBase} lesson={c.lesson || {}} />;
  if (tpl === "T5") return <Template5 key={licao.id} {...propsBase} lesson={c.lesson || {}} />;
  if (tpl === "T6") return <Template6 key={licao.id} {...propsBase} lesson={c.lesson || {}} />;
  if (tpl === "T7") return <Template7 key={licao.id} {...propsBase} lesson={c.lesson || {}} />;
  if (tpl === "T9") return <Template9 key={licao.id} {...propsBase} lesson={c.lesson || { characters: [], scenes: [] }} />;
  return <Template8 key={licao.id} {...propsBase} lesson={c.lesson || {}} />;
}

function AlunoModuloPlayerConteudo() {
  const { user, recarregarUsuario } = useAuthContext();
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const moduloId =
    searchParams.get("moduloId") ||
    params?.moduloId ||
    params?.modulos ||
    "";
  const nivelId = searchParams.get("nivelId") || "";
  const linguaId = searchParams.get("linguaId") || "";
  const licaoId = searchParams.get("licaoId") || "";

  const [licoes, setLicoes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [indiceAtual, setIndiceAtual] = useState(0);
  const [erroCarregamentoLicoes, setErroCarregamentoLicoes] = useState("");
  const [salvandoProgresso, setSalvandoProgresso] = useState(false);
  const [erroProgresso, setErroProgresso] = useState("");
  const [naProvaFinal, setNaProvaFinal] = useState(false);

  const [respostas, setRespostas] = useState({});
  const [notaFinal, setNotaFinal] = useState(null);
  const idiomaEstudado = user?.lingua_estudando || user?.idioma_preferido || "";

  const inicioPassoRef = useRef(0);
  const conteudoLicaoRef = useRef(null);
  const salvandoProgressoRef = useRef(false);

  useEffect(() => {
    if (!idiomaEstudado) {
      void Promise.resolve().then(recarregarUsuario);
    }
  }, [idiomaEstudado, recarregarUsuario]);

  const perguntasProva = useMemo(
    () => [
      {
        id: "q1",
        pergunta: "Como se diz 'the book' em português?",
        opcoes: ["o livro", "a casa", "o café"],
        correta: "o livro",
      },
      {
        id: "q2",
        pergunta: "Qual é o cumprimento correto ao chegar de manhã?",
        opcoes: ["Boa noite", "Bom dia", "Até logo"],
        correta: "Bom dia",
      },
      {
        id: "q3",
        pergunta: "Complete: 'Eu ___ português todos os dias.'",
        opcoes: ["falo", "come", "dormes"],
        correta: "falo",
      },
    ],
    []
  );

  useEffect(() => {
    async function buscarLicoes() {
      setCarregando(true);
      setIndiceAtual(0);
      setNaProvaFinal(false);
      setNotaFinal(null);
      setErroCarregamentoLicoes("");

      try {
        const res = await fetch(`${API_URL}/admins/obt-licao`, {
          credentials: "include",
        });
        const json = await res.json();
        if (!res.ok || json.success === false) {
          throw new Error(json.message || "Não foi possível carregar as lições.");
        }
        const lista = Array.isArray(json.data) ? json.data : [];
        const doModulo = lista
          .filter(
            (item) =>
              (!moduloId || String(item.modulo_id) === String(moduloId)) &&
              item.status !== false
          )
          .sort((a, b) => (Number(a.ordem) || 0) - (Number(b.ordem) || 0));
        const indiceLicao = licaoId
          ? doModulo.findIndex((item) => String(item.id) === String(licaoId))
          : 0;
        if (licaoId && indiceLicao < 0) {
          setErroCarregamentoLicoes("A última aula guardada já não está disponível.");
        }
        setLicoes(doModulo);
        setIndiceAtual(indiceLicao >= 0 ? indiceLicao : 0);
      } catch (erro) {
        setLicoes([]);
        setErroCarregamentoLicoes(erro.message || "Não foi possível carregar as lições.");
      } finally {
        setCarregando(false);
      }
    }

    buscarLicoes();
  }, [moduloId, nivelId, linguaId, licaoId]);

  const licaoAtual = licoes[indiceAtual] || null;
  const modAtualId = licaoAtual?.modulo_id || moduloId;
  const progressoPct =
    carregando || licoes.length === 0
      ? 0
      : Math.round(
          ((naProvaFinal ? licoes.length : indiceAtual) / licoes.length) * 100
        );

  // Grava no backend quando o usuário começa uma lição
  useEffect(() => {
    inicioPassoRef.current = Date.now();
    if (licaoAtual?.id && !naProvaFinal) {
      conteudoLicaoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (!licaoAtual?.id || !modAtualId || naProvaFinal) return;

    fetch(`${API_URL}/usuarios/iniciar-licao`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        modulo_id: modAtualId,
        licao_id: licaoAtual.id,
      }),
    }).catch(() => {});
  }, [licaoAtual?.id, modAtualId, naProvaFinal]);

  async function avancarLicaoAtual() {
    if (
      !licaoAtual?.id ||
      !modAtualId ||
      salvandoProgressoRef.current ||
      salvandoProgresso
    ) return;

    const segundosGastos = Math.max(
      1,
      Math.round((Date.now() - inicioPassoRef.current) / 1000)
    );
    salvandoProgressoRef.current = true;
    setSalvandoProgresso(true);
    setErroProgresso("");
    try {
      const res = await fetch(`${API_URL}/usuarios/registrar-progresso`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          modulo_id: modAtualId,
          licao_id: licaoAtual.id,
          concluida: true,
          pontuacao: 0,
          tempo_gasto_segundos: segundosGastos,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Não foi possível guardar o progresso.");
      }
      inicioPassoRef.current = Date.now();
      setErroProgresso("");
      if (indiceAtual < licoes.length - 1) {
        setIndiceAtual((prev) => prev + 1);
      } else {
        setNaProvaFinal(true);
      }
    } catch (e) {
      setErroProgresso("Erro ao guardar o progresso: " + e.message);
    } finally {
      salvandoProgressoRef.current = false;
      setSalvandoProgresso(false);
    }
  }

  function handleAnterior() {
    if (salvandoProgresso) return;
    setErroProgresso("");
    if (naProvaFinal) {
      setNaProvaFinal(false);
      return;
    }
    if (indiceAtual > 0) {
      setIndiceAtual((prev) => prev - 1);
    }
  }

  async function submeterProva(e) {
    e.preventDefault();
    let acertos = 0;
    perguntasProva.forEach((p) => {
      if (respostas[p.id] === p.correta) acertos += 1;
    });
    const pct = Math.round((acertos / perguntasProva.length) * 100);
    const refLicaoId = licaoAtual?.id || licoes[licoes.length - 1]?.id;
    const segundosGastos = Math.max(
      1,
      Math.round((Date.now() - inicioPassoRef.current) / 1000)
    );
    if (moduloId && refLicaoId) {
      setSalvandoProgresso(true);
      setErroProgresso("");
      try {
        const res = await fetch(`${API_URL}/usuarios/registrar-progresso`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            modulo_id: moduloId,
            licao_id: refLicaoId,
            concluida: pct >= 60,
            pontuacao: pct,
            tempo_gasto_segundos: segundosGastos,
            modulo_concluido: pct >= 60,
          }),
        });
        const json = await res.json();
        if (!res.ok || json.success === false) {
          throw new Error(json.message || "Não foi possível guardar o resultado.");
        }
        inicioPassoRef.current = Date.now();
      } catch (e) {
        setErroProgresso("Erro ao guardar o resultado: " + e.message);
      } finally {
        setSalvandoProgresso(false);
      }
    }
    setNotaFinal({ acertos, total: perguntasProva.length, pct });
  }

  return (
    <div className="al-trilha-wrap">
      <section className="al-progresso-card al-progresso-discreto">
        <div
          className="al-trilha-linha"
          role="progressbar"
          aria-label="Progresso das lições"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressoPct}
        >
          <div className="al-trilha-preenchida" style={{ width: `${progressoPct}%` }} />
        </div>
      </section>

      {!naProvaFinal ? (
        carregando ? (
          <section className="al-conteudo-card">
            <p>A carregar lições do módulo...</p>
          </section>
        ) : erroCarregamentoLicoes ? (
          <section className="al-conteudo-card">
            <p role="alert">{erroCarregamentoLicoes}</p>
          </section>
        ) : licaoAtual ? (
          <section className="al-conteudo-card" ref={conteudoLicaoRef}>
            <TemplateDaLicao
              key={licaoAtual.id}
              licao={licaoAtual}
              onLessonAdvance={avancarLicaoAtual}
              isSaving={salvandoProgresso}
              idiomaEstudado={idiomaEstudado}
            />

            {erroProgresso && <p className="al-progresso-erro" role="alert">{erroProgresso}</p>}

            {indiceAtual > 0 && (
              <div className="al-acao-rodape">
                <button
                  type="button"
                  className="al-btn-sec"
                  onClick={handleAnterior}
                  disabled={salvandoProgresso}
                >
                  ← Lição anterior
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="al-conteudo-card">
            <p>Nenhuma lição disponível neste módulo ainda.</p>
          </section>
        )
      ) : (
        <section className="al-prova-card">
          <span className="al-passo-badge">ENCERRAMENTO DO MÓDULO</span>
          <h1 className="al-prova-titulo">Prova / Trabalho Final do Módulo</h1>
          <p className="al-prova-sub">
            Responda às questões abaixo para concluir este módulo.
          </p>

          <form onSubmit={submeterProva} className="al-prova-form">
            {perguntasProva.map((q, i) => (
              <div key={q.id} className="al-questao-box">
                <strong>
                  {i + 1}. {q.pergunta}
                </strong>
                <div className="al-opcoes-lista">
                  {q.opcoes.map((op) => (
                    <label key={op} className="al-opcao-item">
                      <input
                        type="radio"
                        name={q.id}
                        value={op}
                        checked={respostas[q.id] === op}
                        onChange={() =>
                          setRespostas((prev) => ({ ...prev, [q.id]: op }))
                        }
                      />
                      <span>{op}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}

            {notaFinal && (
              <div className="al-resultado-box">
                <span className="al-clipart-sucesso" aria-hidden="true">
                  {notaFinal.pct >= 60 ? "🏆" : "📘"}
                </span>
                <div>
                  <strong>
                    Resultado: {notaFinal.acertos}/{notaFinal.total} ({notaFinal.pct}%)
                  </strong>
                  <p>
                    {notaFinal.pct >= 60
                      ? "Parabéns! Concluíste a prova final deste módulo."
                      : "Bom esforço! Revê as lições e tenta novamente."}
                  </p>
                </div>
              </div>
            )}

            {erroProgresso && <p role="alert">{erroProgresso}</p>}

            <div className="al-nav-btns">
              <button type="button" className="al-btn-sec" onClick={handleAnterior}>
                ← Voltar às lições
              </button>
              <button type="submit" className="al-btn-prox" disabled={salvandoProgresso}>
                {salvandoProgresso ? "A guardar..." : "Submeter Prova Final"}
              </button>
              <button
                type="button"
                className="al-btn-sec"
                onClick={() => router.replace("/alllevels/allmodules")}
              >
                Voltar ao Início
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

export default function AlunoModuloPlayerPage() {
  return (
    <Suspense
      fallback={
        <div className="al-trilha-wrap">
          <section className="al-conteudo-card">
            <p>A carregar...</p>
          </section>
        </div>
      }
    >
      <AlunoModuloPlayerConteudo />
    </Suspense>
  );
}