"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { LuArrowDown, LuArrowUp, LuTrash2 } from "react-icons/lu";
import { useUserInfo } from "@/app/components/Zustand";
import { ownerFetcher, ownerSend } from "@/app/components/Fetcher";
import EmuladorDispositivo, {SeletorDispositivo} from "@/app/components/Emulator";
import HeaderOwner from "@/app/components/Header";
import Template1 from "@/app/templates/Template1";
import Template2 from "@/app/templates/Template2";
import Template3 from "@/app/templates/Template3";
import Template4 from "@/app/templates/Template4";
import Template5 from "@/app/templates/Template5";
import Template6 from "@/app/templates/Template6";
import Template7 from "@/app/templates/Template7";
import Template8 from "@/app/templates/Template8";
import Template9 from "@/app/templates/Template9";
import Template10 from "@/app/templates/Tmplate10";

const BASE_SWR = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  refreshInterval: 0,
  shouldRetryOnError: false,
  keepPreviousData: true,
};

const TEMPLATES = [
  { id: "t1", code: "T1", name: "Scene & Listening", quadros: ["QD1", "QD2"] },
  { id: "t2", code: "T2", name: "Speak & Transcribe", quadros: ["QD3"] },
  { id: "t3", code: "T3", name: "Story & Questions", quadros: ["QD4", "QD5"] },
  { id: "t4", code: "T4", name: "Grammar Rule", quadros: ["QD6", "QD7"] },
  { id: "t5", code: "T5", name: "Table & Contrast", quadros: ["QD8", "QD9"] },
  { id: "t6", code: "T6", name: "Prompt Replies", quadros: ["QD10", "QD11"] },
  { id: "t7", code: "T7", name: "Verb Conjugation", quadros: ["QD12", "QD13"] },
  { id: "t8", code: "T8", name: "3D Word Cards", quadros: ["QD14", "QD15"] },
  { id: "t9", code: "T9", name: "Conversation & Speaking", quadros: ["QD16"] },
  { id: "t10", code: "T10", name: "Review & Quiz", quadros: ["QD17", "QD18"] },
];

const MOUTH_POSITION = { x: 35, y: 28 };

const FORM_INICIAL = {
  code: "LIC-01",
  tag: "1. Listening",
  titulo: "Greetings at the Café",
  descricao: "Listen and practice in Portuguese.",
  tempo_estimado: 30,
  status: true,
  ordem: 1,
  lang: "pt-PT",
  sceneImageUrl: "",
  lines: [{ lineId: "fala-1", speaker: "Ana", textPt: "Olá! Tudo bem?", textEn: "Hello! How are you?", mouthPosition: MOUTH_POSITION }],
  speakPromptPt: "Diz como estás hoje.",
  speakPromptEn: "Say how you are today.",
  speakingLines: [{ lineId: "fala-t2-1", speaker: "", textPt: "Estou bem, obrigado.", textEn: "I am fine, thank you." }],
  passageImageUrl: "",
  passageTitle: "Morning Story",
  passagePt: "Hoje de manhã fui à padaria.",
  passageEn: "This morning I went to the bakery.",
  questions: [{ id: "pergunta-1", questionPt: "Onde foi o narrador?", questionEn: "Where did the narrator go?", keywords: [] }],
  ruleImageUrl: "",
  rules: [{ id: "regra-1", ruleTitle: "Articles: O vs. A", formula: "o (masc) | a (fem)", explanationEn: "Use o for masculine and a for feminine." }],
  contrastImageUrl: "",
  topics: [{ id: "topico-1", tableTitle: "Comparison", contrastNote: "Portuguese verb endings show the subject." }],
  listTitle: "Quick Replies",
  promptItems: [{ id: "prompt-1", statementPt: "Como estás?", starterPt: "Estou...", meaningEn: "How are you?" }],
  verbs: [{ id: "verbo-1", verbPt: "falar", meaningEn: "to speak", endingPattern: "-o, -as, -a, -amos, -am" }],
  setsT8: [{ id: "conjunto-1", setTitle: "Word Cards", cards: [{ imageUrl: "", wordPt: "o café", wordEn: "the coffee" }] }],
  charactersT9: [
    { id: "personagem-a", name: "Ana", imageUrl: "" },
    { id: "personagem-b", name: "Bruno", imageUrl: "" },
  ],
  scenesT9: [{
    id: "cena-t9-1",
    title: "No café",
    imageUrl: "",
    turns: [{
      id: "fala-t9-1-1",
      speakerId: "personagem-a",
      textPt: "Bom dia! O que vai querer?",
      textEn: "Good morning! What would you like?",
      responsePt: "Quero um café, por favor.",
      responseEn: "I would like a coffee, please.",
    }],
  }],
  quizTitle: "Revisão rápida",
  quizItems: [{ id: "q-1", perguntaPt: "Como se diz 'obrigado' em inglês?", opcoes: ["Thank you", "Please", "Sorry"], resposta: "Thank you" }],
};

