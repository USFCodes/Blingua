"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BiBell,
  BiCheckDouble,
  BiChevronLeft,
  BiGlobe,
  BiLockAlt,
  BiMessageSquareDetail,
  BiPlus,
  BiSearch,
  BiSend,
  BiShield,
  BiX,
} from "react-icons/bi";
import { useAuthContext } from "@/componentes/geral/AuthContext";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function requisicaoChat(caminho, opcoes = {}) {
  if (!API_URL) throw new Error("A ligação à API não está configurada.");
  const response = await fetch(`${API_URL}${caminho}`, {
    credentials: "include",
    ...opcoes,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Não foi possível concluir a operação.");
  }
  return result;
}

function iniciais(nome) {
  return String(nome || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0] || "")
    .join("")
    .toUpperCase();
}

function horaLocal(data) {
  if (!data) return "";
  const instante = new Date(data);
  if (Number.isNaN(instante.getTime())) return "";
  return instante.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
}

function mensagemBloqueio(motivo, nivel) {
  if (motivo === "country") return "O Owner restringiu conversas entre estudantes ao mesmo país.";
  if (motivo === "level") {
    return nivel
      ? `Conclua o nível ${nivel} para enviar mensagens a outros estudantes.`
      : "O Owner ainda não definiu o nível mínimo para conversas entre estudantes.";
  }
  return "Não pode enviar mensagens nesta conversa.";
}

