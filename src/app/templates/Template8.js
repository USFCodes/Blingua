"use client";

import { useEffect, useMemo, useState } from "react";
import "@/app/styles/template8.css";
import { encontrarVozIdioma } from "../components/SpeechLang";

export default function Template8({
  sectionLabel = "8. Palavras · Cartões com Imagem",
  lessonTitle = "Virar Imagens para Aprender",
  lessonDescription = "",
  lesson = {},
  lang = "pt-PT",
  onLessonAdvance,
  isSaving = false,
}) {
  const sets = Array.isArray(lesson?.sets) ? lesson.sets : [];

  const [indiceSet, setIndiceSet] = useState(0);
  const [descobertos, setDescobertos] = useState({});
  const [viradas, setViradas] = useState({});
  const [tocandoId, setTocandoId] = useState(null);
  const [indiceAlvo, setIndiceAlvo] = useState(0);
  const [escolhaId, setEscolhaId] = useState(null);

  const temVoz = typeof window !== "undefined" && "speechSynthesis" in window;

  function pararVoz() {
    if (temVoz) window.speechSynthesis.cancel();
    setTocandoId(null);
  }

  useEffect(() => {
    setIndiceSet(0);
    setDescobertos({});
  }, [lesson]);

  useEffect(() => {
    setViradas({});
    setIndiceAlvo(0);
    setEscolhaId(null);
    pararVoz();
  }, [indiceSet, lesson]);

  useEffect(() => () => pararVoz(), [temVoz]);

  const indiceSeguro = Math.min(indiceSet, Math.max(sets.length - 1, 0));
  const setAtual = sets[indiceSeguro] || null;
  const cards = useMemo(
    () => (Array.isArray(setAtual?.cards) ? setAtual.cards : []),
    [setAtual]
  );

  const alvoCard = useMemo(() => {
    if (!cards.length) return null;
    return cards[indiceAlvo % cards.length] || cards[0];
  }, [cards, indiceAlvo]);

  if (!sets.length || !setAtual) {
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

  const totalDescobertos = cards.filter((c, i) => Boolean(descobertos[c.id || `card-${i}`])).length;
  const totalViradas = Object.values(viradas).filter(Boolean).length;

  function falar(texto, chave) {
    if (!texto || !temVoz) return;
    pararVoz();

    const fala = new SpeechSynthesisUtterance(texto);
    fala.lang = lang;
    fala.rate = 0.9;

    const voz = encontrarVozIdioma(lang, window.speechSynthesis.getVoices());
    if (voz) fala.voice = voz;

    fala.onstart = () => setTocandoId(chave);
    fala.onend = () => setTocandoId(null);
    fala.onerror = () => setTocandoId(null);

    window.speechSynthesis.speak(fala);
  }

  function alternarCarta(card, idx) {
    const chave = card.id || `card-${idx}`;
    const jaVirada = Boolean(viradas[chave]);

    setViradas((prev) => ({ ...prev, [chave]: !jaVirada }));

    if (!jaVirada) {
      setDescobertos((prev) => ({ ...prev, [chave]: true }));
      falar(card.speakPt || card.wordPt, chave);
    } else {
      pararVoz();
    }
  }

  function virarTodas() {
    const proximo = {};
    const descobertosSet = { ...descobertos };
    cards.forEach((c, i) => {
      const chave = c.id || `card-${i}`;
      proximo[chave] = true;
      descobertosSet[chave] = true;
    });
    setViradas(proximo);
    setDescobertos(descobertosSet);
  }

  function esconderTodas() {
    setViradas({});
    pararVoz();
  }

  function escolherOpcao(card, idx) {
    const id = card.id || card.wordPt || `opt-${idx}`;
    setEscolhaId(id);
    falar(card.speakPt || card.wordPt, `quiz-${id}`);
  }

  function voltarSet() {
    if (indiceSeguro <= 0 || isSaving) return;
    setIndiceSet(indiceSeguro - 1);
  }

  function avancarSet() {
    if (isSaving) return;
    if (indiceSeguro < sets.length - 1) setIndiceSet(indiceSeguro + 1);
    else onLessonAdvance?.();
  }

  const alvoId = alvoCard ? alvoCard.id || alvoCard.wordPt : null;
  const acertou = escolhaId ? escolhaId === alvoId : null;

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
              {indiceSeguro + 1} / {sets.length} · {totalDescobertos}/{cards.length}
            </span>
            <div className="t1-tracos">
              {sets.map((_, i) => (
                <span key={i} className={`t1-traco ${i <= indiceSeguro ? "ativo" : ""}`} />
              ))}
            </div>
          </div>
        </header>

        <div className="t8-grade">
          {/* Bloco 1: Cartões com imagem */}
          <article className="qd-cartao">
            <div>
              <div className="t8-topo">
                <h2 className="t8-titulo">{setAtual.setTitle || lessonTitle}</h2>
                <span className="t8-idioma">
                  {totalViradas} / {cards.length}
                </span>
              </div>

              {cards.length > 0 ? (
                <div className="t8-cartoes">
                  {cards.map((card, idx) => {
                    const chave = card.id || `card-${idx}`;
                    const virada = Boolean(viradas[chave]);
                    const tocando = tocandoId === chave;

                    return (
                      <div key={chave} className="t8-cena">
                        <div className={`t8-carta ${virada ? "virada" : ""}`}>
                          <button
                            type="button"
                            aria-pressed={virada}
                            className="t8-face frente"
                            onClick={() => alternarCarta(card, idx)}
                          >
                            <div className="t8-imagem-wrap">
                              {card.imageUrl ? (
                                <img
                                  src={card.imageUrl}
                                  alt={card.imageAlt || card.wordEn || ""}
                                  className="t8-imagem"
                                />
                              ) : (
                                <span className="t8-sem-foto">
                                  {card.wordEn || `#${idx + 1}`}
                                </span>
                              )}
                            </div>
                            <div className="t8-frente-barra">
                              <span className="t8-num">#{idx + 1}</span>
                              <span className="t8-dica">{virada ? "OK" : "Virar"}</span>
                            </div>
                          </button>

                          <div className="t8-face verso">
                            <div>
                              <div className="t8-verso-topo">
                                <span className="t8-tag">PT</span>
                                {card.pos && <span className="t8-pos">{card.pos}</span>}
                              </div>
                              <p className="t8-palavra">{card.wordPt}</p>
                              {card.wordEn && <p className="t8-traducao">{card.wordEn}</p>}
                            </div>
                            <div className="t8-verso-rodape">
                              <button
                                type="button"
                                className="t8-som-btn"
                                onClick={() => falar(card.speakPt || card.wordPt, chave)}
                              >
                                {tocando ? "..." : "Som"}
                              </button>
                              <button
                                type="button"
                                className="t8-voltar-btn"
                                onClick={() => alternarCarta(card, idx)}
                              >
                                Voltar
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="qd-info-texto t8-vazio">—</p>
              )}
            </div>

            {cards.length > 0 && (
              <div className="t8-acoes">
                <button type="button" className="qd-botao" onClick={virarTodas}>
                  Virar todas
                </button>
                <button type="button" className="qd-botao" onClick={esconderTodas}>
                  Mostrar imagens
                </button>
              </div>
            )}
          </article>

          {/* Bloco 2: Escutar e escolher */}
          <article className="qd-cartao">
            <div>
              <div className="t8-topo">
                <h3 className="t8-titulo">Quiz</h3>
                <span className="t8-tag">{lang}</span>
              </div>

              {alvoCard ? (
                <>
                  <div className="t8-desafio">
                    {alvoCard.wordEn && (
                      <p className="t8-pista">{alvoCard.wordEn}</p>
                    )}
                    <div className="t8-acoes">
                      <button
                        type="button"
                        className="qd-botao qd-botao-principal"
                        onClick={() => falar(alvoCard.speakPt || alvoCard.wordPt, "alvo")}
                        disabled={!temVoz}
                      >
                        Ouvir
                      </button>
                      <button
                        type="button"
                        className="qd-botao"
                        onClick={() => {
                          setEscolhaId(null);
                          setIndiceAlvo((i) => (i + 1) % cards.length);
                        }}
                      >
                        Nova
                      </button>
                    </div>
                  </div>

                  <div className="t8-opcoes">
                    {cards.map((card, idx) => {
                      const id = card.id || card.wordPt || `opt-${idx}`;
                      const estado =
                        escolhaId === id ? (id === alvoId ? "certa" : "errada") : "";
                      return (
                        <button
                          key={id}
                          type="button"
                          className={`t8-opcao ${estado}`}
                          onClick={() => escolherOpcao(card, idx)}
                        >
                          {card.wordPt}
                        </button>
                      );
                    })}
                  </div>

                  {escolhaId && (
                    <div className={`t8-feedback ${acertou ? "certa" : "errada"}`}>
                      <p className="t8-feedback-titulo">
                        {acertou ? `${alvoCard.wordPt}` : "Rever"}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <p className="qd-info-texto t8-vazio">—</p>
              )}
            </div>

            <div className="qd-barra-controles">
              <button
                type="button"
                className="qd-botao"
                onClick={voltarSet}
                disabled={indiceSeguro === 0 || isSaving}
              >
                Voltar
              </button>

              <span className="qd-info-texto">
                {indiceSeguro + 1} / {sets.length}
              </span>

              <button
                type="button"
                className="qd-botao qd-botao-principal"
                onClick={avancarSet}
                disabled={
                  isSaving || (indiceSeguro === sets.length - 1 && !onLessonAdvance)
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