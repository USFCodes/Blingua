"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import {
  BiBell,
  BiCheckDouble,
  BiChevronLeft,
  BiGlobe,
  BiMessageSquareDetail,
  BiPlus,
  BiSearch,
  BiSend,
  BiShield,
  BiX,
} from "react-icons/bi";
import { useUserInfo } from "@/app/components/Zustand";
import { ownerFetcher, ownerSend } from "@/app/components/Fetcher";

const BASE_SWR = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  shouldRetryOnError: false,
  keepPreviousData: true,
};

const toList = (d) =>
  Array.isArray(d) ? d : Array.isArray(d?.dados) ? d.dados : Array.isArray(d?.data) ? d.data : [];

function iniciais(nome) {
  return String(nome || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || "")
    .join("")
    .toUpperCase();
}

function horaLocal(data) {
  if (!data) return "";
  const d = new Date(data);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
}

export default function OwnerChatPage() {
  const user = useUserInfo((s) => s.user);
  const isOwnerOrAdmin = ["owner", "admin"].includes(user?.perfil);

  const [chatAtivoId, setChatAtivoId] = useState(null);
  const [texto, setTexto] = useState("");
  const [busca, setBusca] = useState("");
  const [paisSelecionado, setPaisSelecionado] = useState("");
  const [mostrarContactos, setMostrarContactos] = useState(false);
  const [mostrarDetalhes, setMostrarDetalhes] = useState(true);
  const [mobileAberto, setMobileAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const fimMensagensRef = useRef(null);

  const convKey = useMemo(() => {
    if (!isOwnerOrAdmin) return null;
    const q = busca.trim();
    return q ? `/conversas?busca=${encodeURIComponent(q)}` : "/conversas";
  }, [isOwnerOrAdmin, busca]);

  const {
    data: rawConversas,
    isLoading: carregando,
    mutate: mutConversas,
  } = useSWR(convKey, ownerFetcher, { ...BASE_SWR, refreshInterval: 12_000, dedupingInterval: 5_000 });

  const contatosKey = useMemo(() => {
    if (!isOwnerOrAdmin || !mostrarContactos) return null;
    const p = new URLSearchParams();
    if (busca.trim()) p.set("busca", busca.trim());
    if (paisSelecionado) p.set("pais_id", paisSelecionado);
    const qs = p.toString();
    return qs ? `/contatos?${qs}` : "/contatos";
  }, [isOwnerOrAdmin, mostrarContactos, busca, paisSelecionado]);

  const {
    data: rawContactos,
    isLoading: carregandoContactos,
    mutate: mutContactos,
  } = useSWR(contatosKey, ownerFetcher, { ...BASE_SWR, dedupingInterval: 10_000 });

  const {
    data: rawMensagens,
    mutate: mutMensagens,
  } = useSWR(
    isOwnerOrAdmin && chatAtivoId ? `/mensagens?chat_id=${encodeURIComponent(chatAtivoId)}&limit=50` : null,
    ownerFetcher,
    { ...BASE_SWR, refreshInterval: 5_000 }
  );

  const conversas = useMemo(
    () =>
      toList(rawConversas).map((c) => ({
        id: c.chat_id,
        nome: [c.contato_nome, c.contato_apelido].filter(Boolean).join(" ") || "Usuário",
        role: c.contato_perfil || "user",
        pais: c.pais_nome || "",
        ultimaMensagem: c.ultima_mensagem || "Conversa iniciada",
        ultimaHora: c.ultima_mensagem_em || c.criado_em,
        naoLidas: Number(c.nao_lidas) || 0,
        estado: c.estado || "ativo",
      })),
    [rawConversas]
  );

  const contactos = useMemo(
    () =>
      toList(rawContactos).map((u) => ({
        id: u.id,
        nome: [u.nome, u.apelido].filter(Boolean).join(" ") || u.email || "Usuário",
        role: u.perfil || "user",
        pais: u.pais_nome || "",
        paisId: u.pais_id || "",
      })),
    [rawContactos]
  );

  const paises = useMemo(() => {
    const mapa = new Map();
    contactos.forEach((c) => {
      if (c.paisId && c.pais) mapa.set(String(c.paisId), c.pais);
    });
    return Array.from(mapa.entries());
  }, [contactos]);

  const mensagens = useMemo(
    () =>
      toList(rawMensagens).map((m) => ({
        id: m.id,
        autor: m.remetente_nome || "Usuário",
        remetente: String(m.remetente_id) === String(user?.id) ? "eu" : "outro",
        texto: m.conteudo || "",
        createdAt: m.enviado_em,
        lida: Boolean(m.vista_em),
      })),
    [rawMensagens, user?.id]
  );

  useEffect(() => {
    if (!chatAtivoId && conversas.length) setChatAtivoId(conversas[0].id);
  }, [conversas, chatAtivoId]);

  useEffect(() => {
    fimMensagensRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensagens.length]);

  const chatAtivo = conversas.find((c) => String(c.id) === String(chatAtivoId)) || null;

  async function selecionarConversa(conversa) {
    setChatAtivoId(conversa.id);
    setMostrarContactos(false);
    setMobileAberto(true);
    setErro("");
    try {
      await ownerSend("/mensagens/lidas", "PUT", { chat_id: conversa.id });
      mutConversas();
    } catch {}
  }

  async function selecionarContacto(contacto) {
    setErro("");
    setMobileAberto(true);
    try {
      const res = await ownerSend("/abrir", "POST", { destinatario_id: contacto.id });
      const chatId = res?.dados?.id ?? res?.data?.id;
      await mutConversas();
      if (chatId) setChatAtivoId(chatId);
      setMostrarContactos(false);
    } catch (err) {
      setErro(err.message);
    }
  }

  async function enviarMensagem(e) {
    e.preventDefault();
    const conteudo = texto.trim();
    if (!conteudo || !chatAtivo || enviando) return;
    setEnviando(true);
    setErro("");
    try {
      await ownerSend("/mensagens", "POST", { chat_id: chatAtivo.id, conteudo });
      setTexto("");
      await Promise.all([mutMensagens(), mutConversas()]);
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="messenger-shell owner-messenger">
      <aside className={`messenger-sidebar ${mobileAberto ? "hide-mobile" : ""}`}>
        <div className="sidebar-top">
          <div className="messenger-title-row">
            <div>
              <span className="messenger-eyebrow">CENTRO DE COMUNICAÇÃO</span>
              <h2>Mensagens</h2>
            </div>
            <button
              type="button"
              className="messenger-new-chat"
              onClick={() => {
                setBusca("");
                setMostrarContactos(true);
              }}
              aria-label="Iniciar conversa"
            >
              <BiPlus aria-hidden="true" />
            </button>
          </div>

          <label className="search-box">
            <BiSearch aria-hidden="true" />
            <input
              type="search"
              placeholder={mostrarContactos ? "Pesquisar contatos" : "Pesquisar conversas"}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
            {busca && (
              <button type="button" className="messenger-clear-search" onClick={() => setBusca("")} aria-label="Limpar pesquisa">
                <BiX aria-hidden="true" />
              </button>
            )}
          </label>

          <div className="messenger-tabs" role="tablist" aria-label="Mensagens e contatos">
            <button
              type="button"
              role="tab"
              aria-selected={!mostrarContactos}
              className={!mostrarContactos ? "is-active" : ""}
              onClick={() => setMostrarContactos(false)}
            >
              Conversas
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mostrarContactos}
              className={mostrarContactos ? "is-active" : ""}
              onClick={() => {
                setBusca("");
                setMostrarContactos(true);
              }}
            >
              Novo chat
            </button>
          </div>

          {mostrarContactos && (
            <div className="messenger-country-filter">
              <label htmlFor="chat-country-filter">
                <BiGlobe aria-hidden="true" /> País dos contatos
              </label>
              <select
                id="chat-country-filter"
                value={paisSelecionado}
                onChange={(e) => setPaisSelecionado(e.target.value)}
              >
                <option value="">Todos os países</option>
                {paises.map(([id, nome]) => (
                  <option key={id} value={id}>{nome}</option>
                ))}
              </select>
              <button type="button" className="messenger-filter-submit" onClick={() => mutContactos()} disabled={carregandoContactos}>
                {carregandoContactos ? "A procurar..." : "Procurar contatos"}
              </button>
            </div>
          )}
        </div>

        {erro && <p className="messenger-alert" role="alert">{erro}</p>}

        {mostrarContactos ? (
          <div className="threads-list" aria-live="polite">
            {contactos.map((contacto) => (
              <button
                key={contacto.id}
                type="button"
                className="thread-item"
                onClick={() => void selecionarContacto(contacto)}
              >
                <span className={`avatar-wrap lg ${contacto.role === "owner" ? "official-avatar" : ""}`}>
                  {iniciais(contacto.nome)}
                </span>
                <span className="thread-info">
                  <span className="thread-row">
                    <strong>{contacto.nome}</strong>
                    <small>{contacto.role === "owner" ? "OFICIAL" : ""}</small>
                  </span>
                  <span className="thread-row">
                    <p>{contacto.role === "owner" ? "Owner / Administração" : contacto.pais || "País não definido"}</p>
                  </span>
                </span>
              </button>
            ))}
            {!carregandoContactos && contactos.length === 0 && (
              <p className="messenger-empty-list">Nenhum contato encontrado.</p>
            )}
          </div>
        ) : (
          <div className="threads-list" aria-live="polite">
            {conversas.map((conversa) => (
              <button
                key={conversa.id}
                type="button"
                className={`thread-item ${chatAtivoId === conversa.id ? "active" : ""}`}
                onClick={() => void selecionarConversa(conversa)}
              >
                <span className={`avatar-wrap lg ${conversa.role === "owner" ? "official-avatar" : ""}`}>
                  {iniciais(conversa.nome)}
                </span>
                <span className="thread-info">
                  <span className="thread-row">
                    <strong>{conversa.nome}</strong>
                    <small>{horaLocal(conversa.ultimaHora)}</small>
                  </span>
                  <span className="thread-row">
                    <p className={conversa.naoLidas > 0 ? "unread-text" : ""}>{conversa.ultimaMensagem}</p>
                    {conversa.naoLidas > 0 && <span className="unread-badge">{conversa.naoLidas}</span>}
                  </span>
                </span>
              </button>
            ))}
            {!carregando && conversas.length === 0 && (
              <div className="messenger-empty-list">
                <BiMessageSquareDetail aria-hidden="true" />
                <p>Ainda não há conversas.</p>
                <button type="button" onClick={() => setMostrarContactos(true)}>Encontrar contatos</button>
              </div>
            )}
          </div>
        )}
      </aside>

      <section className={`messenger-main ${!mobileAberto ? "hide-mobile" : ""}`}>
        <header className="chat-header">
          <div className="chat-user-meta">
            <button
              type="button"
              className="icon-circle mobile-back"
              onClick={() => setMobileAberto(false)}
              aria-label="Voltar às conversas"
            >
              <BiChevronLeft aria-hidden="true" />
            </button>
            {chatAtivo ? (
              <>
                <span className={`avatar-wrap ${chatAtivo.role === "owner" ? "official-avatar" : ""}`}>
                  {iniciais(chatAtivo.nome)}
                </span>
                <div>
                  <h3>{chatAtivo.nome}</h3>
                  <small>{chatAtivo.role === "owner" ? "Owner · Canal oficial" : chatAtivo.pais || "Estudante"}</small>
                </div>
              </>
            ) : (
              <div className="messenger-header-empty">
                <BiMessageSquareDetail aria-hidden="true" />
                <div>
                  <h3>Comunicação da plataforma</h3>
                  <small>Escolha uma conversa ou encontre um contato.</small>
                </div>
              </div>
            )}
          </div>

          <div className="chat-actions">
            <span className="messenger-secure-label">
              <BiShield aria-hidden="true" /> Canal privado
            </span>
            {chatAtivo && (
              <button
                type="button"
                className={`icon-circle ${mostrarDetalhes ? "active" : ""}`}
                onClick={() => setMostrarDetalhes((a) => !a)}
                aria-label="Detalhes do contato"
              >
                <BiBell aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        {erro && <p className="messenger-main-alert" role="alert">{erro}</p>}

        {chatAtivo ? (
          <>
            <div className="messages-feed">
              <div className="chat-intro">
                <span className={`avatar-wrap xl ${chatAtivo.role === "owner" ? "official-avatar" : ""}`}>
                  {iniciais(chatAtivo.nome)}
                </span>
                <h4>{chatAtivo.nome}</h4>
                <p>{chatAtivo.role === "owner" ? "Mensagens oficiais da plataforma" : chatAtivo.pais || "Conversa privada"}</p>
              </div>
              {mensagens.map((message) => {
                const isMe = message.remetente === "eu";
                return (
                  <div key={message.id} className={`msg-row ${isMe ? "me" : "other"}`}>
                    {!isMe && <span className="avatar-wrap sm">{iniciais(message.autor || chatAtivo.nome)}</span>}
                    <div className="msg-group">
                      {!isMe && <span className="group-author">{message.autor}</span>}
                      <div className="msg-bubble">{message.texto}</div>
                      <div className="msg-meta">
                        <small>{horaLocal(message.createdAt)}</small>
                        {isMe && <BiCheckDouble className="read-icon" aria-label={message.lida ? "Lida" : "Enviada"} />}
                      </div>
                    </div>
                  </div>
                );
              })}
              {mensagens.length === 0 && <p className="messenger-no-messages">Envie a primeira mensagem para iniciar a conversa.</p>}
              <div ref={fimMensagensRef} />
            </div>

            <form className="chat-composer" onSubmit={enviarMensagem}>
              <div className="composer-input-wrap">
                <input
                  type="text"
                  maxLength={4000}
                  placeholder="Escreva uma mensagem..."
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  disabled={enviando}
                  aria-label="Mensagem"
                />
              </div>
              <button type="submit" className="send-btn" disabled={!texto.trim() || enviando} aria-label="Enviar mensagem">
                <BiSend aria-hidden="true" />
              </button>
            </form>
          </>
        ) : (
          <div className="messenger-welcome">
            <span className="messenger-welcome-icon">
              <BiMessageSquareDetail aria-hidden="true" />
            </span>
            <span className="messenger-eyebrow">MENSAGENS PARA A COMUNIDADE</span>
            <h2>Aproxime a plataforma dos estudantes.</h2>
            <p>Inicie uma conversa oficial com qualquer estudante e mantenha as mensagens num só lugar.</p>
            <button type="button" className="messenger-start-button" onClick={() => setMostrarContactos(true)}>
              <BiPlus aria-hidden="true" /> Iniciar conversa
            </button>
          </div>
        )}
      </section>

      {mostrarDetalhes && chatAtivo && (
        <aside className="messenger-details">
          <div className="details-profile">
            <span className={`avatar-wrap xl ${chatAtivo.role === "owner" ? "official-avatar" : ""}`}>
              {iniciais(chatAtivo.nome)}
            </span>
            <h3>{chatAtivo.nome}</h3>
            <span>{chatAtivo.role === "owner" ? "Owner / Administração" : chatAtivo.pais || "Estudante"}</span>
          </div>
          <div className="details-section">
            <h4>Estado do chat</h4>
            <p>{chatAtivo.estado}</p>
          </div>
          <div className="details-section">
            <h4>Privacidade</h4>
            <p>As mensagens desta conversa são visíveis apenas aos participantes e aos administradores autorizados.</p>
          </div>
        </aside>
      )}
    </div>
  );
}