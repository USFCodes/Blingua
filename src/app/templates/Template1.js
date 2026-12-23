"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import "@/app/styles/template.css";
import "@/app/styles/template1.css";
import { encontrarVozIdioma } from "../components/SpeechLang";

export default function Template1({sectionLabel = "1. Escuta e Compreensão", lessonTitle = "Lição", lessonDescription = "", scene = {}, lang = "pt-PT", onLessonAdvance, isSaving = false, }) {
  const lines = Array.isArray(scene.lines) ? scene.lines : [];
  const [indice, setIndice] = useState(0);
  const [lento, setLento] = useState(false);
  const [falando, setFalando] = useState(false);

  const falaAtual = lines[indice] || null;
  const bocaX = falaAtual?.mouthPosition?.x ?? 50;
  const bocaY = falaAtual?.mouthPosition?.y ?? 40;
  const balaoDireita = bocaX < 50;

  const temVoz = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    return () => {
      if (temVoz) window.speechSynthesis.cancel();
    };
  }, [indice, temVoz]);

  function falar(forcarLento = false) {
    if (!falaAtual?.textPt || !temVoz) return;

    window.speechSynthesis.cancel();
    const msg = new SpeechSynthesisUtterance(falaAtual.textPt);
    msg.lang = lang;
    msg.rate = forcarLento || lento ? 0.72 : 1;

    const voz = encontrarVozIdioma(lang, window.speechSynthesis.getVoices());
    if (voz) msg.voice = voz;

    msg.onstart = () => setFalando(true);
    msg.onend = () => setFalando(false);
    msg.onerror = () => setFalando(false);

    window.speechSynthesis.speak(msg);
  }

  function pararFala() {
    if (temVoz) window.speechSynthesis.cancel();
    setFalando(false);
  }

  function avancar() {
    if (isSaving) return;
    pararFala();

    if (indice < lines.length - 1) {
      setIndice(indice + 1);
    } else if (onLessonAdvance) {
      onLessonAdvance();
    }
  }

  function voltar() {
    if (indice <= 0 || isSaving) return;
    pararFala();
    setIndice(indice - 1);
  }

  if (!lines.length) {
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
            <span className="t1-progresso-texto"> {indice + 1} / {lines.length} </span>
            <div className="t1-tracos"> {lines.map((_, i) => ( <span key={i} className={`t1-traco ${i <= indice ? "ativo" : ""}`} /> ))} </div>
          </div>
        </header>

        <div className="t1-grade">
          {/* Bloco 1: Cena + navegação */}
          <article className="t1-cartao">
            <div className="t1-cena">
              {scene.imageUrl ? (
                <Image src={scene.imageUrl} alt={scene.imageAlt || lessonTitle} className="t1-imagem" fill loading="eager" sizes="(max-width: 760px) 100vw, 65vw" unoptimized />
              ) : ( 
                <div className="t1-imagem-vazia" />
              )}

              <div className="t1-ponto-boca" style={{ left: `${bocaX}%`, top: `${bocaY}%` }} />

              <div className={`t1-balao ${balaoDireita ? "direita" : "esquerda"}`} style={{ left: balaoDireita ? "42%" : "4%", top: `${bocaY}%` }} >
                <div className="t1-balao-topo">
                  <span>{falaAtual.speaker || ""}</span>
                  <span>{indice + 1} / {lines.length}</span>
                </div>
                <p className="t1-texto-pt">{falaAtual.textPt}</p>
                {falaAtual.textEn && <p className="t1-texto-en">{falaAtual.textEn}</p>}
              </div>
            </div>

            <div className="t1-controles">
              <button type="button" className="t1-btn" onClick={voltar} disabled={indice === 0 || isSaving}>
                Voltar
              </button>
              <span className="t1-info">{indice + 1} / {lines.length}</span>
              <button
                type="button"
                className="t1-btn principal"
                onClick={avancar}
                disabled={isSaving || (indice === lines.length - 1 && !onLessonAdvance)}
              >
                {isSaving ? "A guardar..." : "Avançar"}
              </button>
            </div>
          </article>

          {/* Bloco 2: Áudio */}
          <article className="t1-cartao">
            <div className="t1-audio-topo">
              <h3>{falaAtual.speaker || ""}</h3>
              <span className="t1-idioma">{lang}</span>
            </div>

            <div className="t1-caixa-frase">
              <p className="t1-frase-pt">{falaAtual.textPt}</p>
              {falaAtual.textEn && <p className="t1-frase-en">{falaAtual.textEn}</p>}
            </div>

            <div className="t1-velocidade">
              <button type="button" className={`t1-btn ${!lento ? "ativo" : ""}`} onClick={() => setLento(false)}>
                1x
              </button>
              <button type="button" className={`t1-btn ${lento ? "ativo" : ""}`} onClick={() => setLento(true)}>
                0.7x
              </button>
            </div>

            <div className="t1-acoes">
              <button type="button" className="t1-btn principal" onClick={() => falar(false)} disabled={!temVoz}> {falando ? "Repetir" : "Ouvir"} </button>
              <button type="button" className="t1-btn" onClick={() => { setLento(true); falar(true); }} disabled={!temVoz} > Lento </button>
              <button type="button" className="t1-btn" onClick={pararFala} disabled={!falando}> Parar </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}