const toList = (d) => (Array.isArray(d) ? d : Array.isArray(d?.dados) ? d.dados : Array.isArray(d?.data) ? d.data : []);
const parseConteudo = (raw) => {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try { return JSON.parse(raw); } catch { return {}; }
};

function normalizarLinhas(linhas) {
  return linhas.map((linha, i) => {
    const pos = linha.mouthPosition || linha.mouthBubble?.mobile || MOUTH_POSITION;
    return { ...linha, lineId: linha.lineId || `fala-${i + 1}`, mouthPosition: { x: Number(pos.x ?? MOUTH_POSITION.x), y: Number(pos.y ?? MOUTH_POSITION.y) } };
  });
}

function ImageField({ label, value, onChange, onUploadingChange }) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function uploadImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setUploadError("Escolha um ficheiro de imagem.");
    if (file.size > 5 * 1024 * 1024) return setUploadError("A imagem não pode ultrapassar 5 MB.");

    const body = new FormData();
    body.append("imagem", file);
    setUploading(true);
    setUploadError("");
    onUploadingChange?.(true);
    try {
      const data = await ownerSend("/owner2/licoes/imagem", "POST", body);
      const url = data?.url ?? data?.dados?.url ?? data?.data?.url;
      if (!url) throw new Error("URL da imagem em falta.");
      onChange(url);
    } catch (e) {
      setUploadError(e.message);
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  }

  return (
    <div className="ou-image-field">
      <div className="ou-image-controls">
        <input
          type="url"
          className="ou-input"
          placeholder={`URL da imagem ${label ? `(${label})` : ""}`}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          disabled={uploading}
        />
        <label className={`ou-file-button ${uploading ? "is-uploading" : ""}`}>
          {uploading ? "A enviar..." : "Escolher ficheiro"}
          <input type="file" accept="image/*" onChange={uploadImage} disabled={uploading} />
        </label>
      </div>
      {uploadError && <span className="ou-image-error">{uploadError}</span>}
    </div>
  );
}

function montarConteudoJson(tplId, form) {
  const base = {
    lang: form.lang || "pt-PT",
    sectionLabel: form.tag || "",
    lessonTitle: form.titulo || "",
    lessonDescription: form.descricao || "",
  };
  const mapa = {
    t1: { scene: { imageUrl: form.sceneImageUrl || "", lines: form.lines || [] } },
    t2: { scene: { imageUrl: "", lines: form.speakingLines || [] }, speaking: { promptPt: form.speakPromptPt || "", promptEn: form.speakPromptEn || "" } },
    t3: { data: { imageUrl: form.passageImageUrl || "", passageTitle: form.passageTitle || "", passagePt: form.passagePt || "", passageEn: form.passageEn || "", questions: form.questions || [] } },
    t4: { lesson: { imageUrl: form.ruleImageUrl || "", rules: form.rules || [] } },
    t5: { lesson: { imageUrl: form.contrastImageUrl || "", topics: form.topics || [] } },
    t6: { lesson: { listTitle: form.listTitle || "", items: form.promptItems || [] } },
    t7: { lesson: { verbs: form.verbs || [] } },
    t8: { lesson: { sets: form.setsT8 || [] } },
    t9: { lesson: { characters: form.charactersT9 || [], scenes: form.scenesT9 || [] } },
    t10: { quiz: { title: form.quizTitle || "", items: form.quizItems || [] } },
  };
  return { ...base, ...(mapa[tplId] || mapa.t1) };
}