export default function UserChatPage() {
  const { darkTheme } = useAuthContext();

  const [bootstrap, setBootstrap] = useState(null);
  const [conversas, setConversas] = useState([]);
  const [chatAtivoId, setChatAtivoId] = useState(null);
  const [mensagens, setMensagens] = useState([]);
  const [texto, setTexto] = useState("");
  const [busca, setBusca] = useState("");
  const [contactos, setContactos] = useState([]);
  const [paises, setPaises] = useState([]);
  const [paisSelecionado, setPaisSelecionado] = useState("");
  const [contactoAtivo, setContactoAtivo] = useState(null);
  const [mostrarContactos, setMostrarContactos] = useState(false);
  const [mostrarDetalhes, setMostrarDetalhes] = useState(false);
  const [mobileAberto, setMobileAberto] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [carregandoContactos, setCarregandoContactos] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const fimMensagensRef = useRef(null);
  const conversasInicializadasRef = useRef(false);

  const chatAtivo = conversas.find((item) => item.id === chatAtivoId) || null;
  const conversasFiltradas = useMemo(
    () => conversas.filter((item) => String(item.nome || "").toLowerCase().includes(busca.toLowerCase())),
    [conversas, busca]
  );
  const contactosFiltrados = useMemo(
    () => contactos.filter((item) => String(item.nome || "").toLowerCase().includes(busca.toLowerCase())),
    [contactos, busca]
  );

  const carregarConversas = useCallback(async () => {
    const result = await requisicaoChat("/chat/conversations");
    const dados = result.data;
    const lista = Array.isArray(dados.conversations) ? dados.conversations : [];
    setBootstrap(dados);
    setConversas(lista);
    setChatAtivoId((atual) => {
      if (atual) return lista.some((item) => item.id === atual) ? atual : null;
      return conversasInicializadasRef.current ? null : (lista[0]?.id || null);
    });
    conversasInicializadasRef.current = true;
  }, []);

  const carregarMensagens = useCallback(async (conversationId) => {
    const result = await requisicaoChat(
      `/chat/conversations/${encodeURIComponent(conversationId)}/messages`
    );
    setMensagens(result.data.messages || []);
    setConversas((atuais) => atuais.map((item) => (
      item.id === conversationId
        ? {
          ...item,
          naoLidas: 0,
          podeEnviar: result.data.podeEnviar,
          motivoBloqueio: result.data.motivoBloqueio,
        }
        : item
    )));
  }, []);

  useEffect(() => {
    let ativo = true;
    const temporizador = window.setTimeout(async () => {
      try {
        await carregarConversas();
      } catch (error) {
        if (ativo) setErro(error.message);
      } finally {
        if (ativo) setCarregando(false);
      }
    }, 0);
    const intervalo = window.setInterval(() => {
      carregarConversas().catch((error) => {
        if (ativo) setErro(error.message);
      });
    }, 12000);

    return () => {
      ativo = false;
      window.clearTimeout(temporizador);
      window.clearInterval(intervalo);
    };
  }, [carregarConversas]);

  useEffect(() => {
    if (!chatAtivoId) return undefined;
    let ativo = true;
    const carregar = () => carregarMensagens(chatAtivoId).catch((error) => {
      if (ativo) setErro(error.message);
    });
    const temporizador = window.setTimeout(carregar, 0);
    const intervalo = window.setInterval(carregar, 5000);
    return () => {
      ativo = false;
      window.clearTimeout(temporizador);
      window.clearInterval(intervalo);
    };
  }, [chatAtivoId, carregarMensagens]);

  useEffect(() => {
    fimMensagensRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensagens.length]);

  async function carregarContactos(query = "", countryId = paisSelecionado) {
    setCarregandoContactos(true);
    setErro("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      params.set("countryId", countryId || "");
      const result = await requisicaoChat(`/chat/contacts?${params.toString()}`);
      setContactos(result.data.contacts || []);
      setPaises(result.data.countries || []);
      setPaisSelecionado(result.data.selectedCountryId || "");
      setMostrarContactos(true);
      setContactoAtivo(null);
    } catch (error) {
      setErro(error.message);
    } finally {
      setCarregandoContactos(false);
    }
  }

  function selecionarConversa(conversa) {
    setChatAtivoId(conversa.id);
    setContactoAtivo(null);
    setMostrarContactos(false);
    setMobileAberto(true);
    setMensagens([]);
    setErro("");
  }

  async function selecionarContacto(contacto) {
    setErro("");
    setMobileAberto(true);
    setChatAtivoId(null);
    setMensagens([]);
    if (!contacto.podeEnviar) {
      setContactoAtivo(contacto);
      return;
    }

    try {
      const result = await requisicaoChat("/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: contacto.id }),
      });
      setContactoAtivo(null);
      await carregarConversas();
      setChatAtivoId(result.data.conversationId);
      setMostrarContactos(false);
    } catch (error) {
      setErro(error.message);
    }
  }

  async function enviarMensagem(event) {
    event.preventDefault();
    const conteudo = texto.trim();
    if (!conteudo || !chatAtivo?.podeEnviar || enviando) return;

    setEnviando(true);
    setErro("");
    try {
      const result = await requisicaoChat(
        `/chat/conversations/${encodeURIComponent(chatAtivo.id)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: conteudo }),
        }
      );
      setMensagens((atuais) => [...atuais, result.data.message]);
      setTexto("");
      setConversas((atuais) => atuais.map((item) => (
        item.id === chatAtivo.id
          ? { ...item, ultimaMensagem: conteudo, ultimaHora: result.data.message.createdAt }
          : item
      )));
    } catch (error) {
      setErro(error.message);
    } finally {
      setEnviando(false);
    }
  }

  const nomeAtivo = chatAtivo?.nome || contactoAtivo?.nome || "";
  const roleAtivo = chatAtivo?.role || contactoAtivo?.role || "user";
  const motivoBloqueio = chatAtivo?.motivoBloqueio || contactoAtivo?.motivoBloqueio;
  const podeEnviar = Boolean(chatAtivo?.podeEnviar);
  const paisPadrao = bootstrap?.user?.countryId;
  const countrySelectorDisabled = Boolean(bootstrap?.policy?.sameCountryOnly);

  return (
    <div className="messenger-shell user-messenger" data-user-theme={darkTheme}>
      <aside className={`messenger-sidebar ${mobileAberto ? "hide-mobile" : ""}`}>
        <div className="sidebar-top">
          <div className="messenger-title-row">
            <div>
              <span className="messenger-eyebrow">ESPAÇO DE COMUNICAÇÃO</span>
              <h2>Mensagens</h2>
            </div>
            <button
              type="button"
              className="messenger-new-chat"
              onClick={() => {
                setBusca("");
                void carregarContactos("", paisPadrao || "");
              }}
              aria-label="Iniciar conversa"
              title="Iniciar conversa"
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
              onChange={(event) => setBusca(event.target.value)}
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
              onClick={() => {
                setMostrarContactos(false);
                setContactoAtivo(null);
              }}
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
                void carregarContactos("", paisPadrao || "");
              }}
            >
              Novo chat
            </button>
          </div>

          {mostrarContactos && (
            <form
              className="messenger-country-filter"
              onSubmit={(event) => {
                event.preventDefault();
                void carregarContactos(busca, paisSelecionado);
              }}
            >
              <label htmlFor="chat-country-filter"><BiGlobe aria-hidden="true" /> País dos contatos</label>
              <select
                id="chat-country-filter"
                disabled={countrySelectorDisabled}
                value={paisSelecionado}
                onChange={(event) => setPaisSelecionado(event.target.value)}
              >
                <option value="">Todos os países</option>
                {paises.map((pais) => (
                  <option key={pais.id} value={pais.id}>{pais.nome}</option>
                ))}
              </select>
              {countrySelectorDisabled && <small>O Owner limitou conversas ao seu país.</small>}
              <button type="submit" className="messenger-filter-submit" disabled={carregandoContactos}>
                {carregandoContactos ? "A procurar..." : "Procurar contatos"}
              </button>
            </form>
          )}
        </div>

        {erro && <p className="messenger-alert" role="alert">{erro}</p>}

        {mostrarContactos ? (
          <div className="threads-list" aria-live="polite">
            {contactosFiltrados.map((contacto) => (
              <button
                key={contacto.id}
                type="button"
                className={`thread-item ${contactoAtivo?.id === contacto.id ? "active" : ""}`}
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
                    <p>{contacto.role === "owner" ? "Owner / Administração" : (contacto.pais || "País não definido")}</p>
                    {!contacto.podeEnviar && <BiLockAlt className="thread-lock" aria-label="Acesso bloqueado pelo nível" />}
                  </span>
                </span>
              </button>
            ))}
            {!carregandoContactos && contactosFiltrados.length === 0 && (
              <p className="messenger-empty-list">Nenhum contato encontrado neste país.</p>
            )}
          </div>
        ) : (
          <div className="threads-list" aria-live="polite">
            {conversasFiltradas.map((conversa) => (
              <button
                key={conversa.id}
                type="button"
                className={`thread-item ${chatAtivoId === conversa.id ? "active" : ""}`}
                onClick={() => selecionarConversa(conversa)}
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
                    <p className={conversa.naoLidas > 0 ? "unread-text" : ""}>
                      {conversa.ultimaMensagem || "Conversa iniciada"}
                    </p>
                    {conversa.naoLidas > 0 && <span className="unread-badge">{conversa.naoLidas}</span>}
                  </span>
                </span>
              </button>
            ))}
            {!carregando && conversasFiltradas.length === 0 && (
              <div className="messenger-empty-list">
                <BiMessageSquareDetail aria-hidden="true" />
                <p>Ainda não há conversas.</p>
                <button type="button" onClick={() => void carregarContactos("", paisPadrao || "")}>
                  Encontrar contatos
                </button>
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
            {(chatAtivo || contactoAtivo) ? (
              <>
                <span className={`avatar-wrap ${roleAtivo === "owner" ? "official-avatar" : ""}`}>
                  {iniciais(nomeAtivo)}
                </span>
                <div>
                  <h3>{nomeAtivo}</h3>
                  <small>{roleAtivo === "owner" ? "Owner · Canal oficial" : (chatAtivo?.pais || contactoAtivo?.pais || "Estudante")}</small>
                </div>
              </>
            ) : (
              <div className="messenger-header-empty">
                <BiMessageSquareDetail aria-hidden="true" />
                <div>
                  <h3>As suas conversas</h3>
                  <small>Escolha uma conversa ou encontre um contato.</small>
                </div>
              </div>
            )}
          </div>

          <div className="chat-actions">
            <span className="messenger-secure-label"><BiShield aria-hidden="true" /> Canal privado</span>
            {Boolean(chatAtivo || contactoAtivo) && (
              <button
                type="button"
                className={`icon-circle ${mostrarDetalhes ? "active" : ""}`}
                onClick={() => setMostrarDetalhes((atual) => !atual)}
                aria-label={mostrarDetalhes ? "Ocultar detalhes" : "Mostrar detalhes"}
                title="Detalhes do contato"
              >
                <BiBell aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        {erro && <p className="messenger-main-alert" role="alert">{erro}</p>}

        {chatAtivo ? (
          <>
            {!chatAtivo.podeEnviar && (
              <div className="messenger-policy-notice" role="status">
                <BiLockAlt aria-hidden="true" />
                <span>{mensagemBloqueio(chatAtivo.motivoBloqueio, bootstrap?.policy?.minimumLevelName)} Pode continuar a ler esta conversa.</span>
              </div>
            )}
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
                  placeholder={chatAtivo.podeEnviar ? "Escreva uma mensagem..." : "Envio bloqueado pela regra de acesso"}
                  value={texto}
                  onChange={(event) => setTexto(event.target.value)}
                  disabled={!chatAtivo.podeEnviar || enviando}
                  aria-label="Mensagem"
                />
              </div>
              <button
                type="submit"
                className="send-btn"
                disabled={!texto.trim() || !chatAtivo.podeEnviar || enviando}
                title="Enviar mensagem"
                aria-label="Enviar mensagem"
              >
                <BiSend aria-hidden="true" />
              </button>
            </form>
          </>
        ) : contactoAtivo ? (
          <div className="messenger-contact-preview">
            <span className={`avatar-wrap xl ${contactoAtivo.role === "owner" ? "official-avatar" : ""}`}>
              {iniciais(contactoAtivo.nome)}
            </span>
            <span className="messenger-eyebrow">{contactoAtivo.role === "owner" ? "CANAL OFICIAL" : "CONTATO DA PLATAFORMA"}</span>
            <h2>{contactoAtivo.nome}</h2>
            <p>{contactoAtivo.role === "owner" ? "Pode contactar este Owner em qualquer nível." : contactoAtivo.pais || "País não definido"}</p>
            <div className="messenger-policy-notice">
              <BiLockAlt aria-hidden="true" />
              <span>{mensagemBloqueio(contactoAtivo.motivoBloqueio, bootstrap?.policy?.minimumLevelName)} Os contatos continuam visíveis.</span>
            </div>
          </div>
        ) : (
          <div className="messenger-welcome">
            <span className="messenger-welcome-icon"><BiMessageSquareDetail aria-hidden="true" /></span>
            <span className="messenger-eyebrow">COMUNICAÇÃO SEGURA</span>
            <h2>A sua aprendizagem também acontece em conversa.</h2>
            <p>As mensagens de Owners estão disponíveis em qualquer nível. As conversas entre estudantes dependem das regras definidas pela plataforma.</p>
            <button type="button" className="messenger-start-button" onClick={() => void carregarContactos("", paisPadrao || "")}>
              <BiPlus aria-hidden="true" /> Iniciar conversa
            </button>
          </div>
        )}
      </section>

      {mostrarDetalhes && (chatAtivo || contactoAtivo) && (
        <aside className="messenger-details">
          <div className="details-profile">
            <span className={`avatar-wrap xl ${roleAtivo === "owner" ? "official-avatar" : ""}`}>
              {iniciais(nomeAtivo)}
            </span>
            <h3>{nomeAtivo}</h3>
            <span>{roleAtivo === "owner" ? "Owner / Administração" : (chatAtivo?.pais || contactoAtivo?.pais || "Estudante")}</span>
          </div>
          <div className="details-section">
            <h4>Permissões da conversa</h4>
            <p>
              {roleAtivo === "owner"
                ? "As mensagens oficiais podem ser lidas e respondidas em qualquer nível."
                : (podeEnviar
                  ? "O envio está autorizado pelas regras atuais do Owner."
                  : mensagemBloqueio(motivoBloqueio, bootstrap?.policy?.minimumLevelName))}
            </p>
          </div>
          {chatAtivo && (
            <div className="details-section">
              <h4>Privacidade</h4>
              <p>As mensagens desta conversa são visíveis apenas aos participantes e aos administradores autorizados.</p>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}