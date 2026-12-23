"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { useUserInfo } from "@/app/components/Zustand";
import { ownerFetcher, ownerSend } from "@/app/components/Fetcher";
import HeaderOwner from "@/app/components/Header";

const BASE_SWR = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  shouldRetryOnError: false,
  keepPreviousData: true,
};

const toList = (d) =>
  Array.isArray(d) ? d : Array.isArray(d?.dados) ? d.dados : Array.isArray(d?.data) ? d.data : [];

function formatarUptime(segundos) {
  const totalMin = Math.max(0, Math.floor((Number(segundos) || 0) / 60));
  return `${Math.floor(totalMin / 60)}h ${String(totalMin % 60).padStart(2, "0")}m`;
}

function formatarData(valor) {
  if (!valor) return "—";
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleDateString("pt-PT");
}

function formatarDataHora(valor) {
  if (!valor) return "—";
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleString("pt-PT");
}

function normalizarUsuario(u) {
  const nome = u.nome || "";
  const apelido = u.apelido || "";
  return {
    id: u.id,
    nome,
    apelido,
    name: `${nome} ${apelido}`.trim() || u.nome_completo || u.username || u.email || "Sem nome",
    email: u.email || "",
    ativo: u.ativo !== false,
    level: u.nivel_nome || u.nivel_id || "—",
    joinedAt: u.criado_em ? String(u.criado_em).slice(0, 10) : "",
    joinedLabel: formatarData(u.criado_em),
    uptime: formatarUptime(u.tempo_segundos ?? u.uptime_total_segundos),
  };
}