function CriarLicaoConteudo() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isOwner = useUserInfo((s) => s.user?.perfil) === "owner";

  const licaoIdParam = searchParams.get("licaoId") || searchParams.get("editId") || searchParams.get("id") || "";
  const moduloIdParam = searchParams.get("moduloId") || "";

  const [editLessonId, setEditLessonId] = useState("");
  const [imagensEnviando, setImagensEnviando] = useState(0);
  const [tplId, setTplId] = useState("t1");
  const [device, setDevice] = useState("mobile");
  const [moduloId, setModuloId] = useState(moduloIdParam);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState(FORM_INICIAL);

  const { data: modData, error: errMod } = useSWR(isOwner ? "/owner2/modulos" : null, ownerFetcher, {
    ...BASE_SWR,
    dedupingInterval: 300_000,
  });
  const modulos = useMemo(() => toList(modData), [modData]);

  const { data: licaoData, isLoading: carregandoLicao } = useSWR(
    isOwner && licaoIdParam ? `/owner2/licoes?id=${encodeURIComponent(licaoIdParam)}` : null,
    ownerFetcher,
    { ...BASE_SWR, dedupingInterval: 120_000 }
  );

  useEffect(() => {
    if (!licaoIdParam) return;
    let licao = licaoData?.dados ?? licaoData;
    if (!licao) {
      try {
        const cached = JSON.parse(localStorage.getItem("pmax_owner_licao_editar") || "null");
        if (String(cached?.id) === String(licaoIdParam)) licao = cached;
      } catch {}
    }
    if (!licao || Array.isArray(licao)) return;

    const c = parseConteudo(licao.conteudo ?? licao.conteudo_json);
    const tplLower = String(licao.template || "T1").toLowerCase();
    const savedChars = Array.isArray(c.lesson?.characters) ? c.lesson.characters : [];
    const charactersT9 = FORM_INICIAL.charactersT9.map((fb, i) => ({ ...fb, ...(savedChars[i] || {}), id: savedChars[i]?.id || fb.id }));

    setEditLessonId(String(licao.id));
    setTplId(TEMPLATES.some((t) => t.id === tplLower) ? tplLower : "t1");
    setModuloId(String(licao.modulo_id || moduloIdParam || ""));
    setErro("");
    setForm({
      ...FORM_INICIAL,
      code: licao.codigo || FORM_INICIAL.code,
      tag: licao.tag || c.sectionLabel || FORM_INICIAL.tag,
      titulo: licao.titulo || c.lessonTitle || FORM_INICIAL.titulo,
      descricao: licao.descricao || c.lessonDescription || FORM_INICIAL.descricao,
      tempo_estimado: licao.duracao ?? licao.tempo_estimado_min ?? FORM_INICIAL.tempo_estimado,
      status: licao.ativo ?? Boolean(licao.status),
      ordem: licao.ordem ?? FORM_INICIAL.ordem,
      lang: c.lang || FORM_INICIAL.lang,
      sceneImageUrl: c.scene?.imageUrl ?? FORM_INICIAL.sceneImageUrl,
      lines: Array.isArray(c.scene?.lines) && c.scene.lines.length ? normalizarLinhas(c.scene.lines) : FORM_INICIAL.lines,
      speakPromptPt: c.speaking?.promptPt ?? FORM_INICIAL.speakPromptPt,
      speakPromptEn: c.speaking?.promptEn ?? FORM_INICIAL.speakPromptEn,
      speakingLines: Array.isArray(c.scene?.lines) && c.scene.lines.length ? c.scene.lines : FORM_INICIAL.speakingLines,
      passageImageUrl: c.data?.imageUrl ?? FORM_INICIAL.passageImageUrl,
      passageTitle: c.data?.passageTitle ?? FORM_INICIAL.passageTitle,
      passagePt: c.data?.passagePt ?? FORM_INICIAL.passagePt,
      passageEn: c.data?.passageEn ?? FORM_INICIAL.passageEn,
      questions: Array.isArray(c.data?.questions) && c.data.questions.length ? c.data.questions : FORM_INICIAL.questions,
      ruleImageUrl: c.lesson?.imageUrl ?? FORM_INICIAL.ruleImageUrl,
      rules: Array.isArray(c.lesson?.rules) && c.lesson.rules.length ? c.lesson.rules : FORM_INICIAL.rules,
      contrastImageUrl: c.lesson?.imageUrl ?? FORM_INICIAL.contrastImageUrl,
      topics: Array.isArray(c.lesson?.topics) && c.lesson.topics.length ? c.lesson.topics : FORM_INICIAL.topics,
      listTitle: c.lesson?.listTitle ?? FORM_INICIAL.listTitle,
      promptItems: Array.isArray(c.lesson?.items) && c.lesson.items.length ? c.lesson.items : FORM_INICIAL.promptItems,
      verbs: Array.isArray(c.lesson?.verbs) && c.lesson.verbs.length ? c.lesson.verbs : FORM_INICIAL.verbs,
      setsT8: Array.isArray(c.lesson?.sets) && c.lesson.sets.length ? c.lesson.sets : FORM_INICIAL.setsT8,
      charactersT9,
      scenesT9: Array.isArray(c.lesson?.scenes) && c.lesson.scenes.length ? c.lesson.scenes : FORM_INICIAL.scenesT9,
      quizTitle: c.quiz?.title ?? FORM_INICIAL.quizTitle,
      quizItems: Array.isArray(c.quiz?.items) && c.quiz.items.length ? c.quiz.items : FORM_INICIAL.quizItems,
    });
  }, [licaoData, licaoIdParam, moduloIdParam]);

  const tplAtual = TEMPLATES.find((t) => t.id === tplId) || TEMPLATES[0];
  const setCampo = (chave, valor) => { setErro(""); setForm((prev) => ({ ...prev, [chave]: valor })); };
  const atualizarContagemUploads = (ativo) => setImagensEnviando((c) => Math.max(0, c + (ativo ? 1 : -1)));
  const atualizarLista = (chave, i, campo, valor) => setCampo(chave, form[chave].map((item, idx) => (idx === i ? { ...item, [campo]: valor } : item)));

  const moverItem = (chave, i, mov) => {
    const dest = i + mov;
    const itens = form[chave];
    if (!Array.isArray(itens) || dest < 0 || dest >= itens.length) return;
    const next = [...itens];
    [next[i], next[dest]] = [next[dest], next[i]];
    setCampo(chave, next);
  };

  const removerItem = (chave, i) => setCampo(chave, form[chave].filter((_, idx) => idx !== i));

  const atualizarPosicaoBalao = (i, eixo, valor) =>
    setCampo("lines", form.lines.map((ln, idx) => idx !== i ? ln : {
      ...ln,
      mouthPosition: { ...(ln.mouthPosition || MOUTH_POSITION), [eixo]: valor === "" ? "" : Math.min(100, Math.max(0, Number(valor))) },
    }));

  async function guardarLicao() {
    if (carregandoLicao) return setErro("Aguarde o carregamento da lição.");
    if (imagensEnviando > 0) return setErro("Aguarde o envio das imagens.");
    if (!moduloId) return setErro("Escolha o módulo antes de guardar.");
    if (!form.code.trim() || !form.titulo.trim()) return setErro("Preencha código e título.");

    setSalvando(true);
    setErro("");
    try {
      const payload = {
        ...(editLessonId ? { id: editLessonId } : {}),
        modulo_id: moduloId,
        codigo: form.code.trim(),
        template: tplId.replace("t", ""),
        titulo: form.titulo.trim(),
        descricao: form.descricao.trim() || null,
        ordem: Number(form.ordem) || 1,
        duracao: Number(form.tempo_estimado) || 30,
        conteudo: montarConteudoJson(tplId, form),
        ativo: Boolean(form.status),
        estado: form.status ? "publicado" : "rascunho",
      };
      await ownerSend("/owner2/licoes", editLessonId ? "PUT" : "POST", payload);
      router.push("/dashboard/owner/lnms");
    } catch (e) {
      if (e?.status === 401) return router.replace("/auth/login");
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  function renderAcoesLista(chave, i, total) {
    return (
      <div className="ou-dialogue-actions">
        <button type="button" className="ou-icon-button" disabled={i === 0} onClick={() => moverItem(chave, i, -1)}><LuArrowUp /></button>
        <button type="button" className="ou-icon-button" disabled={i === total - 1} onClick={() => moverItem(chave, i, 1)}><LuArrowDown /></button>
        <button type="button" className="ou-icon-button is-danger" onClick={() => removerItem(chave, i)}><LuTrash2 /></button>
      </div>
    );
  }

  function renderTemplate() {
    const base = { sectionLabel: form.tag, lessonTitle: form.titulo, lessonDescription: form.descricao, lang: form.lang, device, viewMode: device };
    if (tplId === "t1") return <Template1 {...base} scene={{ imageUrl: form.sceneImageUrl, lines: form.lines }} />;
    if (tplId === "t2") return <Template2 {...base} scene={{ lines: form.speakingLines }} speaking={{ promptPt: form.speakPromptPt, promptEn: form.speakPromptEn }} />;
    if (tplId === "t3") return <Template3 {...base} data={{ imageUrl: form.passageImageUrl, passageTitle: form.passageTitle, passagePt: form.passagePt, passageEn: form.passageEn, questions: form.questions }} />;
    if (tplId === "t4") return <Template4 {...base} lesson={{ imageUrl: form.ruleImageUrl, rules: form.rules }} />;
    if (tplId === "t5") return <Template5 {...base} lesson={{ imageUrl: form.contrastImageUrl, topics: form.topics }} />;
    if (tplId === "t6") return <Template6 {...base} lesson={{ listTitle: form.listTitle, items: form.promptItems }} />;
    if (tplId === "t7") return <Template7 {...base} lesson={{ verbs: form.verbs }} />;
    if (tplId === "t8") return <Template8 {...base} lesson={{ sets: form.setsT8 }} />;
    if (tplId === "t9") return <Template9 {...base} lesson={{ characters: form.charactersT9, scenes: form.scenesT9 }} />;
    return <Template10 {...base} quiz={{ title: form.quizTitle, items: form.quizItems }} />;
  }

  function renderQuadro(idx) {
    if (tplId === "t1" && idx === 0) {
      return (
        <div className="ou-box-body">
          <ImageField label="da cena" value={form.sceneImageUrl} onChange={(v) => setCampo("sceneImageUrl", v)} onUploadingChange={atualizarContagemUploads} />
          {form.lines.map((ln, i) => (
            <div key={ln.lineId || i} className="ou-dialogue-row">
              <input className="ou-input" placeholder="Personagem" value={ln.speaker} onChange={(e) => atualizarLista("lines", i, "speaker", e.target.value)} />
              <input className="ou-input" placeholder="Texto PT" value={ln.textPt} onChange={(e) => atualizarLista("lines", i, "textPt", e.target.value)} />
              <input className="ou-input" placeholder="Texto EN" value={ln.textEn} onChange={(e) => atualizarLista("lines", i, "textEn", e.target.value)} />
              {renderAcoesLista("lines", i, form.lines.length)}
            </div>
          ))}
          <button type="button" className="ou-btn-secondary" onClick={() => setCampo("lines", [...form.lines, { lineId: `fala-${Date.now()}`, speaker: "", textPt: "", textEn: "", mouthPosition: MOUTH_POSITION }])}>+ Adicionar fala</button>
        </div>
      );
    }
    if (tplId === "t1" && idx === 1) {
      return (
        <div className="ou-box-body ou-bubble-grid">
          {form.lines.map((ln, i) => (
            <div key={ln.lineId || i} className="ou-bubble-row">
              <strong>Fala {i + 1} · {ln.speaker || "Sem personagem"}</strong>
              <div className="ou-coordinate-pair">
                {["x", "y"].map((axis) => (
                  <label key={axis} className="ou-coordinate-field">
                    <span>{axis.toUpperCase()}{i + 1}</span>
                    <input type="number" min="0" max="100" className="ou-input ou-xy" value={ln.mouthPosition?.[axis] ?? ""} onChange={(e) => atualizarPosicaoBalao(i, axis, e.target.value)} />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      );
    }
    if (tplId === "t2") {
      return (
        <div className="ou-box-body">
          <div className="ou-row-2">
            <input className="ou-input" placeholder="Prompt PT" value={form.speakPromptPt} onChange={(e) => setCampo("speakPromptPt", e.target.value)} />
            <input className="ou-input" placeholder="Prompt EN" value={form.speakPromptEn} onChange={(e) => setCampo("speakPromptEn", e.target.value)} />
          </div>
          {form.speakingLines.map((line, i) => (
            <div key={line.lineId || i} className="ou-dialogue-row">
              <input className="ou-input" placeholder="Texto PT" value={line.textPt} onChange={(e) => atualizarLista("speakingLines", i, "textPt", e.target.value)} />
              <input className="ou-input" placeholder="Texto EN" value={line.textEn} onChange={(e) => atualizarLista("speakingLines", i, "textEn", e.target.value)} />
              {renderAcoesLista("speakingLines", i, form.speakingLines.length)}
            </div>
          ))}
        </div>
      );
    }
    if (tplId === "t10") {
      return (
        <div className="ou-box-body">
          <input className="ou-input" placeholder="Título do quiz" value={form.quizTitle} onChange={(e) => setCampo("quizTitle", e.target.value)} />
          {form.quizItems.map((q, i) => (
            <div key={q.id || i} className="ou-dialogue-row">
              <input className="ou-input" placeholder="Pergunta PT" value={q.perguntaPt} onChange={(e) => atualizarLista("quizItems", i, "perguntaPt", e.target.value)} />
              <input className="ou-input" placeholder="Resposta certa" value={q.resposta} onChange={(e) => atualizarLista("quizItems", i, "resposta", e.target.value)} />
              {renderAcoesLista("quizItems", i, form.quizItems.length)}
            </div>
          ))}
          <button type="button" className="ou-btn-secondary" onClick={() => setCampo("quizItems", [...form.quizItems, { id: `q-${Date.now()}`, perguntaPt: "", opcoes: [], resposta: "" }])}>+ Adicionar pergunta</button>
        </div>
      );
    }
    return (
      <div className="ou-box-body">
        <input className="ou-input" placeholder="Título / referência" value={form.passageTitle} onChange={(e) => setCampo("passageTitle", e.target.value)} />
        <textarea className="ou-textarea" rows={2} placeholder="Conteúdo PT" value={form.passagePt} onChange={(e) => setCampo("passagePt", e.target.value)} />
        <textarea className="ou-textarea" rows={2} placeholder="Conteúdo EN" value={form.passageEn} onChange={(e) => setCampo("passageEn", e.target.value)} />
      </div>
    );
  }

  return (
    <div className="ou-page">
      <HeaderOwner titulo={editLessonId ? "Editar Lição" : "Criar Lição (LNMs+)"} subtitulo="Template, quadros e pré-visualização" />

      {(erro || errMod) && <div className="ou-error">{erro || errMod?.message}</div>}

      <div className="ou-tpl-bar">
        {TEMPLATES.map((t) => (
          <button key={t.id} type="button" className={`ou-tpl-btn ${tplId === t.id ? "is-active" : ""}`} onClick={() => setTplId(t.id)}>
            <strong>{t.code}</strong><span>{t.name}</span>
          </button>
        ))}
      </div>

      <div className="ou-layout">
        <section className="ou-editor">
          <div className="ou-box">
            <div className="ou-row-2">
              <select className="ou-input" value={moduloId} onChange={(e) => setModuloId(e.target.value)}>
                <option value="">Escolha o módulo</option>
                {modulos.map((m) => <option key={m.id} value={m.id}>{m.titulo}</option>)}
              </select>
              <input className="ou-input" placeholder="Código (ex: LIC-01)" value={form.code} onChange={(e) => setCampo("code", e.target.value)} />
            </div>
            <div className="ou-row-2">
              <input className="ou-input" placeholder="Título" value={form.titulo} onChange={(e) => setCampo("titulo", e.target.value)} />
              <input className="ou-input" placeholder="Tag / Secção" value={form.tag} onChange={(e) => setCampo("tag", e.target.value)} />
            </div>
            <textarea className="ou-textarea" rows={2} placeholder="Descrição" value={form.descricao} onChange={(e) => setCampo("descricao", e.target.value)} />
          </div>

          {tplAtual.quadros.map((qd, idx) => (
            <div key={qd} className="ou-box">
              <div className="ou-box-head"><strong>{qd}</strong></div>
              {renderQuadro(idx)}
            </div>
          ))}

          <div className="ou-actions">
            <button type="button" className="ou-btn-primary" disabled={salvando || imagensEnviando > 0} onClick={guardarLicao}>
              {salvando ? "A guardar..." : editLessonId ? "Atualizar Lição" : "Guardar Lição"}
            </button>
          </div>
        </section>

        <aside className="ou-preview">
          <SeletorDispositivo value={device} onChange={setDevice} />
          <EmuladorDispositivo device={device}>{renderTemplate()}</EmuladorDispositivo>
        </aside>
      </div>
    </div>
  );
}

export default function UploadLicoesPage() {
  return (
    <Suspense fallback={<div className="ou-loading">A carregar...</div>}>
      <CriarLicaoConteudo />
    </Suspense>
  );
}