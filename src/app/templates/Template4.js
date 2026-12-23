"use client";

import { useEffect, useState } from "react";
import "@/app/styles/template4.css";
import { encontrarVozIdioma } from "../components/SpeechLang";

export default function Template4({
  sectionLabel = "4. Gramática · Regras e Sons",
  lessonTitle = "Regras Essenciais",
  lessonDescription = "",
  lesson = {},
  lang = "pt-PT",
  onLessonAdvance,
  isSaving = false,
}) {
  const rules = Array.isArray(lesson?.rules) ? lesson.rules : [];
  const [indice, setIndice] = useState(0);
  const [tocandoId, setTocandoId] = useState(null);
  const [escolhidaId, setEscolhidaId] = useState(null);

  const temVoz = typeof window !== "undefined" && "speechSynthesis" in window;

  function pararVoz() {
    if (temVoz) window.speechSynthesis.cancel();
    setTocandoId(null);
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

  if (!rules.length) {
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

  const indiceSeguro = Math.min(indice, rules.length - 1);
  const regra = rules[indiceSeguro] || rules[0];
  const examples = Array.isArray(regra.examples) ? regra.examples : [];
  const practice = regra.practice || null;
  const options = Array.isArray(practice?.options) ? practice.options : [];
  const escolhida = options.find((o) => o.id === escolhidaId) || null;
  const acertou = escolhida ? escolhida.id === practice?.correctId : null;

  function falarExemplo(item, idx) {
    const texto = item.speakPt || item.pt;
    if (!texto || !temVoz) return;

    pararVoz();
    const fala = new SpeechSynthesisUtterance(texto);
    fala.lang = lang;
    fala.rate = 0.9;

    const voz = encontrarVozIdioma(lang, window.speechSynthesis.getVoices());
    if (voz) fala.voice = voz;

    const chave = item.id || idx;
    fala.onstart = () => setTocandoId(chave);
    fala.onend = () => setTocandoId(null);
    fala.onerror = () => setTocandoId(null);

    window.speechSynthesis.speak(fala);
  }

  function escolherOpcao(opcao) {
    setEscolhidaId(opcao.id);
    const base = practice?.fullSentencePt || practice?.sentencePt || "";
    if (!base || !temVoz) return;

    pararVoz();
    const fala = new SpeechSynthesisUtterance(base.replace("___", opcao.label));
    fala.lang = lang;
    fala.rate = 0.92;
    window.speechSynthesis.speak(fala);
  }

  function voltarRegra() {
    if (indiceSeguro <= 0 || isSaving) return;
    setIndice(indiceSeguro - 1);
  }

  function avancarRegra() {
    if (isSaving) return;
    if (indiceSeguro < rules.length - 1) setIndice(indiceSeguro + 1);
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
              {indiceSeguro + 1} / {rules.length}
            </span>
            <div className="t1-tracos">
              {rules.map((_, i) => (
                <span key={i} className={`t1-traco ${i <= indiceSeguro ? "ativo" : ""}`} />
              ))}
            </div>
          </div>
        </header>

        <div className="t4-grade">
          {/* Bloco 1: Regra e exemplos */}
          <article className="qd-cartao">
            <div>
              <div className="t4-topo">
                <h2 className="t4-titulo">{regra.ruleTitle || lessonTitle}</h2>
                <span className="t4-idioma">{lang}</span>
              </div>

              {regra.explanationEn && (
                <p className="t4-explicacao">{regra.explanationEn}</p>
              )}

              {regra.formula && (
                <div className="t4-formula">{regra.formula}</div>
              )}

              {examples.length > 0 && (
                <div className="t4-exemplos">
                  {examples.map((item, idx) => {
                    const chave = item.id || idx;
                    const tocando = tocandoId === chave;
                    return (
                      <button
                        key={chave}
                        type="button"
                        className={`t4-exemplo ${tocando ? "ativa" : ""}`}
                        onClick={() => falarExemplo(item, idx)}
                        disabled={!temVoz}
                      >
                        <div className="t4-exemplo-topo">
                          <span className="t4-exemplo-pt">{item.pt}</span>
                          <span className="t4-som">{tocando ? "..." : "Som"}</span>
                        </div>
                        {item.en && <span className="t4-exemplo-en">{item.en}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {!temVoz && <p className="t4-aviso">—</p>}
          </article>

          {/* Bloco 2: Prática e navegação */}
          <article className="qd-cartao">
            <div>
              <div className="t4-topo">
                <h3 className="t4-titulo">{practice?.instructionEn || "Prática"}</h3>
                <span className="t4-tag">OK</span>
              </div>

              {practice ? (
                <>
                  <div className="t4-caixa">
                    <p className="t4-frase">{fraseExibida}</p>
                    {practice.meaningEn && (
                      <p className="t4-traducao">{practice.meaningEn}</p>
                    )}
                  </div>

                  <div className="t4-opcoes">
                    {options.map((opcao) => {
                      const selecionada = opcao.id === escolhidaId;
                      const estado = selecionada
                        ? opcao.id === practice.correctId
                          ? "certa"
                          : "errada"
                        : "";
                      return (
                        <button
                          key={opcao.id}
                          type="button"
                          className={`t4-opcao ${estado}`}
                          onClick={() => escolherOpcao(opcao)}
                        >
                          {opcao.label}
                        </button>
                      );
                    })}
                  </div>

                  {escolhida && (
                    <div className={`t4-feedback ${acertou ? "certa" : "errada"}`}>
                      <p className="t4-feedback-titulo">{acertou ? "Certo" : "Rever"}</p>
                      {practice.explanationEn && (
                        <p className="t4-feedback-texto">{practice.explanationEn}</p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="qd-info-texto">—</p>
              )}
            </div>

            <div className="qd-barra-controles">
              <button
                type="button"
                className="qd-botao"
                onClick={voltarRegra}
                disabled={indiceSeguro === 0 || isSaving}
              >
                Voltar
              </button>

              <span className="qd-info-texto">
                {indiceSeguro + 1} / {rules.length}
              </span>

              <button
                type="button"
                className="qd-botao qd-botao-principal"
                onClick={avancarRegra}
                disabled={
                  isSaving || (indiceSeguro === rules.length - 1 && !onLessonAdvance)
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