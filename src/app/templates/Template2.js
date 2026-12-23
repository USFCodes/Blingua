"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "@/app/styles/template2.css";

function limparTexto(texto) {
  return (texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,!?;:"'()¿¡-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compararPalavras(esperado, transcrito) {
  const palavras = (esperado || "").trim().split(/\s+/).filter(Boolean);
  const faladas = new Set(limparTexto(transcrito).split(" ").filter(Boolean));

  return palavras.map((palavra, i) => ({
    id: `${i}-${palavra}`,
    palavra,
    acertou: faladas.has(limparTexto(palavra)),
  }));
}

export default function Template2({
  sectionLabel = "2. Fala ao Vivo",
  lessonTitle = "Fala Primeiro",
  lessonDescription = "",
  scene = {},
  speaking = {},
  lang = "pt-PT",
  onLessonAdvance,
  isSaving = false,
}) {
  const linhasCena = Array.isArray(scene?.lines) ? scene.lines : [];
  const fraseEsperada = String(speaking?.expectedTranscriptPt || "").trim();
  const linhas = linhasCena.length
    ? linhasCena
    : fraseEsperada
      ? [{ textPt: fraseEsperada }]
      : [];

  const [indice, setIndice] = useState(0);
  const [ouvindo, setOuvindo] = useState(false);
  const [textoFinal, setTextoFinal] = useState("");
  const [textoParcial, setTextoParcial] = useState("");
  const [erro, setErro] = useState("");
  const [audioUrl, setAudioUrl] = useState("");

  const recRef = useRef(null);
  const gravadorRef = useRef(null);
  const partesAudioRef = useRef([]);

  const linhaAtual = linhas[indice] || linhas[0] || {};
  const alvoPt = linhaAtual.textPt || "";
  const alvoEn = linhaAtual.textEn || "";
  const falado = `${textoFinal} ${textoParcial}`.trim();

  const temReconhecimento =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const temGravador =
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined");

  const palavras = useMemo(() => compararPalavras(alvoPt, falado), [alvoPt, falado]);
  const acertos = palavras.filter((p) => p.acertou).length;

  function pararTudo() {
    try { recRef.current?.stop(); } catch {}
    try {
      if (gravadorRef.current?.state !== "inactive") {
        gravadorRef.current?.stop();
      }
    } catch {}
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setOuvindo(false);
  }

  useEffect(() => {
    setTextoFinal("");
    setTextoParcial("");
    setErro("");
    setAudioUrl((anterior) => {
      if (anterior) URL.revokeObjectURL(anterior);
      return "";
    });
    pararTudo();
  }, [indice, alvoPt, alvoEn, linhaAtual.speaker]);

  useEffect(() => {
    return () => {
      pararTudo();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  async function iniciarFala() {
    setErro("");
    setTextoFinal("");
    setTextoParcial("");

    if (!temReconhecimento) {
      setErro("Reconhecimento de voz não suportado neste navegador.");
      return;
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (event) => {
      let finalStr = "";
      let parcialStr = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const parte = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) finalStr += `${parte} `;
        else parcialStr += `${parte} `;
      }

      if (finalStr.trim()) {
        setTextoFinal((prev) => `${prev} ${finalStr.trim()}`.trim());
        setTextoParcial("");
      } else {
        setTextoParcial(parcialStr.trim());
      }
    };

    rec.onerror = (event) => {
      if (event.error === "not-allowed") setErro("Permissão do microfone negada.");
      else if (event.error === "no-speech") setErro("Nenhuma fala detetada.");
      else setErro("Não foi possível transcrever.");
      setOuvindo(false);
    };

    rec.onend = () => {
      setOuvindo(false);
      if (gravadorRef.current?.state === "recording") {
        gravadorRef.current.stop();
      }
    };

    recRef.current = rec;

    if (temGravador) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        partesAudioRef.current = [];
        const gravador = new MediaRecorder(stream);
        gravadorRef.current = gravador;

        gravador.ondataavailable = (e) => {
          if (e.data?.size > 0) partesAudioRef.current.push(e.data);
        };

        gravador.onstop = () => {
          const blob = new Blob(partesAudioRef.current, { type: "audio/webm" });
          const url = URL.createObjectURL(blob);
          setAudioUrl((anterior) => {
            if (anterior) URL.revokeObjectURL(anterior);
            return url;
          });
          stream.getTracks().forEach((t) => t.stop());
        };

        gravador.start();
      } catch {}
    }

    try {
      rec.start();
      setOuvindo(true);
    } catch {
      setErro("Não foi possível iniciar o microfone.");
      setOuvindo(false);
    }
  }

  function ouvirModelo() {
    if (!alvoPt || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const fala = new SpeechSynthesisUtterance(alvoPt);
    fala.lang = lang;
    fala.rate = 0.92;
    window.speechSynthesis.speak(fala);
  }

  if (!linhas.length) {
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
            <span className="t1-progresso-texto">
              {indice + 1} / {linhas.length}
            </span>
            <div className="t1-tracos">
              {linhas.map((_, i) => (
                <span key={i} className={`t1-traco ${i <= indice ? "ativo" : ""}`} />
              ))}
            </div>
          </div>
        </header>

        <div className="t2-grade">
          {/* Frase alvo e comparação */}
          <article className="qd-cartao t2-cartao">
            <div>
              <div className="t2-topo">
                <h2 className="t2-titulo">
                  {linhaAtual.speaker || lessonTitle}
                </h2>
                <span className="t2-selo">{ouvindo ? "A ouvir..." : lang}</span>
              </div>

              {(speaking?.promptPt || speaking?.promptEn) && (
                <div className="t2-caixa">
                  {speaking.promptPt && <p className="t2-frase">{speaking.promptPt}</p>}
                  {speaking.promptEn && <p className="t2-traducao">{speaking.promptEn}</p>}
                </div>
              )}

              <div className="t2-caixa">
                <p className="t2-frase">{alvoPt}</p>
                {alvoEn && <p className="t2-traducao">{alvoEn}</p>}
              </div>

              {alvoPt && (
                <div className="t2-palavras-wrap">
                  <p className="qd-info-texto">
                    {acertos} / {palavras.length}
                  </p>
                  <div className="t2-palavras">
                    {palavras.map((item) => (
                      <span
                        key={item.id}
                        className={`t2-palavra ${item.acertou ? "certa" : ""}`}
                      >
                        {item.palavra}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="qd-barra-controles">
              <button
                type="button"
                className="qd-botao"
                onClick={() => setIndice((i) => Math.max(i - 1, 0))}
                disabled={indice === 0 || isSaving}
              >
                Voltar
              </button>

              <span className="qd-info-texto">
                {indice + 1} / {linhas.length}
              </span>

              <button
                type="button"
                className="qd-botao qd-botao-principal"
                onClick={() => {
                  if (isSaving) return;
                  if (indice === linhas.length - 1) onLessonAdvance?.();
                  else setIndice((i) => Math.min(i + 1, linhas.length - 1));
                }}
                disabled={isSaving || (indice === linhas.length - 1 && !onLessonAdvance)}
              >
                {isSaving ? "A guardar..." : "Avançar"}
              </button>
            </div>
          </article>

          {/* Fala do aluno e modelo */}
          <article className="qd-cartao t2-cartao">
            <div>
              <div className="t2-topo">
                <h3 className="t2-titulo">Microfone</h3>
                <span className="t2-tag">
                  {ouvindo ? "A falar" : falado ? "Transcrito" : "Fala primeiro"}
                </span>
              </div>

              <div className="t2-caixa">
                <p className="t2-frase">{falado || "—"}</p>
              </div>

              {audioUrl && (
                <audio className="t2-audio" controls src={audioUrl} />
              )}

              <div className="t2-acoes">
                {!ouvindo ? (
                  <button
                    type="button"
                    className="qd-botao qd-botao-principal"
                    onClick={iniciarFala}
                    disabled={!alvoPt}
                  >
                    {falado ? "Falar de novo" : "Falar"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="qd-botao qd-botao-ativo"
                    onClick={pararTudo}
                  >
                    Parar
                  </button>
                )}

                {falado && !ouvindo && (
                  <button
                    type="button"
                    className="qd-botao"
                    onClick={() => {
                      setTextoFinal("");
                      setTextoParcial("");
                      setErro("");
                    }}
                  >
                    Limpar
                  </button>
                )}
              </div>

              {erro && <p className="t2-erro">{erro}</p>}
            </div>

            <div className="t2-modelo">
              <button
                type="button"
                className="qd-botao"
                onClick={ouvirModelo}
                disabled={!falado}
              >
                Ouvir modelo
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}