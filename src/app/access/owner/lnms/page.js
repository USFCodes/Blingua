"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import {
  LuBookOpen,
  LuCheck,
  LuChevronRight,
  LuCloudUpload,
  LuGlobe,
  LuLayers,
  LuPencil,
  LuPlus,
  LuSearch,
  LuX,
} from "react-icons/lu";
import { useUserInfo } from "@/app/components/Zustand";
import { ownerFetcher, ownerSend } from "@/app/components/Fetcher";
import HeaderOwner from "@/app/components/Header";

const BASE_SWR = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  refreshInterval: 0,
  shouldRetryOnError: false,
  keepPreviousData: true,
};

const FORM_LINGUA_VAZIO = { codigo: "", nome: "", variante: "", ativo: true };
const FORM_NIVEL_VAZIO = {
  ling_origem_id: "",
  ling_alvo_id: "",
  codigo: "",
  nome: "",
  ordem: 1,
  ativo: true,
};
const FORM_MODULO_VAZIO = {
  codigo: "",
  titulo: "",
  descricao: "",
  custo: 0,
  ordem: 1,
  ativo: true,
};

function normalizarLista(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.dados)) return payload.dados;
  if (Array.isArray(payload?.data)) return payload.data;
  if (payload?.dados && typeof payload.dados === "object") return [payload.dados];
  if (payload?.data && typeof payload.data === "object") return [payload.data];
  return [];
}

function getNivelId(item) {
  return String(item?.nivel_id ?? item?.nivelId ?? "");
}

function escolherNivelPadrao(niveisDaLista) {
  if (!niveisDaLista.length) return "";
  const nivelA0 = niveisDaLista.find((n) => {
    const cod = String(n.codigo || "").trim().toUpperCase();
    const nome = String(n.nome || "").trim().toUpperCase();
    return cod === "A0" || nome.startsWith("A0");
  });
  return String((nivelA0 || niveisDaLista[0]).id);
}