export default function OwnerUsuariosPage() {
  const router = useRouter();
  const user = useUserInfo((s) => s.user);
  const isOwner = user?.perfil === "owner";

  const [busca, setBusca] = useState("");
  const [filtroNivel, setFiltroNivel] = useState("ALL");
  const [filtroData, setFiltroData] = useState("");

  const usuariosKey = useMemo(() => {
    if (!isOwner) return null;
    const params = new URLSearchParams();
    if (busca.trim()) params.set("busca", busca.trim());
    if (filtroNivel !== "ALL") params.set("nivel_id", filtroNivel);
    if (filtroData) params.set("data", filtroData);
    const qs = params.toString();
    return qs ? `/usuarios?${qs}` : "/usuarios";
  }, [isOwner, busca, filtroNivel, filtroData]);

  const {
    data: rawUsers,
    error: errCarga,
    isLoading: carregando,
    mutate: mutUsuarios,
  } = useSWR(usuariosKey, ownerFetcher, {
    ...BASE_SWR,
    refreshInterval: 10_000,
    dedupingInterval: 5_000,
  });

  useEffect(() => {
    if (errCarga?.status === 401) router.replace("/auth/login");
  }, [errCarga, router]);

  const usuarios = useMemo(() => toList(rawUsers).map(normalizarUsuario), [rawUsers]);

  const niveisOpcoes = useMemo(() => {
    const mapa = new Map();
    usuarios.forEach((u) => {
      if (u.level && u.level !== "—") mapa.set(String(u.level), u.level);
    });
    return Array.from(mapa.entries());
  }, [usuarios]);

  // Seleção para e-mail
  const [selecionados, setSelecionados] = useState([]);

  // Modal e-mail
  const [mailAberto, setMailAberto] = useState(false);
  const [mailSalvoMsg, setMailSalvoMsg] = useState("");
  const [enviandoMail, setEnviandoMail] = useState(false);
  const [mailForm, setMailForm] = useState({ to: "", assunto: "", mensagem: "" });

  // Painel lateral ("perfil" | "historico")
  const [usuarioPainelId, setUsuarioPainelId] = useState(null);
  const [modoPainel, setModoPainel] = useState("perfil");
  const [editPerfil, setEditPerfil] = useState({ nome: "", apelido: "", email: "", ativo: true });
  const [verSalvoMsg, setVerSalvoMsg] = useState("");
  const [salvandoVer, setSalvandoVer] = useState(false);

  const usuarioPainel = useMemo(
    () => usuarios.find((u) => String(u.id) === String(usuarioPainelId)) || null,
    [usuarios, usuarioPainelId]
  );

  const { data: detalhesData } = useSWR(
    isOwner && usuarioPainel && modoPainel === "perfil"
      ? `/usuarios/detalhes?id=${encodeURIComponent(usuarioPainel.id)}`
      : null,
    ownerFetcher,
    { ...BASE_SWR, dedupingInterval: 15_000 }
  );

  const {
    data: rawHist,
    error: errHist,
    isLoading: carregandoHistorico,
    mutate: mutHist,
  } = useSWR(
    isOwner && usuarioPainel && modoPainel === "historico"
      ? `/emails/historico?usuario_id=${encodeURIComponent(usuarioPainel.id)}`
      : null,
    ownerFetcher,
    { ...BASE_SWR, dedupingInterval: 15_000 }
  );
  const emailsHistorico = useMemo(() => toList(rawHist), [rawHist]);

  const todosMarcados =
    usuarios.length > 0 && usuarios.every((u) => selecionados.includes(u.id));

  function alternarTodos() {
    if (todosMarcados) {
      const visiveis = new Set(usuarios.map((u) => u.id));
      setSelecionados((prev) => prev.filter((id) => !visiveis.has(id)));
    } else {
      setSelecionados((prev) => Array.from(new Set([...prev, ...usuarios.map((u) => u.id)])));
    }
  }

  function alternarUsuario(id) {
    setSelecionados((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function abrirModalMail() {
    const emailsMarcados = usuarios
      .filter((u) => selecionados.includes(u.id))
      .map((u) => u.email)
      .filter(Boolean);

    setMailSalvoMsg("");
    setMailForm({ to: emailsMarcados.join(", "), assunto: "", mensagem: "" });
    setMailAberto(true);
  }

  async function enviarMail(e) {
    e.preventDefault();
    const listaEmails = mailForm.to
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);

    if (!listaEmails.length) {
      return setMailSalvoMsg("Preencha o campo Para.");
    }

    const mapaUsers = new Map(usuarios.map((u) => [u.email.toLowerCase(), u.id]));
    const destinatarios = listaEmails.map((email) => ({
      id: mapaUsers.get(email) || null,
      email,
    }));

    setEnviandoMail(true);
    setMailSalvoMsg("");

    try {
      const res = await ownerSend("/enviar-email", "POST", {
        destinatarios,
        assunto: mailForm.assunto,
        mensagem: mailForm.mensagem,
      });
      setMailSalvoMsg(res?.message || "E-mail enviado com sucesso.");
      if (usuarioPainel && modoPainel === "historico") mutHist();
      setTimeout(() => {
        setMailAberto(false);
        setMailSalvoMsg("");
        setMailForm({ to: "", assunto: "", mensagem: "" });
      }, 1000);
    } catch (err) {
      if (err?.status === 401) return router.replace("/auth/login");
      setMailSalvoMsg("Erro ao enviar: " + err.message);
    } finally {
      setEnviandoMail(false);
    }
  }

  function abrirPainel(usr, modo) {
    setVerSalvoMsg("");
    setUsuarioPainelId(usr.id);
    setModoPainel(modo);
    setEditPerfil({
      nome: usr.nome,
      apelido: usr.apelido,
      email: usr.email,
      ativo: usr.ativo,
    });
  }

  async function salvarDadosVer(e) {
    e.preventDefault();
    if (!usuarioPainel) return;
    setSalvandoVer(true);
    setVerSalvoMsg("");

    try {
      await ownerSend("/usuarios", "PUT", {
        id: usuarioPainel.id,
        nome: editPerfil.nome,
        apelido: editPerfil.apelido,
        email: editPerfil.email,
        ativo: editPerfil.ativo,
      });
      setVerSalvoMsg("Informações do usuário salvas.");
      await mutUsuarios();
    } catch (err) {
      if (err?.status === 401) return router.replace("/auth/login");
      setVerSalvoMsg("Erro ao salvar: " + err.message);
    } finally {
      setSalvandoVer(false);
    }
  }

  function irParaComunicar(usuario) {
    router.push(`/dashboard/owner/chat?userId=${encodeURIComponent(usuario.id)}`);
  }

  const stats = detalhesData?.stats || {};
  const curso = detalhesData?.curso || {};
  const drawerAberto = Boolean(usuarioPainel);

  return (
    <div className="ou-shell">
      <HeaderOwner
        titulo="Usuários"
        subtitulo="Filtre alunos, envie e-mails, veja detalhes e histórico."
      >
        <div className="ou-top-actions">
          {selecionados.length > 0 && (
            <span className="ou-sel-pill">{selecionados.length} marcado(s)</span>
          )}
          <button type="button" className="ou-btn-mail" onClick={abrirModalMail}>
            ✉ Enviar Mail{selecionados.length > 0 ? ` (${selecionados.length})` : ""}
          </button>
        </div>
      </HeaderOwner>

      <section className="ou-panel ou-filters-scroll">
        <div className="ou-filters">
          <strong className="ou-section-title ou-nowrap">Users</strong>
          <input
            type="search"
            className="ou-input ou-search"
            placeholder="Pesquisar por nome ou e-mail..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <select
            aria-label="Filtrar por nível"
            className="ou-select"
            value={filtroNivel}
            onChange={(e) => setFiltroNivel(e.target.value)}
          >
            <option value="ALL">Todos os níveis</option>
            {niveisOpcoes.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <div className="ou-date-box ou-nowrap">
            <label htmlFor="ou-data-entrada">Data de entrada:</label>
            <input
              id="ou-data-entrada"
              type="date"
              className="ou-input"
              value={filtroData}
              onChange={(e) => setFiltroData(e.target.value)}
            />
          </div>
        </div>
      </section>

      <div className={`ou-stage ${drawerAberto ? "has-drawer" : ""}`}>
        <section className="ou-panel" aria-label="Lista de usuários">
          <div className="ou-select-bar">
            <label className="ou-check-label">
              <input type="checkbox" checked={todosMarcados} onChange={alternarTodos} />
              <span>Selecionar todos ({usuarios.length})</span>
            </label>
          </div>

          <div className="ou-list">
            {carregando && !usuarios.length && <p className="ou-empty">A carregar usuários...</p>}
            {!carregando && errCarga && <p className="ou-empty">{errCarga.message}</p>}

            {usuarios.map((usr) => {
              const marcado = selecionados.includes(usr.id);
              const aberto = String(usr.id) === String(usuarioPainelId);

              return (
                <article
                  key={usr.id}
                  className={`ou-item ${marcado ? "is-checked" : ""} ${aberto ? "is-open" : ""}`}
                >
                  <div className="ou-item-left">
                    <input
                      type="checkbox"
                      aria-label={`Marcar ${usr.name}`}
                      checked={marcado}
                      onChange={() => alternarUsuario(usr.id)}
                    />
                    <div className="ou-avatar" aria-hidden="true">
                      {usr.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="ou-item-info">
                      <div className="ou-item-top">
                        <strong>{usr.name}</strong>
                        <span className="ou-lvl-chip">{usr.level}</span>
                      </div>
                      <span className="ou-mail-line">{usr.email}</span>
                      {!drawerAberto && (
                        <div className="ou-meta-line">
                          <span>
                            Tempo estudado: <strong>{usr.uptime}</strong>
                          </span>
                          <span>•</span>
                          <span>Entrou: {usr.joinedLabel}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {!drawerAberto && (
                    <div className="ou-item-actions">
                      <button
                        type="button"
                        className="ou-btn-ver"
                        onClick={() => abrirPainel(usr, "perfil")}
                      >
                        Ver
                      </button>
                      <button
                        type="button"
                        className="ou-btn-ver"
                        onClick={() => abrirPainel(usr, "historico")}
                      >
                        Histórico
                      </button>
                      <button
                        type="button"
                        className="ou-btn-comunicar"
                        onClick={() => irParaComunicar(usr)}
                      >
                        Comunicar
                      </button>
                    </div>
                  )}
                </article>
              );
            })}

            {!carregando && !errCarga && usuarios.length === 0 && (
              <p className="ou-empty">Nenhum usuário encontrado com os filtros atuais.</p>
            )}
          </div>
        </section>

        {usuarioPainel && (
          <aside className="ou-panel ou-drawer" aria-label="Detalhes e histórico do usuário">
            <div className="ou-drawer-head">
              <div className="ou-item-top">
                <div className="ou-avatar">{usuarioPainel.name.charAt(0)}</div>
                <div>
                  <span className="ou-kicker">
                    {modoPainel === "historico" ? "HISTÓRICO DE E-MAILS" : "DETALHES DO USUÁRIO"}
                  </span>
                  <h2 className="ou-drawer-title">{usuarioPainel.name}</h2>
                </div>
              </div>

              <div className="ou-item-actions">
                <button
                  type="button"
                  className={`ou-btn-ver ${modoPainel === "perfil" ? "is-active" : ""}`}
                  onClick={() => {
                    setVerSalvoMsg("");
                    setModoPainel("perfil");
                  }}
                >
                  Ver
                </button>
                <button
                  type="button"
                  className={`ou-btn-ver ${modoPainel === "historico" ? "is-active" : ""}`}
                  onClick={() => setModoPainel("historico")}
                >
                  Histórico
                </button>
                <button
                  type="button"
                  className="ou-close-btn"
                  onClick={() => setUsuarioPainelId(null)}
                  aria-label="Fechar painel"
                >
                  ✕
                </button>
              </div>
            </div>

            {modoPainel === "perfil" ? (
              <form onSubmit={salvarDadosVer}>
                <div className="ou-mini-stats">
                  <div className="ou-mini-box">
                    <span>Tempo estudado</span>
                    <strong>{formatarUptime(stats.tempo_segundos ?? 0)}</strong>
                  </div>
                  <div className="ou-mini-box">
                    <span>Lições</span>
                    <strong>{stats.licoes_concluidas ?? 0}</strong>
                  </div>
                  <div className="ou-mini-box">
                    <span>Módulo atual</span>
                    <strong>{curso.modulo_atual || "—"}</strong>
                  </div>
                  <div className="ou-mini-box">
                    <span>Último acesso</span>
                    <strong>
                      {stats.ultimo_acesso ? formatarDataHora(stats.ultimo_acesso) : "Sem atividade"}
                    </strong>
                  </div>
                </div>

                <div className="ou-drawer-fields">
                  <div className="ou-field">
                    <label className="ou-label" htmlFor="ver-nome">
                      Nome
                    </label>
                    <input
                      id="ver-nome"
                      type="text"
                      className="ou-input"
                      value={editPerfil.nome}
                      onChange={(e) => setEditPerfil((p) => ({ ...p, nome: e.target.value }))}
                    />
                  </div>
                  <div className="ou-field">
                    <label className="ou-label" htmlFor="ver-apelido">
                      Apelido
                    </label>
                    <input
                      id="ver-apelido"
                      type="text"
                      className="ou-input"
                      value={editPerfil.apelido}
                      onChange={(e) => setEditPerfil((p) => ({ ...p, apelido: e.target.value }))}
                    />
                  </div>
                  <div className="ou-field ou-span-2">
                    <label className="ou-label" htmlFor="ver-email">
                      E-mail
                    </label>
                    <input
                      id="ver-email"
                      type="email"
                      className="ou-input"
                      value={editPerfil.email}
                      onChange={(e) => setEditPerfil((p) => ({ ...p, email: e.target.value }))}
                    />
                  </div>
                  <div className="ou-field ou-span-2">
                    <label className="ou-check-label">
                      <input
                        type="checkbox"
                        checked={editPerfil.ativo}
                        onChange={(e) => setEditPerfil((p) => ({ ...p, ativo: e.target.checked }))}
                      />
                      <span>Conta ativa</span>
                    </label>
                  </div>
                </div>

                {verSalvoMsg && <p className="ou-ok-msg">{verSalvoMsg}</p>}

                <div className="ou-drawer-footer">
                  <button
                    type="button"
                    className="ou-btn-comunicar"
                    onClick={() => irParaComunicar(usuarioPainel)}
                  >
                    Comunicar
                  </button>
                  <button type="submit" className="ou-btn-ver is-active" disabled={salvandoVer}>
                    {salvandoVer ? "A salvar..." : "Salvar"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="ou-email-history-list ou-drawer-fields">
                <div className="ou-span-2">
                  <p className="ou-sub">{usuarioPainel.email}</p>
                </div>
                {errHist && (
                  <p className="ou-email-warning ou-span-2" role="alert">
                    {errHist.message}
                  </p>
                )}
                {carregandoHistorico && <p className="ou-empty ou-span-2">A carregar mensagens...</p>}
                {!carregandoHistorico && !errHist && emailsHistorico.length === 0 && (
                  <p className="ou-empty ou-span-2">
                    Ainda não há mensagens enviadas para este usuário.
                  </p>
                )}
                {emailsHistorico.map((email) => (
                  <article className="ou-email-history-item ou-span-2" key={email.id}>
                    <div className="ou-email-history-top">
                      <strong>Enviado para {email.destinatario_email}</strong>
                      <time>{formatarDataHora(email.enviado_em || email.criado_em)}</time>
                    </div>
                    <p>
                      <strong>Assunto:</strong> {email.assunto || "Sem assunto"}
                    </p>
                    <small>Estado: {email.estado}</small>
                  </article>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>

      {mailAberto && (
        <div
          className="gm-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gm-title"
          onClick={() => setMailAberto(false)}
        >
          <form className="gm-window" onClick={(e) => e.stopPropagation()} onSubmit={enviarMail}>
            <div className="gm-top">
              <h2 id="gm-title">Nova mensagem</h2>
              <button
                type="button"
                className="gm-x"
                onClick={() => setMailAberto(false)}
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            <div className="gm-body-wrap">
              <div className="gm-line">
                <label htmlFor="gm-to">Para:</label>
                <input
                  id="gm-to"
                  type="text"
                  className="gm-field-input"
                  placeholder="e-mail1, e-mail2..."
                  value={mailForm.to}
                  onChange={(e) => setMailForm((p) => ({ ...p, to: e.target.value }))}
                />
              </div>
              <div className="gm-line">
                <label htmlFor="gm-sub">Assunto:</label>
                <input
                  id="gm-sub"
                  type="text"
                  className="gm-field-input"
                  placeholder="Assunto"
                  required
                  value={mailForm.assunto}
                  onChange={(e) => setMailForm((p) => ({ ...p, assunto: e.target.value }))}
                />
              </div>
              <textarea
                className="gm-editor"
                rows={7}
                placeholder="Escreva a mensagem..."
                required
                value={mailForm.mensagem}
                onChange={(e) => setMailForm((p) => ({ ...p, mensagem: e.target.value }))}
              />
            </div>
            {mailSalvoMsg && <p className="gm-msg">{mailSalvoMsg}</p>}
            <div className="gm-bottom">
              <button type="submit" className="gm-send" disabled={enviandoMail}>
                {enviandoMail ? "A enviar..." : "Enviar"}
              </button>
              <button type="button" className="gm-cancel" onClick={() => setMailAberto(false)}>
                Fechar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}