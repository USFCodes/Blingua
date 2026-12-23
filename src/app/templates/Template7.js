"use client";

import { useEffect, useState } from "react";
import "@/app/styles/template7.css";
import { encontrarVozIdioma } from "../components/SpeechLang";

export default function Template7({
  sectionLabel = "7. Conjugação · Verbos e Padrões",
  lessonTitle = "Como os Verbos Mudam",
  lessonDescription = "",
  lesson = {},
  lang = "pt-PT",
  onLessonAdvance,
  isSaving = false,
}) {
  const verbs = Array.isArray(lesson?.verbs) ? lesson.verbs : [];

  const [indice, setIndice] = useState(0);
  const [tocandoChave, setTocandoChave] = useState(null);
  const [escolhidaId, setEscolhidaId] = useState(null);

  const temVoz = typeof window !== "undefined" && "speechSynthesis" in window;

  function pararVoz() {
    if (temVoz) window.speechSynthesis.cancel();
    setTocandoChave(null);
  }

  useEffect(() => {
    setIndice(0);
    setEscolhidaId(null);
    pararVoz();
  }, [lesson]);

  useEffect(() => {
    setEscolhidaId(null);
    pararVoz();
  }, [indice]);

  useEffect(() => () => pararVoz(), [temVoz]);

  if (!verbs.length) {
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

  const indiceSeguro = Math.min(indice, verbs.length - 1);
  const verbo = verbs[indiceSeguro] || verbs[0];
  const forms = Array.isArray(verbo.forms) ? verbo.forms : [];
  const daily = verbo.dailyExample || null;
  const practice = verbo.practice || null;
  const notes = Array.isArray(verbo.notes) ? verbo.notes : [];
  const options = Array.isArray(practice?.options) ? practice.options : [];
  const escolhida = options.find((o) => o.id === escolhidaId) || null;
  const acertou = escolhida ? escolhida.id === practice?.correctId : null;

  function falar(texto, chave) {
    if (!texto || !temVoz) return;
    pararVoz();

    const msg = new SpeechSynthesisUtterance(texto);
    msg.lang = lang;
    msg.rate = 0.9;

    const voz = encontrarVozIdioma(lang, window.speechSynthesis.getVoices());
    if (voz) msg.voice = voz;

    msg.onstart = () => setTocandoChave(chave);
    msg.onend = () => setTocandoChave(null);
    msg.onerror = () => setTocandoChave(null);

    window.speechSynthesis.speak(msg);
  }

  function responder(opcao) {
    setEscolhidaId(opcao.id);
    const base = practice?.sentencePt || "";
    if (!base || !temVoz) return;
    falar(base.replace("___", opcao.label), `practice-${opcao.id}`);
  }

  function voltarVerbo() {
    if (indiceSeguro <= 0 || isSaving) return;
    setIndice(indiceSeguro - 1);
  }

  function avancarVerbo() {
    if (isSaving) return;
    if (indiceSeguro < verbs.length - 1) setIndice(indiceSeguro + 1);
    else onLessonAdvance?.();
  }

  const fraseExibida =
    escolhida && practice?.sentencePt
      ? practice.sentencePt.replace("___", escolhida.label)
      : practice?.sentencePt || "";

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
              {indiceSeguro + 1} / {verbs.length}
            </span>
            <div className="t1-tracos">
              {verbs.map((_, i) => (
                <span key={i} className={`t1-traco ${i <= indiceSeguro ? "ativo" : ""}`} />
              ))}
            </div>
          </div>
        </header>

        <div className="t7-grade">
          {/* Bloco 1: Significado, formas e exemplo */}
          <article className="qd-cartao">
            <div>
              <div className="t7-topo">
                <div>
                  <h2 className="t7-titulo">
                    {verbo.verbPt} {verbo.tenseLabel ? `· ${verbo.tenseLabel}` : ""}
                  </h2>
                  {verbo.meaningEn && <p className="t7-significado">{verbo.meaningEn}</p>}
                </div>
                <span className="t7-idioma">{lang}</span>
              </div>

              {verbo.howItWorksEn && <p className="t7-explicacao">{verbo.howItWorksEn}</p>}

              {(verbo.stem || verbo.endingPattern) && (
                <div className="t7-base">
                  {verbo.stem && <span className="t7-base-pill">{verbo.stem}</span>}
                  {verbo.endingPattern && <span>{verbo.endingPattern}</span>}
                </div>
              )}

              {forms.length > 0 && (
                <div className="t7-formas">
                  {forms.map((f, idx) => {
                    const chave = f.id || `form-${idx}`;
                    const tocando = tocandoChave === chave;
                    const falaTexto = f.speakPt || `${f.pronoun} ${f.conjugated}`;
                    return (
                      <button
                        key={chave}
                        type="button"
                        className={`t7-forma ${tocando ? "ativa" : ""}`}
                        onClick={() => falar(falaTexto, chave)}
                        disabled={!temVoz}
                      >
                        <div>
                          <span className="t7-pronome">{f.pronoun}</span>
                          <span className="t7-conjugada">{f.conjugated}</span>
                        </div>
                        <span className="t7-som">{tocando ? "..." : "Som"}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {daily && (
                <div className="t7-exemplo">
                  <div className="t7-exemplo-topo">
                    <span className="t7-exemplo-rotulo">{daily.contextEn || ""}</span>
                    <button
                      type="button"
                      className="t7-som-btn"
                      onClick={() => falar(daily.speakPt || daily.pt, "daily")}
                      disabled={!temVoz}
                    >
                      {tocandoChave === "daily" ? "..." : "Som"}
                    </button>
                  </div>
                  <p className="t7-exemplo-pt">{daily.pt}</p>
                  {daily.en && <p className="t7-exemplo-en">{daily.en}</p>}
                </div>
              )}
            </div>

            {!temVoz && <p className="t7-aviso">—</p>}
          </article>

          {/* Bloco 2: Prática, notas e navegação */}
          <article className="qd-cartao">
            <div>
              <div className="t7-topo">
                <h3 className="t7-titulo">{practice?.promptEn || "Prática"}</h3>
                <span className="t7-tag">OK</span>
              </div>

              {practice ? (
                <>
                  <div className="t7-caixa">
                    <p className="t7-frase">{fraseExibida}</p>
                    {practice.meaningEn && <p className="t7-traducao">{practice.meaningEn}</p>}
                  </div>

                  {options.length > 0 && (
                    <div className="t7-opcoes">
                      {options.map((op) => {
                        const estado =
                          op.id === escolhidaId
                            ? op.id === practice.correctId
                              ? "certa"
                              : "errada"
                            : "";
                        return (
                          <button
                            key={op.id}
                            type="button"
                            className={`t7-opcao ${estado}`}
                            onClick={() => responder(op)}
                          >
                            {op.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {escolhida && (
                    <div className={`t7-feedback ${acertou ? "certa" : "errada"}`}>
                      <p className="t7-feedback-titulo">{acertou ? "Certo" : "Rever"}</p>
                      {practice.explanationEn && (
                        <p className="t7-feedback-texto">{practice.explanationEn}</p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="qd-info-texto t7-vazio">—</p>
              )}

              {notes.length > 0 && (
                <div className="t7-notas">
                  <ul className="t7-notas-lista">
                    {notes.map((nota, i) => (
                      <li key={i}>{nota}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="qd-barra-controles">
              <button
                type="button"
                className="qd-botao"
                onClick={voltarVerbo}
                disabled={indiceSeguro === 0 || isSaving}
              >
                Voltar
              </button>

              <span className="qd-info-texto">
                {indiceSeguro + 1} / {verbs.length}
              </span>

              <button
                type="button"
                className="qd-botao qd-botao-principal"
                onClick={avancarVerbo}
                disabled={
                  isSaving || (indiceSeguro === verbs.length - 1 && !onLessonAdvance)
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