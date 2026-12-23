"use client";

import { useEffect, useState } from "react";
import "@/app/styles/template5.css";
import { encontrarVozIdioma } from "../components/SpeechLang";

export default function Template5({
  sectionLabel = "5. Gramática · Tabelas e Contraste",
  lessonTitle = "Comparação e Tabelas",
  lessonDescription = "",
  lesson = {},
  lang = "pt-PT",
  onLessonAdvance,
  isSaving = false,
}) {
  const topics = Array.isArray(lesson?.topics) ? lesson.topics : [];
  const [indice, setIndice] = useState(0);
  const [linhaTocando, setLinhaTocando] = useState(null);
  const [ladoTocando, setLadoTocando] = useState(null);
  const [escolhaId, setEscolhaId] = useState(null);

  const temVoz = typeof window !== "undefined" && "speechSynthesis" in window;

  function pararVoz() {
    if (temVoz) window.speechSynthesis.cancel();
    setLinhaTocando(null);
    setLadoTocando(null);
  }

  useEffect(() => {
    setIndice(0);
    setEscolhaId(null);
    pararVoz();
  }, [lesson]);

  useEffect(() => {
    setEscolhaId(null);
    pararVoz();
  }, [indice]);

  useEffect(() => () => pararVoz(), [temVoz]);

  if (!topics.length) {
    return (
      <section className="t1-ecra">
        <div className="t1-wrapper">
          <header className="t1-cabecalho">
            <div>
              <span className="t1-secao-tag">{sectionLabel}</span>
              <h1 className="t1-titulo-licao">{lessonTitle}</h1>
              <p className="t1-descricao-en">{lessonDescription}</p>
            </div>
          </header>
        </div>
      </section>
    );
  }

  const indiceSeguro = Math.min(indice, topics.length - 1);
  const topico = topics[indiceSeguro] || topics[0];
  const rows = Array.isArray(topico.rows) ? topico.rows : [];
  const cabecalhos =
    Array.isArray(topico.columns) && topico.columns.length > 0
      ? topico.columns
      : ["Contexto", "Português", "Som"];

  const leftSide = topico.leftSide || null;
  const rightSide = topico.rightSide || null;
  const contrastNote = topico.contrastNote || "";
  const contrastCheck = topico.contrastCheck || null;
  const opcoesTeste = Array.isArray(contrastCheck?.options) ? contrastCheck.options : [];
  const selecionada = opcoesTeste.find((o) => o.id === escolhaId) || null;
  const acertouTeste = selecionada ? selecionada.id === contrastCheck?.correctId : null;

  function falarLinha(linha, idx, evento) {
    evento?.stopPropagation();
    const texto = linha.speakPt || linha.pt || linha.col2 || linha.col1;
    if (!texto || !temVoz) return;

    pararVoz();
    const fala = new SpeechSynthesisUtterance(texto);
    fala.lang = lang;
    fala.rate = 0.9;

    const voz = encontrarVozIdioma(lang, window.speechSynthesis.getVoices());
    if (voz) fala.voice = voz;

    fala.onstart = () => setLinhaTocando(idx);
    fala.onend = () => setLinhaTocando(null);
    fala.onerror = () => setLinhaTocando(null);

    window.speechSynthesis.speak(fala);
  }

  function falarLado(texto, chave) {
    if (!texto || !temVoz) return;
    pararVoz();
    const fala = new SpeechSynthesisUtterance(texto);
    fala.lang = lang;
    fala.rate = 0.92;
    fala.onstart = () => setLadoTocando(chave);
    fala.onend = () => setLadoTocando(null);
    fala.onerror = () => setLadoTocando(null);
    window.speechSynthesis.speak(fala);
  }

  function responderContraste(opcao) {
    setEscolhaId(opcao.id);
    if (opcao.speakPt || opcao.label) {
      falarLado(opcao.speakPt || opcao.label, `check-${opcao.id}`);
    }
  }

  function voltarTopico() {
    if (indiceSeguro <= 0 || isSaving) return;
    setIndice(indiceSeguro - 1);
  }

  function avancarTopico() {
    if (isSaving) return;
    if (indiceSeguro < topics.length - 1) setIndice(indiceSeguro + 1);
    else onLessonAdvance?.();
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
              {indiceSeguro + 1} / {topics.length}
            </span>
            <div className="t1-tracos">
              {topics.map((_, i) => (
                <span key={i} className={`t1-traco ${i <= indiceSeguro ? "ativo" : ""}`} />
              ))}
            </div>
          </div>
        </header>

        <div className="t5-grade">
          {/* Bloco 1: Tabela comparativa */}
          <article className="qd-cartao">
            <div>
              <div className="t5-topo">
                <div>
                  <h2 className="t5-titulo">{topico.tableTitle || lessonTitle}</h2>
                  {topico.tableHint && <p className="qd-info-texto">{topico.tableHint}</p>}
                </div>
                <span className="t5-idioma">{lang}</span>
              </div>

              {rows.length > 0 ? (
                <div className="t5-tabela-wrap">
                  <table className="t5-tabela">
                    <thead>
                      <tr>
                        {cabecalhos.map((col, i) => (
                          <th key={i}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((linha, idx) => {
                        const tocando = linhaTocando === idx;
                        const celula1 = linha.col1 ?? linha.en ?? "";
                        const celula2 = linha.col2 ?? linha.pt ?? "";
                        const podeOuvir = Boolean(
                          linha.speakPt || linha.pt || linha.col2 || linha.col1
                        );
                        return (
                          <tr
                            key={linha.id || idx}
                            className={`t5-linha ${tocando ? "ativa" : ""}`}
                            onClick={(e) => falarLinha(linha, idx, e)}
                          >
                            <td>{celula1}</td>
                            <td className="t5-destaque">{celula2}</td>
                            <td>
                              <button
                                type="button"
                                className="t5-som-btn"
                                onClick={(e) => falarLinha(linha, idx, e)}
                                disabled={!podeOuvir || !temVoz}
                              >
                                {tocando ? "..." : "Som"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="qd-info-texto t5-vazio">—</p>
              )}
            </div>

            {!temVoz && <p className="t5-aviso">—</p>}
          </article>

          {/* Bloco 2: Comparação lado a lado + teste */}
          <article className="qd-cartao">
            <div>
              <div className="t5-topo">
                <h3 className="t5-titulo">{topico.compareTitle || "Contraste"}</h3>
                <span className="t5-tag">OK</span>
              </div>

              <div className="t5-comparacao">
                {leftSide && (
                  <div className="t5-lado">
                    <div>
                      <span className="t5-rotulo">{leftSide.label || "A"}</span>
                      <p className="t5-lado-pt">{leftSide.pt}</p>
                      {leftSide.en && <p className="t5-lado-en">{leftSide.en}</p>}
                    </div>
                    {(leftSide.speakPt || leftSide.pt) && (
                      <button
                        type="button"
                        className="qd-botao"
                        onClick={() => falarLado(leftSide.speakPt || leftSide.pt, "left")}
                        disabled={!temVoz}
                      >
                        {ladoTocando === "left" ? "..." : "A"}
                      </button>
                    )}
                  </div>
                )}

                {rightSide && (
                  <div className="t5-lado contraste">
                    <div>
                      <span className="t5-rotulo">{rightSide.label || "B"}</span>
                      <p className="t5-lado-pt">{rightSide.pt}</p>
                      {rightSide.en && <p className="t5-lado-en">{rightSide.en}</p>}
                    </div>
                    {(rightSide.speakPt || rightSide.pt) && (
                      <button
                        type="button"
                        className="qd-botao qd-botao-principal"
                        onClick={() => falarLado(rightSide.speakPt || rightSide.pt, "right")}
                        disabled={!temVoz}
                      >
                        {ladoTocando === "right" ? "..." : "B"}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {contrastNote && (
                <div className="t5-nota">
                  <p className="t5-nota-texto">{contrastNote}</p>
                </div>
              )}

              {contrastCheck && opcoesTeste.length > 0 && (
                <div className="t5-teste">
                  {contrastCheck.promptEn && (
                    <p className="qd-info-texto">{contrastCheck.promptEn}</p>
                  )}

                  <div className="t5-teste-botoes">
                    {opcoesTeste.map((op) => {
                      const estado =
                        op.id === escolhaId
                          ? op.id === contrastCheck.correctId
                            ? "certa"
                            : "errada"
                          : "";
                      return (
                        <button
                          key={op.id}
                          type="button"
                          className={`t5-opcao ${estado}`}
                          onClick={() => responderContraste(op)}
                        >
                          {op.label}
                        </button>
                      );
                    })}
                  </div>

                  {selecionada && (
                    <div className={`t5-feedback ${acertouTeste ? "certa" : "errada"}`}>
                      <p className="t5-feedback-titulo">
                        {acertouTeste ? "Certo" : "Rever"}
                      </p>
                      {contrastCheck.explanationEn && (
                        <p className="t5-feedback-texto">{contrastCheck.explanationEn}</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="qd-barra-controles">
              <button
                type="button"
                className="qd-botao"
                onClick={voltarTopico}
                disabled={indiceSeguro === 0 || isSaving}
              >
                Voltar
              </button>

              <span className="qd-info-texto">
                {indiceSeguro + 1} / {topics.length}
              </span>

              <button
                type="button"
                className="qd-botao qd-botao-principal"
                onClick={avancarTopico}
                disabled={
                  isSaving || (indiceSeguro === topics.length - 1 && !onLessonAdvance)
                }
              >
                {isSaving ? "A guardar..." : "Avançar"}
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}