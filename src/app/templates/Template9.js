"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { BiMicrophone, BiPause, BiPlay, BiVolumeFull } from "react-icons/bi";
import "@/app/styles/template9.css";
import { resolverIdiomaPronunciacao } from "../components/SpeechLang";

function normalizarTexto(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,!?;:"'()¿¡-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const EMPTY_SCENES = [];

export default function Template9({
  sectionLabel = "9. Conversação",
  lessonTitle = "Conversa em Voz Alta",
  lessonDescription = "",
  lesson = {},
  lang = "pt-PT",
  onLessonAdvance,
  isSaving = false,
}) {
  const characters = Array.isArray(lesson.characters) ? lesson.characters : [];
  const scenes = Array.isArray(lesson.scenes) ? lesson.scenes : EMPTY_SCENES;

  const [sceneIndex, setSceneIndex] = useState(0);
  const [turnIndex, setTurnIndex] = useState(0);
  const [rate, setRate] = useState(0.9);
  const [transcript, setTranscript] = useState("");
  const [partialTranscript, setPartialTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const [showExample, setShowExample] = useState(false);
  const [error, setError] = useState("");

  const recognitionRef = useRef(null);

  const speechLang = resolverIdiomaPronunciacao(lang) || lesson.lang || "pt-PT";
  const isEnglish = speechLang.toLowerCase().startsWith("en");

  const scene = scenes[sceneIndex] || {};
  const turns = Array.isArray(scene.turns) ? scene.turns : [];
  const turn = turns[turnIndex] || {};
  const speaker = characters.find((item) => item.id === turn.speakerId) || characters[0] || {};

  const promptText = isEnglish ? turn.textEn || turn.textPt : turn.textPt || turn.textEn;
  const promptTranslation = isEnglish ? turn.textPt : turn.textEn;
  const expectedResponse = isEnglish
    ? turn.responseEn || turn.responsePt
    : turn.responsePt || turn.responseEn;
  const responseTranslation = isEnglish ? turn.responsePt : turn.responseEn;

  const spokenText = `${transcript} ${partialTranscript}`.trim();
  const expectedWords = normalizarTexto(expectedResponse).split(" ").filter(Boolean);
  const spokenWords = new Set(normalizarTexto(spokenText).split(" ").filter(Boolean));
  const matchedCount = expectedWords.filter((word) => spokenWords.has(word)).length;

  const totalTurns = scenes.reduce(
    (count, item) => count + (Array.isArray(item.turns) ? item.turns.length : 0),
    0
  );
  const completedTurns = scenes
    .slice(0, sceneIndex)
    .reduce((count, item) => count + (Array.isArray(item.turns) ? item.turns.length : 0), 0);
  const currentTurn = completedTurns + turnIndex + 1;

  function stopActiveSpeech() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setListening(false);
  }

  useEffect(() => () => stopActiveSpeech(), []);

  function ouvirTexto(text, playbackRate = rate) {
    if (!text || typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError("A leitura de voz não está disponível neste dispositivo.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLang;
    utterance.rate = playbackRate;
    utterance.onerror = () => setError("Não foi possível reproduzir esta fala.");
    setError("");
    window.speechSynthesis.speak(utterance);
  }

  function iniciarResposta() {
    if (typeof window === "undefined") return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("O reconhecimento de voz não é suportado neste navegador.");
      return;
    }

    stopActiveSpeech();
    setTranscript("");
    setPartialTranscript("");
    setError("");

    const recognition = new SpeechRecognition();
    recognition.lang = speechLang;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      let finalText = "";
      let partialText = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const text = event.results[index][0]?.transcript || "";
        if (event.results[index].isFinal) finalText += `${text} `;
        else partialText += `${text} `;
      }
      if (finalText.trim()) {
        setTranscript((current) => `${current} ${finalText.trim()}`.trim());
        setPartialTranscript("");
      } else {
        setPartialTranscript(partialText.trim());
      }
    };

    recognition.onerror = (event) => {
      setError(
        event.error === "not-allowed"
          ? "Permita o acesso ao microfone para responder."
          : event.error === "no-speech"
            ? "Não detetámos fala. Tente novamente."
            : "Não foi possível reconhecer a resposta."
      );
      setListening(false);
    };

    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;

    try {
      recognition.start();
      setListening(true);
    } catch {
      setError("Não foi possível iniciar o microfone.");
      setListening(false);
    }
  }

  function avancar() {
    if (!spokenText || listening || isSaving) return;
    setError("");
    setTranscript("");
    setPartialTranscript("");
    setShowExample(false);

    if (turnIndex < turns.length - 1) {
      setTurnIndex((index) => index + 1);
    } else if (sceneIndex < scenes.length - 1) {
      setSceneIndex((index) => index + 1);
      setTurnIndex(0);
    } else {
      onLessonAdvance?.();
    }
  }

  function voltar() {
    if (listening || isSaving) return;
    setError("");
    setTranscript("");
    setPartialTranscript("");
    setShowExample(false);

    if (turnIndex > 0) {
      setTurnIndex((index) => index - 1);
    } else if (sceneIndex > 0) {
      const previousSceneIndex = sceneIndex - 1;
      setSceneIndex(previousSceneIndex);
      setTurnIndex(Math.max(0, (scenes[previousSceneIndex]?.turns?.length || 1) - 1));
    }
  }

  if (!scenes.length || !turns.length) {
    return (
      <section className="t1-ecra">
        <div className="t1-wrapper">
          <header className="t1-cabecalho">
            <div>
              <span className="t1-secao-tag">{sectionLabel}</span>
              <h1 className="t1-titulo-licao">{lessonTitle}</h1>
              {lessonDescription && <p className="t1-descricao-en">{lessonDescription}</p>}
            </div>
          </header>
        </div>
      </section>
    );
  }

  const isLastTurn = sceneIndex === scenes.length - 1 && turnIndex === turns.length - 1;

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
              Cena {sceneIndex + 1}/{scenes.length} · Fala {currentTurn}/{totalTurns}
            </span>
            <div className="t1-tracos">
              {scenes.map((_, i) => (
                <span key={i} className={`t1-traco ${i <= sceneIndex ? "ativo" : ""}`} />
              ))}
            </div>
          </div>
        </header>

        <div className="t9-pilha">
          <article className="qd-cartao t9-cena" aria-label={scene.title || "Cena"}>
            {scene.imageUrl && (
              <div className="t9-cena-foto">
                <Image
                  src={scene.imageUrl}
                  alt={scene.title || ""}
                  fill
                  unoptimized
                  sizes="(max-width: 700px) 100vw, 980px"
                />
              </div>
            )}

            <div className="t9-cena-conteudo">
              <div className="t9-topo">
                <h2 className="t9-titulo">{scene.title}</h2>
                <span className="t9-tag">Conversa</span>
              </div>

              <div className="t9-pessoas">
                {characters.slice(0, 2).map((character) => {
                  const falando = character.id === speaker.id;
                  return (
                    <div key={character.id} className={`t9-pessoa ${falando ? "ativa" : ""}`}>
                      <div className="t9-avatar">
                        {character.imageUrl ? (
                          <Image
                            src={character.imageUrl}
                            alt={character.name || ""}
                            fill
                            unoptimized
                            sizes="60px"
                          />
                        ) : (
                          <span>{(character.name || "?").slice(0, 1).toUpperCase()}</span>
                        )}
                      </div>
                      <strong>{character.name}</strong>
                      {falando && <small>A falar</small>}
                    </div>
                  );
                })}
              </div>

              <div className="t9-fala">
                <span className="t9-orador">{speaker.name}</span>
                <p className="t9-texto-pt">{promptText}</p>
                {promptTranslation && <p className="t9-texto-en">{promptTranslation}</p>}
                <button
                  type="button"
                  className="qd-botao t9-ouvir"
                  onClick={() => ouvirTexto(promptText)}
                  disabled={listening}
                >
                  <BiVolumeFull aria-hidden="true" /> Ouvir
                </button>
              </div>
            </div>
          </article>

          <article className="qd-cartao t9-pratica">
            <div className="t9-pratica-topo">
              <h3 className="t9-titulo">Responder</h3>

              <div className="t9-velocidade">
                <label htmlFor="t9-rate">Velocidade</label>
                <button
                  type="button"
                  aria-label="Diminuir velocidade"
                  onClick={() => setRate((v) => Math.max(0.6, Math.round((v - 0.1) * 10) / 10))}
                >
                  −
                </button>
                <input
                  id="t9-rate"
                  type="range"
                  min="0.6"
                  max="1.4"
                  step="0.1"
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                />
                <button
                  type="button"
                  aria-label="Aumentar velocidade"
                  onClick={() => setRate((v) => Math.min(1.4, Math.round((v + 0.1) * 10) / 10))}
                >
                  +
                </button>
                <strong>{rate.toFixed(1)}×</strong>
              </div>
            </div>

            <div className="t9-resposta">
              <p aria-live="polite">{spokenText || "—"}</p>
              {expectedWords.length > 0 && spokenText && (
                <small>
                  {matchedCount}/{expectedWords.length}
                </small>
              )}
            </div>

            <div className="t9-acoes">
              <button
                type="button"
                className="qd-botao qd-botao-principal"
                onClick={listening ? stopActiveSpeech : iniciarResposta}
                disabled={isSaving}
              >
                {listening ? <BiPause aria-hidden="true" /> : <BiMicrophone aria-hidden="true" />}
                {listening ? "Parar" : spokenText ? "Repetir" : "Gravar"}
              </button>

              <button
                type="button"
                className="qd-botao"
                disabled={listening}
                onClick={() => {
                  const next = !showExample;
                  setShowExample(next);
                  if (next) ouvirTexto(expectedResponse);
                }}
              >
                <BiPlay aria-hidden="true" /> Exemplo
              </button>

              {showExample && (
                <p className="t9-exemplo">
                  {expectedResponse}
                  {responseTranslation ? ` · ${responseTranslation}` : ""}
                </p>
              )}
            </div>

            {error && (
              <p className="t9-erro" role="alert">
                {error}
              </p>
            )}

            <div className="qd-barra-controles">
              <button
                type="button"
                className="qd-botao"
                onClick={voltar}
                disabled={listening || isSaving || (sceneIndex === 0 && turnIndex === 0)}
              >
                Voltar
              </button>

              <span className="qd-info-texto">
                {currentTurn} / {totalTurns}
              </span>

              <button
                type="button"
                className="qd-botao qd-botao-principal"
                onClick={avancar}
                disabled={
                  !spokenText ||
                  listening ||
                  isSaving ||
                  (!onLessonAdvance && isLastTurn)
                }
              >
                {isSaving ? "A guardar..." : isLastTurn ? "Concluir" : "Avançar"}
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}