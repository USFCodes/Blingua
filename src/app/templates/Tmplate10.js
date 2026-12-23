"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BiMicrophone, BiPause, BiRefresh, BiVolumeFull } from "react-icons/bi";
import "@/app/styles/template10.css";
import { encontrarVozIdioma, resolverIdiomaPronunciacao } from "../components/SpeechLang";

function normalizar(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,!?;:"'()¿¡-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pedeRepeticao(texto) {
  const limpa = normalizar(texto);
  return (
    limpa.includes("repete") ||
    limpa.includes("repetir") ||
    limpa.includes("outra vez") ||
    limpa.includes("repeat") ||
    limpa.includes("say again")
  );
}

const EMPTY_QUESTIONS = [];

export default function Template10({
  sectionLabel = "10. Conversa com a Myra",
  lessonTitle = "Responde à Myra",
  lessonDescription = "A Myra faz a pergunta, tu respondes em voz alta e ela valida.",
  lesson = {},
  lang = "pt-PT",
  onLessonAdvance,
  isSaving = false,
}) {
  const questions = Array.isArray(lesson?.questions) ? lesson.questions : EMPTY_QUESTIONS;
  const speechLang = resolverIdiomaPronunciacao(lang) || lesson?.lang || "pt-PT";
  const isEnglish = speechLang.toLowerCase().startsWith("en");

  const [indice, setIndice] = useState(0);
  const [estadoRobô, setEstadoRobô] = useState("idle"); // "idle" | "asking" | "listening" | "correct" | "wrong"
  const [legendaRobô, setLegendaRobô] = useState("");
  const [legendaAluno, setLegendaAluno] = useState("");
  const [ouvindo, setOuvindo] = useState(false);
  const [aprovadas, setAprovadas] = useState({});
  const [erro, setErro] = useState("");

  const recRef = useRef(null);
  const jaPerguntouRef = useRef(false);

  const questao = questions[indice] || null;
  const qId = questao?.id || `myra-q-${indice}`;
  const perguntaTexto = questao
    ? isEnglish
      ? questao.questionEn || questao.questionPt
      : questao.questionPt || questao.questionEn
    : "";

  const totalAprovadas = useMemo(
    () => questions.filter((q, i) => Boolean(aprovadas[q.id || `myra-q-${i}`])).length,
    [questions, aprovadas]
  );

  function pararTudo() {
    if (recRef.current) {
      try {
        recRef.current.abort();
      } catch {}
      recRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setOuvindo(false);
  }

  function falarMyra(texto, proximoEstado = "idle", aoTerminar = null) {
    if (!texto) return;
    pararTudo();
    setLegendaRobô(texto);
    setEstadoRobô("asking");

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setEstadoRobô(proximoEstado);
      aoTerminar?.();
      return;
    }

    const msg = new SpeechSynthesisUtterance(texto);
    msg.lang = speechLang;
    msg.rate = 0.95;
    msg.pitch = 1.12;

    const vozes = window.speechSynthesis.getVoices();
    const voz = encontrarVozIdioma(speechLang, vozes);
    if (voz) msg.voice = voz;

    msg.onend = () => {
      setEstadoRobô(proximoEstado);
      aoTerminar?.();
    };
    msg.onerror = () => {
      setEstadoRobô(proximoEstado);
      aoTerminar?.();
    };

    window.speechSynthesis.speak(msg);
  }

  function perguntarAtual() {
    if (!perguntaTexto) return;
    setErro("");
    falarMyra(perguntaTexto, "idle", () => {
      iniciarEscuta();
    });
  }

  function repetirPergunta() {
    if (!perguntaTexto) return;
    const aviso =
      questao?.repeatReplyPt ||
      questao?.repeatReplyEn ||
      (isEnglish ? `Sure, let me repeat: ${perguntaTexto}` : `Claro, repito: ${perguntaTexto}`);
    falarMyra(aviso, "idle", () => {
      iniciarEscuta();
    });
  }

  function avaliarResposta(resposta) {
    if (!questao) return;

    if (pedeRepeticao(resposta)) {
      repetirPergunta();
      return;
    }

    const limpa = normalizar(resposta);
    const aceitas = Array.isArray(questao.acceptedAnswers) ? questao.acceptedAnswers : [];
    const chaves = Array.isArray(questao.keywords) ? questao.keywords : [];

    const bateExata = aceitas.some((ans) => {
      const n = normalizar(ans);
      return n && (limpa === n || limpa.includes(n));
    });
    const bateChaves =
      chaves.length > 0 && chaves.every((kw) => limpa.includes(normalizar(kw)));

    const acertou = Boolean(limpa) && (bateExata || bateChaves);

    if (acertou) {
      setAprovadas((prev) => ({ ...prev, [qId]: true }));
      const falaCerta =
        questao.correctReplyPt ||
        questao.correctReplyEn ||
        (isEnglish ? "Correct! Well done." : "Certo! Muito bem.");
      falarMyra(falaCerta, "correct");
    } else {
      const falaErrada =
        questao.wrongReplyPt ||
        questao.wrongReplyEn ||
        (isEnglish
          ? "No, that is not right. Try again or ask me to repeat."
          : "Não, isso está errado. Tenta outra vez ou pede para eu repetir.");
      falarMyra(falaErrada, "wrong");
    }
  }

  function iniciarEscuta() {
    if (typeof window === "undefined") return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErro("Reconhecimento de voz não suportado neste navegador.");
      return;
    }

    pararTudo();
    setErro("");
    setLegendaAluno("");

    const rec = new SpeechRec();
    rec.lang = speechLang;
    rec.interimResults = true;
    rec.continuous = false;

    let textoFinal = "";

    rec.onresult = (event) => {
      let finalStr = "";
      let parcialStr = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const parte = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) finalStr += `${parte} `;
        else parcialStr += `${parte} `;
      }

      if (finalStr.trim()) {
        textoFinal = `${textoFinal} ${finalStr.trim()}`.trim();
        setLegendaAluno(textoFinal);
      } else {
        setLegendaAluno(`${textoFinal} ${parcialStr.trim()}`.trim());
      }
    };

    rec.onerror = (event) => {
      setOuvindo(false);
      setEstadoRobô("idle");
      if (event.error === "not-allowed") {
        setErro("Permite o acesso ao microfone para responder à Myra.");
      } else if (event.error === "no-speech") {
        setErro("Não ouvi resposta. Tenta falar de novo.");
      } else {
        setErro("Não consegui captar a tua resposta.");
      }
    };

    rec.onend = () => {
      setOuvindo(false);
      const respostaFinal = textoFinal.trim();
      if (respostaFinal) {
        avaliarResposta(respostaFinal);
      } else {
        setEstadoRobô("idle");
      }
    };

    recRef.current = rec;

    try {
      rec.start();
      setOuvindo(true);
      setEstadoRobô("listening");
    } catch {
      setOuvindo(false);
      setEstadoRobô("idle");
      setErro("Não foi possível ligar o microfone.");
    }
  }

  useEffect(() => {
    setIndice(0);
    setAprovadas({});
  }, [lesson]);

  useEffect(() => {
    setLegendaAluno("");
    setErro("");
    jaPerguntouRef.current = false;
    pararTudo();

    if (perguntaTexto) {
      setLegendaRobô(perguntaTexto);
      setEstadoRobô("idle");
    }
  }, [indice, perguntaTexto]);

  useEffect(() => () => pararTudo(), []);

  if (!questions.length || !questao) {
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

  const estaAprovada = Boolean(aprovadas[qId]);
  const ultimaPergunta = indice === questions.length - 1;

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
              {totalAprovadas}/{questions.length} · {indice + 1}/{questions.length}
            </span>
            <div className="t1-tracos">
              {questions.map((q, i) => (
                <span
                  key={q.id || i}
                  className={`t1-traco ${aprovadas[q.id || `myra-q-${i}`] ? "ativo" : ""}`}
                />
              ))}
            </div>
          </div>
        </header>

        <div className="t10-palco">
          {/* Cabeça da Myra */}
          <article className={`qd-cartao t10-myra-card ${estadoRobô}`}>
            <div className="t10-myra-topo">
              <div>
                <span className="t10-nome">MYRA</span>
                <h2 className="t10-pergunta-alvo">{perguntaTexto}</h2>
              </div>
              <span className={`t10-estado ${estadoRobô}`}>
                {estadoRobô === "asking"
                  ? "A falar"
                  : estadoRobô === "listening"
                    ? "A ouvir"
                    : estadoRobô === "correct"
                      ? "Passou"
                      : estadoRobô === "wrong"
                        ? "Errado"
                        : "Pronta"}
              </span>
            </div>

            <div className="t10-cabeca-wrap">
              <div className={`t10-cabeca ${estadoRobô}`} aria-label="Cabeça da Myra">
                <div className="t10-orelha esq" />
                <div className="t10-orelha dir" />
                <div className="t10-antena">
                  <span className="t10-luz" />
                </div>

                <div className="t10-olhos">
                  <span className="t10-olho" />
                  <span className="t10-olho" />
                </div>

                <div className="t10-boca" />
              </div>
            </div>

            {/* Legenda da Myra */}
            <div className="t10-legenda myra" aria-live="polite">
              <span className="t10-legenda-rotulo">Myra</span>
              <p>{legendaRobô || perguntaTexto}</p>
            </div>

            {/* Legenda de quem está a responder */}
            <div className="t10-legenda aluno" aria-live="polite">
              <span className="t10-legenda-rotulo">
                {ouvindo ? "A responder..." : "A tua resposta"}
              </span>
              <p>{legendaAluno || "—"}</p>
            </div>

            {erro && (
              <p className="t10-erro" role="alert">
                {erro}
              </p>
            )}

            <div className="t10-acoes">
              <button
                type="button"
                className="qd-botao qd-botao-principal"
                onClick={perguntarAtual}
                disabled={isSaving}
              >
                <BiVolumeFull aria-hidden="true" /> Perguntar
              </button>

              {!ouvindo ? (
                <button
                  type="button"
                  className="qd-botao qd-botao-ativo"
                  onClick={iniciarEscuta}
                  disabled={isSaving}
                >
                  <BiMicrophone aria-hidden="true" /> Responder
                </button>
              ) : (
                <button
                  type="button"
                  className="qd-botao"
                  onClick={pararTudo}
                >
                  <BiPause aria-hidden="true" /> Parar
                </button>
              )}

              <button
                type="button"
                className="qd-botao"
                onClick={repetirPergunta}
                disabled={isSaving}
              >
                <BiRefresh aria-hidden="true" /> Repetir
              </button>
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
                {estaAprovada ? "Passou" : "Pendente"}
              </span>

              <button
                type="button"
                className="qd-botao qd-botao-principal"
                onClick={() => {
                  if (isSaving) return;
                  if (ultimaPergunta) onLessonAdvance?.();
                  else setIndice((i) => Math.min(i + 1, questions.length - 1));
                }}
                disabled={isSaving || (ultimaPergunta && !onLessonAdvance)}
              >
                {isSaving ? "A guardar..." : ultimaPergunta ? "Concluir" : "Avançar"}
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}