export default function OwnerLnmsPage() {
  const router = useRouter();
  const user = useUserInfo((s) => s.user);
  const isOwner = user?.perfil === "owner";

  const {
    data: lingData,
    error: errLing,
    isLoading: loadLing,
    mutate: mutateLinguas,
  } = useSWR(isOwner ? "/owner2/linguas" : null, ownerFetcher, {
    ...BASE_SWR,
    dedupingInterval: 600_000,
  });

  const [lingOrigemId, setLingOrigemId] = useState("");
  const [lingAlvoId, setLingAlvoId] = useState("");
  const [nivelId, setNivelId] = useState("");
  const [busca, setBusca] = useState("");

  const niveisKey = useMemo(() => {
    if (!isOwner) return null;
    const params = new URLSearchParams();
    if (lingOrigemId) params.set("ling_origem_id", lingOrigemId);
    if (lingAlvoId) params.set("ling_alvo_id", lingAlvoId);
    const qs = params.toString();
    return qs ? `/owner2/niveis?${qs}` : "/owner2/niveis";
  }, [isOwner, lingOrigemId, lingAlvoId]);

  const {
    data: nivData,
    error: errNiv,
    isLoading: loadNiv,
    mutate: mutateNiveis,
  } = useSWR(niveisKey, ownerFetcher, {
    ...BASE_SWR,
    dedupingInterval: 600_000,
  });

  const modulosKey = useMemo(() => {
    if (!isOwner) return null;
    const params = new URLSearchParams();
    if (nivelId) params.set("nivel_id", nivelId);
    if (busca.trim()) params.set("busca", busca.trim());
    const qs = params.toString();
    return qs ? `/owner2/modulos?${qs}` : "/owner2/modulos";
  }, [isOwner, nivelId, busca]);

  const {
    data: modData,
    error: errMod,
    isLoading: loadMod,
    mutate: mutateModulos,
  } = useSWR(modulosKey, ownerFetcher, {
    ...BASE_SWR,
    dedupingInterval: 300_000,
  });

  const linguas = useMemo(() => normalizarLista(lingData), [lingData]);
  const niveis = useMemo(() => normalizarLista(nivData), [nivData]);
  const modulos = useMemo(() => normalizarLista(modData), [modData]);

  const carregando = loadLing || loadNiv || loadMod;

  // Gaveta lateral de lições (40% no desktop)
  const [moduloLicoes, setModuloLicoes] = useState(null);
  const moduloLicoesId = moduloLicoes?.id ?? null;

  const {
    data: licoesData,
    error: errLicoes,
    isLoading: loadLicoes,
    mutate: mutateLicoes,
  } = useSWR(
    isOwner && moduloLicoesId
      ? `/owner2/modulos/licoes?modulo_id=${encodeURIComponent(moduloLicoesId)}`
      : null,
    ownerFetcher,
    { ...BASE_SWR, dedupingInterval: 120_000 }
  );

  const licoes = useMemo(() => normalizarLista(licoesData), [licoesData]);

  const [formAberto, setFormAberto] = useState(null);
  const [editLinguaId, setEditLinguaId] = useState(null);
  const [formLingua, setFormLingua] = useState(FORM_LINGUA_VAZIO);
  const [editNivelId, setEditNivelId] = useState(null);
  const [formNivel, setFormNivel] = useState(FORM_NIVEL_VAZIO);
  const [editModuloId, setEditModuloId] = useState(null);
  const [formModulo, setFormModulo] = useState(FORM_MODULO_VAZIO);

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    const status = errLing?.status || errNiv?.status || errMod?.status;
    if (status === 401) router.replace("/auth/login");
  }, [errLing, errNiv, errMod, router]);

  // Seleciona língua alvo padrão (Português) e língua origem inicial
  useEffect(() => {
    if (!linguas.length) return;

    if (!lingAlvoId) {
      const pt =
        linguas.find((l) => {
          const nome = String(l.nome || "").toLowerCase();
          const cod = String(l.codigo || "").toLowerCase();
          return nome.includes("portugu") || cod === "pt" || cod === "pt-pt" || cod === "pt-br";
        }) || linguas[0];
      setLingAlvoId(String(pt.id));
    }

    if (!lingOrigemId) {
      const origem = linguas.find((l) => String(l.id) !== String(lingAlvoId)) || linguas[0];
      if (origem) setLingOrigemId(String(origem.id));
    }
  }, [linguas, lingAlvoId, lingOrigemId]);

  useEffect(() => {
    if (!niveis.length) return;
    const valido = niveis.some((n) => String(n.id) === String(nivelId));
    if (!nivelId || !valido) {
      setNivelId(escolherNivelPadrao(niveis));
    }
  }, [niveis, nivelId]);

  function atualizarTudo() {
    setErro("");
    const tarefas = [mutateLinguas(), mutateNiveis(), mutateModulos()];
    if (moduloLicoesId) tarefas.push(mutateLicoes());
    return Promise.all(tarefas);
  }

  function fecharFormularios() {
    setFormAberto(null);
    setEditLinguaId(null);
    setEditNivelId(null);
    setEditModuloId(null);
  }

  // --- LÍNGUAS ---
  function abrirNovaLingua() {
    setErro("");
    setEditLinguaId(null);
    setFormLingua(FORM_LINGUA_VAZIO);
    setFormAberto("lingua");
  }

  function abrirEditarLingua(item) {
    setErro("");
    setEditLinguaId(item.id);
    setFormLingua({
      codigo: item.codigo || "",
      nome: item.nome || "",
      variante: item.variante || "",
      ativo: item.ativo !== false,
    });
    setFormAberto("lingua");
  }

  async function salvarLingua(e) {
    e.preventDefault();
    const codigo = formLingua.codigo.trim();
    const nome = formLingua.nome.trim();
    if (!codigo || !nome) return;

    setSalvando(true);
    setErro("");
    setAviso("");

    try {
      const criada = await ownerSend("/owner2/linguas", editLinguaId ? "PUT" : "POST", {
        ...(editLinguaId ? { id: editLinguaId } : {}),
        codigo,
        nome,
        variante: formLingua.variante.trim() || null,
        ativo: Boolean(formLingua.ativo),
      });

      if (!editLinguaId && criada?.id) {
        setLingAlvoId(String(criada.id));
      }

      setAviso(editLinguaId ? "Língua atualizada." : "Nova língua criada.");
      fecharFormularios();
      await mutateLinguas();
    } catch (err) {
      if (err?.status === 401) return router.replace("/auth/login");
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  // --- NÍVEIS ---
  function abrirNovoNivel() {
    setErro("");
    setEditNivelId(null);
    setFormNivel({
      ...FORM_NIVEL_VAZIO,
      ling_origem_id: lingOrigemId,
      ling_alvo_id: lingAlvoId,
      ordem: niveis.length + 1,
    });
    setFormAberto("nivel");
  }

  function abrirEditarNivel(item) {
    setErro("");
    setEditNivelId(item.id);
    setFormNivel({
      ling_origem_id: String(item.ling_origem_id || lingOrigemId || ""),
      ling_alvo_id: String(item.ling_alvo_id || lingAlvoId || ""),
      codigo: item.codigo || "",
      nome: item.nome || "",
      ordem: item.ordem || 1,
      ativo: item.ativo !== false,
    });
    setFormAberto("nivel");
  }

  async function salvarNivel(e) {
    e.preventDefault();
    const lingOrigem = formNivel.ling_origem_id || lingOrigemId;
    const lingAlvo = formNivel.ling_alvo_id || lingAlvoId;
    const codigo = formNivel.codigo.trim();
    const nome = (formNivel.nome || codigo).trim();
    if (!lingOrigem || !lingAlvo || !codigo || !nome) return;

    setSalvando(true);
    setErro("");
    setAviso("");

    try {
      const criado = await ownerSend("/owner2/niveis", editNivelId ? "PUT" : "POST", {
        ...(editNivelId ? { id: editNivelId } : {}),
        ling_origem_id: lingOrigem,
        ling_alvo_id: lingAlvo,
        codigo,
        nome,
        ordem: Number(formNivel.ordem) || 1,
        ativo: Boolean(formNivel.ativo),
      });

      if (!editNivelId && criado?.id) setNivelId(String(criado.id));

      setAviso(editNivelId ? "Nível atualizado." : "Novo nível criado.");
      fecharFormularios();
      await mutateNiveis();
    } catch (err) {
      if (err?.status === 401) return router.replace("/auth/login");
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  // --- MÓDULOS ---
  function abrirNovoModulo() {
    if (!nivelId) return;
    setErro("");
    setEditModuloId(null);
    setFormModulo({ ...FORM_MODULO_VAZIO, ordem: modulos.length + 1 });
    setFormAberto("modulo");
  }

  function abrirEditarModulo(item) {
    setErro("");
    setEditModuloId(item.id);
    setFormModulo({
      codigo: item.codigo || "",
      titulo: item.titulo || "",
      descricao: item.descricao || "",
      custo: item.custo ?? 0,
      ordem: item.ordem || 1,
      ativo: item.ativo !== false,
    });
    setFormAberto("modulo");
  }

  async function salvarModulo(e) {
    e.preventDefault();
    const titulo = formModulo.titulo.trim();
    if (!nivelId || !titulo) return;

    setSalvando(true);
    setErro("");
    setAviso("");

    try {
      await ownerSend("/owner2/modulos", editModuloId ? "PUT" : "POST", {
        ...(editModuloId ? { id: editModuloId } : {}),
        nivel_id: nivelId,
        ordem: Number(formModulo.ordem) || 1,
        titulo,
        descricao: formModulo.descricao.trim() || null,
        custo: Number(formModulo.custo) || 0,
        ativo: Boolean(formModulo.ativo),
      });

      setAviso(editModuloId ? "Módulo atualizado." : "Novo módulo criado.");
      fecharFormularios();
      await mutateModulos();
    } catch (err) {
      if (err?.status === 401) return router.replace("/auth/login");
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  const linguaAlvoAtual = useMemo(
    () => linguas.find((l) => String(l.id) === String(lingAlvoId)),
    [linguas, lingAlvoId]
  );
  const nivelAtual = useMemo(
    () => niveis.find((n) => String(n.id) === String(nivelId)),
    [niveis, nivelId]
  );

  const modulosFiltrados = useMemo(() => {
    if (!nivelId) return modulos;
    return modulos.filter((m) => getNivelId(m) === String(nivelId));
  }, [modulos, nivelId]);

  const erroCarregamento = errLing || errNiv || errMod;
  const gavetaAberta = Boolean(moduloLicoes);

  return (
    <div className={`lnm-shell ${gavetaAberta ? "has-licoes-open" : ""}`}>
      <div className="lnm-container">
        <HeaderOwner
          titulo="Línguas, Níveis e Módulos"
          subtitulo="Siga os 3 passos abaixo para organizar os cursos"
          onRefresh={atualizarTudo}
          carregando={carregando}
        >
          <Link href="/dashboard/owner/lnms/quadros" className="lnm-btn-top">
            <LuLayers />
            <span>Ver Qds</span>
          </Link>
          <Link href="/dashboard/owner/upload-licoes" className="lnm-btn-top">
            <LuCloudUpload />
            <span>Criar Lições</span>
          </Link>
        </HeaderOwner>

        {(erro || erroCarregamento) && (
          <div className="lnm-alert is-err" role="alert">
            {erro || erroCarregamento?.message || "Não foi possível carregar os dados do LNMS."}
          </div>
        )}
        {aviso && (
          <div className="lnm-alert is-ok" role="status">
            {aviso}
          </div>
        )}

        {formAberto === "lingua" && (
          <form onSubmit={salvarLingua} className="lnm-drawer is-orange">
            <div className="lnm-drawer-head">
              <h3>{editLinguaId ? "Editar Língua" : "Adicionar Nova Língua"}</h3>
              <button type="button" onClick={fecharFormularios} className="lnm-icon-close" aria-label="Fechar">
                <LuX />
              </button>
            </div>
            <div className="lnm-form-grid">
              <label className="lnm-field">
                <span>Código *</span>
                <input
                  type="text"
                  placeholder="Ex: pt-PT"
                  value={formLingua.codigo}
                  onChange={(e) => setFormLingua((prev) => ({ ...prev, codigo: e.target.value }))}
                  required
                />
              </label>
              <label className="lnm-field">
                <span>Nome *</span>
                <input
                  type="text"
                  placeholder="Ex: Português"
                  value={formLingua.nome}
                  onChange={(e) => setFormLingua((prev) => ({ ...prev, nome: e.target.value }))}
                  required
                />
              </label>
              <label className="lnm-field">
                <span>Variante</span>
                <input
                  type="text"
                  placeholder="Ex: Europeu"
                  value={formLingua.variante}
                  onChange={(e) => setFormLingua((prev) => ({ ...prev, variante: e.target.value }))}
                />
              </label>
            </div>
            <div className="lnm-drawer-foot">
              <label className="lnm-check">
                <input
                  type="checkbox"
                  checked={formLingua.ativo}
                  onChange={(e) => setFormLingua((prev) => ({ ...prev, ativo: e.target.checked }))}
                />
                <span>Ativa para alunos</span>
              </label>
              <button type="submit" disabled={salvando} className="lnm-btn-save is-orange">
                <LuCheck />
                <span>{salvando ? "A guardar..." : "Guardar Língua"}</span>
              </button>
            </div>
          </form>
        )}

        {formAberto === "nivel" && (
          <form onSubmit={salvarNivel} className="lnm-drawer is-orange">
            <div className="lnm-drawer-head">
              <h3>{editNivelId ? "Editar Nível" : "Novo Nível"}</h3>
              <button type="button" onClick={fecharFormularios} className="lnm-icon-close" aria-label="Fechar">
                <LuX />
              </button>
            </div>
            <div className="lnm-form-grid">
              <label className="lnm-field">
                <span>Língua Origem *</span>
                <select
                  value={formNivel.ling_origem_id}
                  onChange={(e) => setFormNivel((prev) => ({ ...prev, ling_origem_id: e.target.value }))}
                  required
                >
                  <option value="">Selecionar</option>
                  {linguas.map((l) => (
                    <option key={l.id} value={l.id}>{l.nome}</option>
                  ))}
                </select>
              </label>
              <label className="lnm-field">
                <span>Língua Alvo *</span>
                <select
                  value={formNivel.ling_alvo_id}
                  onChange={(e) => setFormNivel((prev) => ({ ...prev, ling_alvo_id: e.target.value }))}
                  required
                >
                  <option value="">Selecionar</option>
                  {linguas.map((l) => (
                    <option key={l.id} value={l.id}>{l.nome}</option>
                  ))}
                </select>
              </label>
              <label className="lnm-field">
                <span>Código *</span>
                <input
                  type="text"
                  placeholder="Ex: A0"
                  value={formNivel.codigo}
                  onChange={(e) => setFormNivel((prev) => ({ ...prev, codigo: e.target.value }))}
                  required
                />
              </label>
              <label className="lnm-field">
                <span>Nome *</span>
                <input
                  type="text"
                  placeholder="Ex: Inicial A0"
                  value={formNivel.nome}
                  onChange={(e) => setFormNivel((prev) => ({ ...prev, nome: e.target.value }))}
                  required
                />
              </label>
              <label className="lnm-field">
                <span>Ordem</span>
                <input
                  type="number"
                  min="1"
                  value={formNivel.ordem}
                  onChange={(e) => setFormNivel((prev) => ({ ...prev, ordem: e.target.value }))}
                />
              </label>
            </div>
            <div className="lnm-drawer-foot">
              <label className="lnm-check">
                <input
                  type="checkbox"
                  checked={formNivel.ativo}
                  onChange={(e) => setFormNivel((prev) => ({ ...prev, ativo: e.target.checked }))}
                />
                <span>Nível ativo</span>
              </label>
              <button type="submit" disabled={salvando} className="lnm-btn-save is-orange">
                <LuCheck />
                <span>{salvando ? "A guardar..." : "Guardar Nível"}</span>
              </button>
            </div>
          </form>
        )}

        {formAberto === "modulo" && (
          <form onSubmit={salvarModulo} className="lnm-drawer is-blue">
            <div className="lnm-drawer-head">
              <h3>
                {editModuloId
                  ? "Editar Módulo"
                  : `Novo Módulo em ${nivelAtual?.codigo || nivelAtual?.nome || "Nível"}`}
              </h3>
              <button type="button" onClick={fecharFormularios} className="lnm-icon-close" aria-label="Fechar">
                <LuX />
              </button>
            </div>
            <div className="lnm-form-grid">
              <label className="lnm-field">
                <span>Título *</span>
                <input
                  type="text"
                  placeholder="Ex: Saudações"
                  value={formModulo.titulo}
                  onChange={(e) => setFormModulo((prev) => ({ ...prev, titulo: e.target.value }))}
                  required
                />
              </label>
              <label className="lnm-field">
                <span>Ordem</span>
                <input
                  type="number"
                  min="1"
                  value={formModulo.ordem}
                  onChange={(e) => setFormModulo((prev) => ({ ...prev, ordem: e.target.value }))}
                />
              </label>
              <label className="lnm-field">
                <span>Custo</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formModulo.custo}
                  onChange={(e) => setFormModulo((prev) => ({ ...prev, custo: e.target.value }))}
                />
              </label>
              <label className="lnm-field lnm-span-full">
                <span>Descrição</span>
                <textarea
                  rows={2}
                  value={formModulo.descricao}
                  onChange={(e) => setFormModulo((prev) => ({ ...prev, descricao: e.target.value }))}
                />
              </label>
            </div>
            <div className="lnm-drawer-foot">
              <label className="lnm-check">
                <input
                  type="checkbox"
                  checked={formModulo.ativo}
                  onChange={(e) => setFormModulo((prev) => ({ ...prev, ativo: e.target.checked }))}
                />
                <span>Módulo ativo</span>
              </label>
              <button type="submit" disabled={salvando} className="lnm-btn-save is-blue">
                <LuCheck />
                <span>{salvando ? "A guardar..." : "Guardar Módulo"}</span>
              </button>
            </div>
          </form>
        )}

        {/* PASSO 1 */}
        <section className="lnm-step-box theme-orange">
          <div className="lnm-step-head">
            <div className="lnm-step-title">
              <span className="lnm-badge">Passo 1</span>
              <LuGlobe className="lnm-ico is-orange" />
              <h2>Línguas do Sistema</h2>
            </div>
            <button type="button" onClick={abrirNovaLingua} className="lnm-btn-add is-orange" aria-label="Nova língua">
              <LuPlus />
            </button>
          </div>

          <div className="lnm-chips">
            {linguas.map((ling) => {
              const ativa = String(ling.id) === String(lingAlvoId);
              return (
                <div key={ling.id} className={`lnm-chip is-orange ${ativa ? "is-active" : ""}`}>
                  <button
                    type="button"
                    className="lnm-chip-main"
                    onClick={() => setLingAlvoId(String(ling.id))}
                  >
                    <strong>{ling.nome}</strong>
                    {ling.codigo && <small>{ling.codigo}</small>}
                  </button>
                  <button
                    type="button"
                    className="lnm-chip-edit"
                    onClick={() => abrirEditarLingua(ling)}
                    aria-label={`Editar ${ling.nome}`}
                  >
                    <LuPencil />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* PASSO 2 */}
        <section className="lnm-step-box theme-orange">
          <div className="lnm-step-head">
            <div className="lnm-step-title">
              <span className="lnm-badge">Passo 2</span>
              <LuLayers className="lnm-ico is-orange" />
              <h2>Níveis · {linguaAlvoAtual?.nome || "Todos"}</h2>
            </div>
            <button type="button" onClick={abrirNovoNivel} className="lnm-btn-add is-orange" aria-label="Novo nível">
              <LuPlus />
            </button>
          </div>

          <div className="lnm-chips">
            <button
              type="button"
              onClick={() => setNivelId("")}
              className={`lnm-chip-simple is-orange ${nivelId === "" ? "is-active" : ""}`}
            >
              Ver Todos ({niveis.length})
            </button>

            {niveis.map((niv) => {
              const ativo = String(niv.id) === String(nivelId);
              return (
                <div key={niv.id} className={`lnm-chip is-orange ${ativo ? "is-active" : ""}`}>
                  <button
                    type="button"
                    className="lnm-chip-main"
                    onClick={() => setNivelId(String(niv.id))}
                  >
                    <strong>{niv.codigo || niv.nome}</strong>
                    {niv.nome && niv.codigo && <small>{niv.nome}</small>}
                  </button>
                  <button
                    type="button"
                    className="lnm-chip-edit"
                    onClick={() => abrirEditarNivel(niv)}
                    aria-label={`Editar ${niv.codigo || niv.nome}`}
                  >
                    <LuPencil />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* PASSO 3 */}
        <section className="lnm-step-box theme-blue">
          <div className="lnm-step-head">
            <div className="lnm-step-title">
              <span className="lnm-badge is-blue">Passo 3</span>
              <LuBookOpen className="lnm-ico is-blue" />
              <h2>Módulos ({modulosFiltrados.length})</h2>
            </div>

            <div className="lnm-step-tools">
              <div className="lnm-search">
                <LuSearch />
                <input
                  type="search"
                  placeholder="Procurar módulo..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                />
              </div>

              <button
                type="button"
                onClick={abrirNovoModulo}
                disabled={!nivelId}
                className="lnm-btn-primary is-blue"
              >
                <LuPlus />
                <span>Novo Módulo</span>
              </button>
            </div>
          </div>

          {carregando && !modulos.length ? (
            <p className="lnm-empty">A carregar módulos...</p>
          ) : modulosFiltrados.length === 0 ? (
            <p className="lnm-empty">Nenhum módulo encontrado aqui.</p>
          ) : (
            <div className="lnm-cards-grid">
              {modulosFiltrados.map((mod, idx) => {
                const selecionado = String(moduloLicoes?.id) === String(mod.id);
                return (
                  <article
                    key={mod.id || idx}
                    className={`lnm-mod-card ${selecionado ? "is-selected" : ""}`}
                  >
                    <div className="lnm-mod-top">
                      <span className="lnm-mod-tag">{mod.codigo || `MÓDULO ${idx + 1}`}</span>
                      {Number(mod.custo) > 0 && <span className="lnm-mod-time">{mod.custo}</span>}
                    </div>

                    <h3>{mod.titulo}</h3>
                    <p>{mod.descricao || "Sem descrição adicionada."}</p>

                    <div className="lnm-mod-actions">
                      <button
                        type="button"
                        onClick={() => abrirEditarModulo(mod)}
                        className="lnm-btn-card-edit"
                      >
                        <LuPencil />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setModuloLicoes(selecionado ? null : mod)}
                        className="lnm-btn-card-go"
                      >
                        <span>Lições</span>
                        <LuChevronRight />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {gavetaAberta && (
        <aside className="lnm-licoes-drawer" aria-label={`Lições de ${moduloLicoes.titulo}`}>
          <div className="lnm-licoes-head">
            <div>
              <span className="lnm-licoes-tag">{moduloLicoes.codigo || "MÓDULO"}</span>
              <h3>{moduloLicoes.titulo}</h3>
            </div>
            <button
              type="button"
              onClick={() => setModuloLicoes(null)}
              className="lnm-icon-close"
              aria-label="Fechar lições"
            >
              <LuX />
            </button>
          </div>

          <div className="lnm-licoes-body">
            {loadLicoes && !licoes.length ? (
              <p className="lnm-empty">A carregar lições...</p>
            ) : errLicoes ? (
              <p className="lnm-empty">Não foi possível carregar as lições.</p>
            ) : licoes.length === 0 ? (
              <p className="lnm-empty">Este módulo ainda não tem lições.</p>
            ) : (
              <div className="lnm-licoes-grid">
                {licoes.map((licao, idx) => (
                  <article key={licao.id || idx} className="lnm-licao-mini">
                    <div className="lnm-licao-mini-top">
                      <span>#{idx + 1}</span>
                      {licao.estado && <small>{licao.estado}</small>}
                    </div>
                    <strong>{licao.titulo || licao.nome || `Lição ${idx + 1}`}</strong>
                    <p>{licao.descricao || "Sem descrição."}</p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="lnm-licoes-foot">
            <Link
              href={`/dashboard/owner/upload-licoes?moduloId=${encodeURIComponent(
                moduloLicoes.id || ""
              )}`}
              className="lnm-btn-top"
            >
              <LuCloudUpload />
              <span>Adicionar Lição</span>
            </Link>
          </div>
        </aside>
      )}
    </div>
  );
}