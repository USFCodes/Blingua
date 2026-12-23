"use client";

import { useEffect, useRef, useState } from "react";
import "@/app/styles/template6.css";

function limparTexto(texto) {
  return (texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,!?;:"'()¿¡-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function Template6({
  sectionLabel = "6. Gramática · Respostas Guiadas",
  lessonTitle = "Escrever ou Falar",
  lessonDescription = "",
  lesson = {},
  lang = "pt-PT",
  onLessonAdvance,
  isSaving = false,
}) {
  const items = Array.isArray(lesson?.items) ? lesson.items : [];

  const [indice, setIndice] = useState(0);
  const [concluidos, setConcluidos] = useState({});
  const [modo, setModo] = useState("write");
  const [textoEscrito, setTextoEscrito] = useState("");
  const [textoFalado, setTextoFalado] = useState("");
  const [ouvindo, setOuvindo] = useState(false);
  const [erroMic, setErroMic] = useState("");
  const [feedback, setFeedback] = useState(null);

  const recRef = useRef(null);

  const temReconhecimento =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const temVoz = typeof window !== "undefined" && "speechSynthesis" in window;

  function pararMic() {
    try { recRef.current?.stop(); } catch {}
    setOuvindo(false);
  }

  useEffect(() => {
    setIndice(0);
    setConcluidos({});
  }, [lesson]);

  useEffect(() => {
    setTextoEscrito("");
    setTextoFalado("");
    setErroMic("");
    setFeedback(null);
    pararMic();
  }, [indice, lesson]);

  useEffect(() => () => pararMic(), []);

  if (!items.length) {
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

  const indiceSeguro = Math.min(indice, items.length - 1);
  const item = items[indiceSeguro] || items[0];
  const totalConcluidos = Object.keys(concluidos).length;
  const respostaAtual = modo === "speak" ? textoFalado : textoEscrito;

  function falar(texto) {
    if (!texto || !temVoz) return;
    window.speechSynthesis.cancel();
    const msg = new SpeechSynthesisUtterance(texto);
    msg.lang = lang;
    msg.rate = 0.92;
    window.speechSynthesis.speak(msg);
  }

  function avaliar(valor) {
    const limpa = limparTexto(valor);
    if (!limpa) {
      setFeedback({ status: "rever", detalhe: item.hintEn || "" });
      return;
    }

    const aceitas = Array.isArray(item.acceptedAnswers) ? item.acceptedAnswers : [];
    const chaves = Array.isArray(item.keywords) ? item.keywords : [];

    const okExato = aceitas.some((a) => {
      const n = limparTexto(a);
      return limpa === n || limpa.includes(n);
    });
    const okChaves = chaves.length > 0 && chaves.every((k) => limpa.includes(limparTexto(k)));

    if (okExato || okChaves) {
      setFeedback({
        status: "certo",
        detalhe: item.fullAnswerPt || item.sampleAnswer || "",
      });
      if (item.id) {
        setConcluidos((prev) => ({ ...prev, [item.id]: true }));
      }
      falar(item.fullAnswerPt || item.sampleAnswer || valor);
    } else {
      setFeedback({
        status: "rever",
        detalhe: item.hintEn || item.sampleAnswer || "",
      });
    }
  }

  function iniciarMic() {
    setErroMic("");
    setTextoFalado("");
    setFeedback(null);

    if (!temReconhecimento) {
      setErroMic("Voz não suportada neste navegador.");
      return;
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (ev) => {
      let total = "";
      for (let i = 0; i < ev.results.length; i += 1) {
        total += `${ev.results[i][0]?.transcript || ""} `;
      }
      setTextoFalado(total.trim());
    };

    rec.onerror = (ev) => {
      if (ev.error === "not-allowed") setErroMic("Permissão do microfone negada.");
      else if (ev.error === "no-speech") setErroMic("Nenhuma fala detetada.");
      else setErroMic("Falha na captura de voz.");
      setOuvindo(false);
    };

    rec.onend = () => setOuvindo(false);
    recRef.current = rec;

    try {
      rec.start();
      setOuvindo(true);
    } catch {
      setErroMic("Não foi possível iniciar o microfone.");
      setOuvindo(false);
    }
  }

  function voltarItem() {
    if (indiceSeguro <= 0 || isSaving) return;
    setIndice(indiceSeguro - 1);
  }

  function avancarItem() {
    if (isSaving) return;
    if (indiceSeguro < items.length - 1) setIndice(indiceSeguro + 1);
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
              {totalConcluidos} / {items.length}
            </span>
            <div className="t1-tracos">
              {items.map((it, i) => {
                const chave = it.id || `item-${i}`;
                return (
                  <span key={chave} className={`t1-traco ${concluidos[chave] ? "ativo" : ""}`} />
                );
              })}
            </div>
          </div>
        </header>

        <div className="t6-grade">
          {/* Lista de frases */}
          <article className="qd-cartao">
            <div className="t6-topo">
              <h2 className="t6-titulo">{lesson.listTitle || lessonTitle}</h2>
              <span className="t6-idioma">{items.length}</span>
            </div>

            <div className="t6-lista" role="listbox">
              {items.map((it, i) => {
                const ativo = i === indiceSeguro;
                const chave = it.id || `item-${i}`;
                const feito = Boolean(concluidos[chave]);
                return (
                  <button
                    key={chave}
                    type="button"
                    role="option"
                    aria-selected={ativo}
                    className={`t6-item ${ativo ? "ativa" : ""}`}
                    onClick={() => setIndice(i)}
                  >
                    <div className="t6-item-topo">
                      <span className="t6-num">#{i + 1}</span>
                      <span className={`t6-estado ${feito ? "feito" : ""}`}>
                        {feito ? "OK" : ativo ? "•" : ""}
                      </span>
                    </div>
                    <p className="t6-frase-base">{it.statementPt}</p>
                    {it.starterPt && <p className="t6-starter">{it.starterPt}</p>}
                    {it.meaningEn && <p className="t6-dica">{it.meaningEn}</p>}
                  </button>
                );
              })}
            </div>
          </article>

          {/* Resposta por escrita ou fala */}
          <article className="qd-cartao">
            <div>
              <div className="t6-topo">
                <h3 className="t6-titulo">#{indiceSeguro + 1}</h3>
                <span className="t6-tag">{modo === "speak" ? "Voz" : "Texto"}</span>
              </div>

              <div className="t6-abas" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={modo === "write"}
                  className={`t6-aba ${modo === "write" ? "ativa" : ""}`}
                  onClick={() => {
                    pararMic();
                    setModo("write");
                    setFeedback(null);
                  }}
                >
                  Escrever
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={modo === "speak"}
                  className={`t6-aba ${modo === "speak" ? "ativa" : ""}`}
                  onClick={() => {
                    setModo("speak");
                    setFeedback(null);
                  }}
                >
                  Falar
                </button>
              </div>

              <div className="t6-caixa">
                <p className="t6-prompt">{item.statementPt}</p>
                {item.starterPt && <p className="t6-starter">{item.starterPt}</p>}
                {item.meaningEn && <p className="t6-dica">{item.meaningEn}</p>}
              </div>

              {modo === "write" ? (
                <div className="t6-campo">
                  <input
                    type="text"
                    className="t6-input"
                    placeholder={item.placeholder || ""}
                    value={textoEscrito}
                    onChange={(e) => {
                      setTextoEscrito(e.target.value);
                      if (feedback) setFeedback(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        avaliar(textoEscrito);
                      }
                    }}
                  />
                </div>
              ) : (
                <div className="t6-fala">
                  <p className="qd-info-texto">
                    {ouvindo ? "..." : textoFalado || "—"}
                  </p>
                  <div className="t6-acoes">
                    {!ouvindo ? (
                      <button
                        type="button"
                        className="qd-botao qd-botao-ativo"
                        onClick={iniciarMic}
                      >
                        {textoFalado ? "Repetir" : "Falar"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="qd-botao qd-botao-principal"
                        onClick={pararMic}
                      >
                        Parar
                      </button>
                    )}
                    {textoFalado && !ouvindo && (
                      <button
                        type="button"
                        className="qd-botao"
                        onClick={() => setTextoFalado("")}
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  {erroMic && <p className="t6-erro">{erroMic}</p>}
                </div>
              )}

              <div className="t6-acoes">
                <button
                  type="button"
                  className="qd-botao qd-botao-principal"
                  onClick={() => avaliar(respostaAtual)}
                >
                  Verificar
                </button>
                {item.statementPt && (
                  <button
                    type="button"
                    className="qd-botao"
                    onClick={() => falar(item.statementPt)}
                  >
                    Ouvir
                  </button>
                )}
              </div>

              {feedback && (
                <div className={`t6-feedback ${feedback.status}`}>
                  <p className="t6-feedback-titulo">
                    {feedback.status === "certo" ? "Certo" : "Rever"}
                  </p>
                  {feedback.detalhe && (
                    <p className="t6-feedback-texto">{feedback.detalhe}</p>
                  )}
                </div>
              )}
            </div>

            <div className="qd-barra-controles">
              <button
                type="button"
                className="qd-botao"
                onClick={voltarItem}
                disabled={indiceSeguro === 0 || isSaving}
              >
                Voltar
              </button>

              <span className="qd-info-texto">
                {indiceSeguro + 1} / {items.length}
              </span>

              <button
                type="button"
                className="qd-botao qd-botao-principal"
                onClick={avancarItem}
                disabled={
                  isSaving || (indiceSeguro === items.length - 1 && !onLessonAdvance)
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