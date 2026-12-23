"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "@/app/styles/template3.css";
import { encontrarVozIdioma } from "../components/SpeechLang";

function dividirTexto(texto) {
  if (!texto) return [];
  return texto.split(/(\s+)/).filter(Boolean);
}

function normalizar(texto) {
  return (texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,!?;:"'()¿¡-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function Template3({
  sectionLabel = "3. Leitura e Resposta Escrita",
  lessonTitle = "História e Perguntas",
  lessonDescription = "",
  data = {},
  lang = "pt-PT",
  onLessonAdvance,
  isSaving = false,
}) {
  const passagePt = data.passagePt || "";
  const passageEn = data.passageEn || "";
  const questions = Array.isArray(data.questions) ? data.questions : [];

  const [leituraFeita, setLeituraFeita] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [lento, setLento] = useState(false);
  const [mostrarTraducao, setMostrarTraducao] = useState(false);
  const [palavraAtiva, setPalavraAtiva] = useState(-1);
  const [avisoTts, setAvisoTts] = useState("");

  const [indiceQ, setIndiceQ] = useState(0);
  const [respostas, setRespostas] = useState({});
  const [resultados, setResultados] = useState({});

  const timerRef = useRef(null);
  const concluiuRef = useRef(false);

  const tokens = useMemo(() => dividirTexto(passagePt), [passagePt]);
  const indicesPalavras = useMemo(
    () => tokens.map((t, i) => (!/^\s+$/.test(t) ? i : -1)).filter((i) => i >= 0),
    [tokens]
  );
  const tokenAtivo =
    palavraAtiva >= 0 && palavraAtiva < indicesPalavras.length
      ? indicesPalavras[palavraAtiva]
      : -1;

  const temVoz = typeof window !== "undefined" && "speechSynthesis" in window;

  function limparTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function pararLeitura() {
    limparTimer();
    if (temVoz) window.speechSynthesis.cancel();
    setLendo(false);
    setPalavraAtiva(-1);
  }

  function concluirLeitura() {
    limparTimer();
    setLendo(false);
    setPalavraAtiva(-1);
    if (!concluiuRef.current) {
      concluiuRef.current = true;
      setLeituraFeita(true);
    }
  }

  useEffect(() => {
    concluiuRef.current = false;
    setLeituraFeita(false);
    setMostrarTraducao(false);
    setAvisoTts("");
    setIndiceQ(0);
    setRespostas({});
    setResultados({});
    pararLeitura();
  }, [data]);

  useEffect(() => () => pararLeitura(), [temVoz]);

  function iniciarFallback(total, usarLento) {
    if (total <= 0) return;
    let atual = 0;
    setPalavraAtiva(0);
    timerRef.current = setInterval(() => {
      atual += 1;
      if (atual < total) setPalavraAtiva(atual);
      else concluirLeitura();
    }, usarLento ? 520 : 350);
  }

  function lerHistoria(usarLento = lento) {
    if (!passagePt) return;
    setAvisoTts("");

    if (!temVoz) {
      setAvisoTts("Voz não disponível neste dispositivo.");
      concluirLeitura();
      return;
    }

    pararLeitura();
    concluiuRef.current = false;

    const fala = new SpeechSynthesisUtterance(passagePt);
    fala.lang = lang;
    fala.rate = usarLento ? 0.75 : 0.96;

    const voz = encontrarVozIdioma(lang, window.speechSynthesis.getVoices());
    if (voz) fala.voice = voz;

    let recebeuLimite = false;

    fala.onstart = () => {
      setLendo(true);
      setPalavraAtiva(0);
      timerRef.current = setTimeout(() => {
        if (!recebeuLimite) iniciarFallback(indicesPalavras.length, usarLento);
      }, 650);
    };

    fala.onboundary = (ev) => {
      if (ev.name !== "word" || typeof ev.charIndex !== "number") return;
      recebeuLimite = true;
      clearTimeout(timerRef.current);

      let pos = 0;
      let encontrada = 0;
      for (let i = 0; i < indicesPalavras.length; i += 1) {
        const tok = tokens[indicesPalavras[i]];
        const inicio = passagePt.indexOf(tok, pos);
        const fim = inicio >= 0 ? inicio + tok.length : pos + tok.length;
        if (ev.charIndex <= fim) {
          encontrada = i;
          break;
        }
        if (inicio >= 0) pos = fim;
      }
      setPalavraAtiva(encontrada);
    };

    fala.onend = concluirLeitura;
    fala.onerror = concluirLeitura;

    try {
      window.speechSynthesis.speak(fala);
    } catch {
      concluirLeitura();
    }
  }

  const qSegura = Math.min(indiceQ, Math.max(questions.length - 1, 0));
  const questao = questions[qSegura] || null;
  const qId = questao?.id || `q-${qSegura}`;
  const respostaAtual = respostas[qId] || "";
  const resultadoAtual = resultados[qId] || null;

  function verificarResposta() {
    if (!questao) return;
    const limpa = normalizar(respostaAtual);
    if (!limpa) {
      setResultados((prev) => ({ ...prev, [qId]: { estado: "vazio" } }));
      return;
    }

    const chaves = Array.isArray(questao.keywords) ? questao.keywords : [];
    const achadas = chaves.filter((kw) => limpa.includes(normalizar(kw)));
    const ok =
      chaves.length === 0
        ? limpa.length >= 3
        : achadas.length >= Math.max(1, Math.ceil(chaves.length * 0.5));

    setResultados((prev) => ({
      ...prev,
      [qId]: { estado: ok ? "certo" : "rever" },
    }));
  }

  return (
    <section className="t1-ecra">
      <div className="t1-wrapper">
        <header className="t1-cabecalho">
          <div>
            <span className="t1-secao-tag">{sectionLabel}</span>
            <h1 className="t1-titulo-licao">{lessonTitle}</h1>
            {lessonDescription && <p className="t1-descricao-en">{lessonDescription}</p>}
          </div>

          <div className="t1-progresso-box">
            <span className="t1-progresso-texto">
              {leituraFeita ? `${questions.length}` : lendo ? "A ler..." : "1 / 2"}
            </span>
            <div className="t1-tracos">
              <span className="t1-traco ativo" />
              <span className={`t1-traco ${leituraFeita ? "ativo" : ""}`} />
            </div>
          </div>
        </header>

        <div className="t3-pilha">
          {/* Bloco 1: Passagem com destaque */}
          <article className="qd-cartao">
            <div className="t3-topo">
              <div>
                <h2 className="t3-titulo">{data.passageTitle || lessonTitle}</h2>
                {data.subtitleEn && <p className="qd-info-texto">{data.subtitleEn}</p>}
              </div>
              <span className="t3-status">
                {lendo ? "A ler..." : leituraFeita ? "Concluído" : "Pronto"}
              </span>
            </div>

            <div className="t3-passagem" aria-live="polite">
              <p className="t3-texto">
                {tokens.map((tok, i) => {
                  if (/^\s+$/.test(tok)) return <span key={i}>{tok}</span>;
                  const ativa = lendo && i === tokenAtivo;
                  return (
                    <span key={i} className={`t3-palavra ${ativa ? "ativa" : ""}`}>
                      {tok}
                    </span>
                  );
                })}
              </p>

              {mostrarTraducao && passageEn && (
                <p className="t3-traducao">{passageEn}</p>
              )}
            </div>

            <div className="t3-acoes">
              {!lendo ? (
                <button
                  type="button"
                  className="qd-botao qd-botao-principal"
                  onClick={() => lerHistoria(lento)}
                  disabled={!passagePt}
                >
                  {leituraFeita ? "Ouvir de novo" : "Ler história"}
                </button>
              ) : (
                <button
                  type="button"
                  className="qd-botao qd-botao-ativo"
                  onClick={pararLeitura}
                >
                  Parar
                </button>
              )}

              <button
                type="button"
                className={`qd-botao ${lento ? "qd-botao-ativo" : ""}`}
                onClick={() => setLento((v) => !v)}
              >
                {lento ? "0.7x" : "1x"}
              </button>

              {passageEn && (
                <button
                  type="button"
                  className="qd-botao"
                  onClick={() => setMostrarTraducao((m) => !m)}
                >
                  {mostrarTraducao ? "Ocultar" : "Tradução"}
                </button>
              )}

              {!leituraFeita && !lendo && (
                <button
                  type="button"
                  className="qd-botao"
                  onClick={concluirLeitura}
                >
                  Mostrar perguntas
                </button>
              )}
            </div>

            {avisoTts && <p className="t3-aviso">{avisoTts}</p>}
          </article>

          {/* Bloco 2: Perguntas escritas */}
          {!leituraFeita ? (
            <div className="t3-espera">
              <p className="qd-info-texto">
                {lendo ? "A ler..." : "Conclua a leitura para responder."}
              </p>
            </div>
          ) : !questao ? (
            <article className="qd-cartao">
              <p className="qd-info-texto">—</p>
            </article>
          ) : (
            <article className="qd-cartao t3-revelar">
              <div className="t3-topo">
                <div>
                  <h3 className="t3-titulo">
                    {qSegura + 1} / {questions.length}
                  </h3>
                </div>
                <span className="t3-selo">{lang}</span>
              </div>

              {questions.length > 1 && (
                <div className="t3-abas" role="tablist">
                  {questions.map((item, i) => (
                    <button
                      key={item.id || i}
                      type="button"
                      role="tab"
                      aria-selected={i === qSegura}
                      className={`t3-aba ${i === qSegura ? "ativa" : ""}`}
                      onClick={() => setIndiceQ(i)}
                      disabled={isSaving}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              )}

              <div className="t3-caixa">
                <p className="t3-pergunta">{questao.questionPt || questao.questionEn}</p>
                {questao.questionEn && questao.questionPt && (
                  <p className="t3-traducao-curta">{questao.questionEn}</p>
                )}
              </div>

              <div className="t3-campo">
                <textarea
                  className="t3-textarea"
                  rows={4}
                  placeholder={questao.placeholder || ""}
                  value={respostaAtual}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRespostas((prev) => ({ ...prev, [qId]: val }));
                    setResultados((prev) => {
                      const copia = { ...prev };
                      delete copia[qId];
                      return copia;
                    });
                  }}
                />
              </div>

              {resultadoAtual && (
                <div
                  className={`t3-feedback ${
                    resultadoAtual.estado === "certo" ? "certo" : "rever"
                  }`}
                >
                  {resultadoAtual.estado === "vazio" && (
                    <p className="t3-feedback-titulo">—</p>
                  )}
                  {resultadoAtual.estado === "certo" && (
                    <>
                      <p className="t3-feedback-titulo">OK</p>
                      {questao.sampleAnswer && (
                        <p className="t3-feedback-texto">{questao.sampleAnswer}</p>
                      )}
                    </>
                  )}
                  {resultadoAtual.estado === "rever" && (
                    <>
                      <p className="t3-feedback-titulo">Rever</p>
                      {questao.hintEn && (
                        <p className="t3-feedback-texto">{questao.hintEn}</p>
                      )}
                      {questao.sampleAnswer && (
                        <p className="t3-feedback-texto">{questao.sampleAnswer}</p>
                      )}
                    </>
                  )}
                </div>
              )}

              <div className="t3-acoes">
                <button
                  type="button"
                  className="qd-botao qd-botao-principal"
                  onClick={verificarResposta}
                >
                  Verificar
                </button>
                {respostaAtual && (
                  <button
                    type="button"
                    className="qd-botao"
                    onClick={() => {
                      setRespostas((prev) => ({ ...prev, [qId]: "" }));
                      setResultados((prev) => {
                        const copia = { ...prev };
                        delete copia[qId];
                        return copia;
                      });
                    }}
                  >
                    Limpar
                  </button>
                )}
              </div>

              {(questions.length > 1 || onLessonAdvance) && (
                <div className="qd-barra-controles">
                  {questions.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="qd-botao"
                        onClick={() => setIndiceQ((i) => Math.max(i - 1, 0))}
                        disabled={qSegura === 0 || isSaving}
                      >
                        Voltar
                      </button>
                      <span className="qd-info-texto">
                        {qSegura + 1} / {questions.length}
                      </span>
                    </>
                  )}
                  <button
                    type="button"
                    className="qd-botao qd-botao-principal"
                    onClick={() => {
                      if (isSaving) return;
                      if (qSegura === questions.length - 1) onLessonAdvance?.();
                      else setIndiceQ((i) => Math.min(i + 1, questions.length - 1));
                    }}
                    disabled={isSaving || (qSegura === questions.length - 1 && !onLessonAdvance)}
                  >
                    {isSaving ? "A guardar..." : "Avançar"}
                  </button>
                </div>
              )}
            </article>
          )}
        </div>
      </div>
    </section>
  );
}