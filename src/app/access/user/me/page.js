'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  BiLogOut, BiMoon, BiSun, BiLeaf, BiEditAlt, BiLockAlt,
  BiTrash, BiCheckCircle, BiChevronDown, BiChevronUp, BiCamera, BiX,
} from 'react-icons/bi';
import { useAuthContext } from '@/componentes/geral/AuthContext';

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const TEMAS = [
  { id: 'escuro', nome: 'Escuro', icon: <BiMoon /> },
  { id: 'claro', nome: 'Claro', icon: <BiSun /> },
  { id: 'verde', nome: 'Verde', icon: <BiLeaf /> },
  { id: 'azul-preto', nome: 'Azul-Preto', icon: <BiMoon /> },
];
const LINGUAS = [
  { value: 'pt-PT', nome: 'Português (Portugal)' },
  { value: 'pt-BR', nome: 'Português (Brasil)' },
  { value: 'en', nome: 'English (Global)' },
];

export default function MePage() {
  const { user, userFetcher, atualizarUsuario, recarregarUsuario, carregandoUser, darkTheme, themeChanger, logUserOut } = useAuthContext();

  const fileInputRef = useRef(null);
  const [menuFotoAberto, setMenuFotoAberto] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [editando, setEditando] = useState(false);

  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [salvandoPais, setSalvandoPais] = useState(false);
  const [carregandoPaises, setCarregandoPaises] = useState(Boolean(API_URL));
  const [form, setForm] = useState(null);
  const [paises, setPaises] = useState([]);

  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [alterandoSenha, setAlterandoSenha] = useState(false);

  const [zonaApagarAberta, setZonaApagarAberta] = useState(false);
  const [confirmarApagar, setConfirmarApagar] = useState('');
  const [apagandoDados, setApagandoDados] = useState(false);

  const okMsg = (msg) => { setErro(''); setAviso(msg); setTimeout(() => setAviso(''), 3200); };
  const errMsg = (msg) => { setAviso(''); setErro(msg); };


  useEffect(() => {
    if (!API_URL) return;
    fetch(`${API_URL}/usuarios/paises-operacao`, { credentials: 'include' })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.success === false) {
          throw new Error(json.message || 'Não foi possível carregar os países disponíveis.');
        }
        return json;
      })
      .then((json) => setPaises(Array.isArray(json.data) ? json.data : []))
      .catch((err) => setErro(err.message))
      .finally(() => setCarregandoPaises(false));
  }, []);

  const dadosFormulario = form || {
    nome_completo: user?.nome_completo || user?.nome || '',
    username: user?.username || '',
    lingua_estudando: user?.lingua_estudando || user?.idioma_preferido || '',
    email: user?.email || '',
  };

  const dataCriacao = user?.criado_em || user?.created_at;
  const detalhes = [
    { key: 'nome_completo', label: 'Nome completo', valor: user?.nome_completo || user?.nome, edit: true, type: 'text' },
    { key: 'username', label: 'Username', valor: user?.username, edit: true, type: 'text' },
    { key: 'lingua_estudando', label: 'Língua estudando', valor: user?.lingua_estudando, edit: true, options: LINGUAS },
    {
      key: 'pais_id',
      label: 'País',
      valor: user?.pais || 'Não selecionado',
      options: paises.map((pais) => ({ value: pais.id, nome: `${pais.nome} (${pais.codigo})` })),
    },
    { key: 'email', label: 'E-mail', valor: user?.email, edit: true, type: 'email' },
    { key: 'modulo_atual', label: 'Módulo atual', valor: user?.modulo_atual, edit: false },
    { key: 'nivel_atual', label: 'Nível atual', valor: user?.nivel_atual, edit: false },
    { key: 'criacao', label: 'Criação da conta', valor: dataCriacao ? new Date(dataCriacao).toLocaleDateString('pt-PT') : '', edit: false },
  ];

  const temaAtual = TEMAS.find((t) => t.id === darkTheme) || TEMAS[0];
  const proximoTema = () => themeChanger(TEMAS[(TEMAS.findIndex((t) => t.id === darkTheme) + 1) % TEMAS.length].id);

  const handleToqueAvatar = () => {
    if (enviandoFoto) return;
    user?.foto ? setMenuFotoAberto((v) => !v) : fileInputRef.current?.click();
  };

  const handleArquivoFoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !API_URL) return;
    const temFoto = Boolean(user?.foto);
    setMenuFotoAberto(false);
    setEnviandoFoto(true);
    setErro('');
    try {
      const fd = new FormData();
      fd.append('foto', file);
      const res = await fetch(`${API_URL}/usuarios/${temFoto ? 'atual-foto' : 'def-foto'}`, {
        method: temFoto ? 'PATCH' : 'POST',
        credentials: 'include',
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || 'Erro ao enviar foto.');
      atualizarUsuario({ foto: typeof json.data === 'string' ? json.data : json.data?.foto });
      okMsg(temFoto ? 'Foto atualizada.' : 'Foto adicionada.');
    } catch (err) {
      errMsg(err.message);
    } finally {
      setEnviandoFoto(false);
      e.target.value = '';
    }
  };

  const handleApagarFoto = async () => {
    if (!API_URL || !user?.foto) return;
    setMenuFotoAberto(false);
    setEnviandoFoto(true);
    setErro('');
    try {
      const res = await fetch(`${API_URL}/usuarios/apagar-foto`, { method: 'DELETE', credentials: 'include' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || 'Erro ao apagar foto.');
      atualizarUsuario({ foto: null });
      okMsg('Foto apagada.');
    } catch (err) {
      errMsg(err.message);
    } finally {
      setEnviandoFoto(false);
    }
  };

  const handleSalvar = async (e) => {
    e.preventDefault();
    if (!API_URL) return errMsg('A ligação à API não está configurada.');
    setSalvandoPerfil(true);
    setErro('');
    try {
      const res = await fetch(`${API_URL}/usuarios/me`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dadosFormulario),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || 'Falha ao salvar informações.');
      if (!json.success) throw new Error(json.message || 'Falha ao salvar informações.');
      atualizarUsuario(json.data);
      setForm(null);
      setEditando(false);
      okMsg('Informações salvas.');
    } catch (err) {
      errMsg(err.message);
    } finally {
      setSalvandoPerfil(false);
    }
  };

  const handleSelecionarPais = async (e) => {
    if (!API_URL) return errMsg('A ligação à API não está configurada.');
    setSalvandoPais(true);
    setErro('');
    try {
      const res = await fetch(`${API_URL}/usuarios/me`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pais_id: e.target.value }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Não foi possível guardar o país.');
      }
      atualizarUsuario(json.data);
      okMsg('País atualizado.');
    } catch (err) {
      errMsg(err.message);
    } finally {
      setSalvandoPais(false);
    }
  };

  const handleMudarSenha = async (e) => {
    e.preventDefault();
    if (novaSenha.length < 6) return errMsg('A nova senha deve ter pelo menos 6 caracteres.');
    if (novaSenha !== confirmarSenha) return errMsg('A confirmação da senha não confere.');
    if (!API_URL) return;
    setAlterandoSenha(true);
    setErro('');
    try {
      const res = await fetch(`${API_URL}/usuarios/me/senha`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senha_atual: senhaAtual, nova_senha: novaSenha }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || 'Não foi possível alterar a senha.');
      setSenhaAtual(''); setNovaSenha(''); setConfirmarSenha('');
      okMsg('Senha alterada com sucesso.');
    } catch (err) {
      errMsg(err.message);
    } finally {
      setAlterandoSenha(false);
    }
  };

  const handleApagarDados = async () => {
    if (confirmarApagar !== 'APAGAR' || !API_URL) return;
    setApagandoDados(true);
    setErro('');
    try {
      const res = await fetch(`${API_URL}/usuarios/me/dados`, { method: 'DELETE', credentials: 'include' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || 'Não foi possível apagar os dados.');
      userFetcher(null);
      setConfirmarApagar(''); setZonaApagarAberta(false);
      okMsg('Dados apagados.');
    } catch (err) {
      errMsg(err.message);
    } finally {
      setApagandoDados(false);
    }
  };

  const iniciais = (user?.nome_completo || user?.nome || user?.username || 'U')
    .split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

  return (
    <div className="me-wrap" data-user-theme={darkTheme}>
      <header className="me-header">
        <div>
          <h1>Meu Perfil</h1>
          <p>{carregandoUser && !user ? 'A carregar...' : 'Dados e configurações da conta.'}</p>
        </div>
        <div className="me-header-acoes">
          {aviso && <span className="me-aviso"><BiCheckCircle /> {aviso}</span>}
          {erro && <span className="me-erro">{erro}</span>}
          <button type="button" className="me-logout" onClick={logUserOut}><BiLogOut /> Logout</button>
        </div>
      </header>

      <section className="me-bloco" style={{ position: 'relative' }}>
        <button
          type="button"
          className="u-icon-btn"
          style={{ position: 'absolute', top: '0.85rem', right: '0.85rem' }}
          onClick={() => {
            setForm(null);
            setEditando((v) => !v);
          }}
          title={editando ? 'Cancelar edição' : 'Editar informações'}
          aria-label={editando ? 'Cancelar edição' : 'Editar informações'}
        >
          {editando ? <BiX /> : <BiEditAlt />}
        </button>

        <div className="me-identidade">
          <div className="me-avatar-box">
            <button type="button" className="me-avatar me-avatar-btn" onClick={handleToqueAvatar} disabled={enviandoFoto}>
              {user?.foto ? <img src={user.foto} alt={user?.username || 'Perfil'} /> : <span>{iniciais}</span>}
              <span className="me-avatar-badge"><BiCamera /></span>
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleArquivoFoto} />
            {menuFotoAberto && user?.foto && (
              <div className="me-avatar-menu">
                <button type="button" onClick={() => { setMenuFotoAberto(false); fileInputRef.current?.click(); }}>
                  <BiEditAlt /> Atualizar
                </button>
                <button type="button" className="danger" onClick={handleApagarFoto}>
                  <BiTrash /> Apagar
                </button>
              </div>
            )}
          </div>
          <div>
            <h2>{user?.username || 'Usuario'}</h2>
            <span>{user?.email || 'Sem Mail'}</span>
          </div>
        </div>

        <form className="me-form" onSubmit={handleSalvar}>
          <div className="me-detalhes-grid">
            {detalhes.map((item) => (
              <div key={item.key} className="me-detalhe-item">
                <span>{item.label}</span>
                {item.key === 'pais_id' ? (
                  <select
                    className="u-input"
                    style={{ maxWidth: '220px' }}
                    value={user?.pais_id || ''}
                    onChange={handleSelecionarPais}
                    disabled={salvandoPais || carregandoPaises || paises.length === 0}
                    aria-label="Selecionar país"
                  >
                    <option value="">
                      {carregandoPaises
                        ? 'A carregar países...'
                        : paises.length ? 'Selecionar país...' : 'Sem países disponíveis'}
                    </option>
                    {paises.map((pais) => (
                      <option key={pais.id} value={pais.id}>
                        {pais.nome} ({pais.codigo})
                      </option>
                    ))}
                  </select>
                ) : editando && item.edit ? (
                  item.options ? (
                    <select
                      className="u-input"
                      style={{ maxWidth: '220px' }}
                      value={dadosFormulario[item.key] || ''}
                      onChange={(e) => setForm({ ...dadosFormulario, [item.key]: e.target.value })}
                    >
                      <option value="">Selecionar...</option>
                      {dadosFormulario[item.key] && !item.options.some((opt) => opt.value === dadosFormulario[item.key]) && (
                        <option value={dadosFormulario[item.key]}>{dadosFormulario[item.key]}</option>
                      )}
                      {item.options.map((opt) => <option key={opt.value} value={opt.value}>{opt.nome}</option>)}
                    </select>
                  ) : (
                    <input
                      type={item.type}
                      style={{ maxWidth: '220px' }}
                      value={dadosFormulario[item.key]}
                      onChange={(e) => setForm({ ...dadosFormulario, [item.key]: e.target.value })}
                    />
                  )
                ) : (
                  <strong>{item.valor || '—'}</strong>
                )}
              </div>
            ))}
          </div>
          {editando && (
            <button type="submit" className="me-btn-acao" disabled={salvandoPerfil}>
              {salvandoPerfil ? 'A guardar...' : 'Salvar alterações'}
            </button>
          )}
        </form>
      </section>

      <section className="me-bloco me-bloco-linha">
        <h3>Tema</h3>
        <button type="button" className="me-btn-acao" onClick={proximoTema} aria-label="Mudar tema">
          {temaAtual.icon} <span>{temaAtual.nome}</span>
        </button>
      </section>

      <section className="me-bloco">
        <h3><BiLockAlt /> Mudar senha</h3>
        <form className="me-form" onSubmit={handleMudarSenha}>
          <div className="me-campos">
            <label><span>Senha atual</span><input type="password" value={senhaAtual} onChange={(e) => setSenhaAtual(e.target.value)} required /></label>
            <label><span>Nova senha</span><input type="password" value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} required /></label>
            <label><span>Confirmar nova senha</span><input type="password" value={confirmarSenha} onChange={(e) => setConfirmarSenha(e.target.value)} required /></label>
          </div>
          <button type="submit" className="me-btn-acao" disabled={alterandoSenha}>
            {alterandoSenha ? 'A alterar senha...' : 'Alterar senha'}
          </button>
        </form>
      </section>

      <footer className="me-rodape-oculto">
        <button type="button" className="me-gatilho-oculto" onClick={() => setZonaApagarAberta((v) => !v)}>
          <span>Opções avançadas da conta</span>
          {zonaApagarAberta ? <BiChevronUp /> : <BiChevronDown />}
        </button>
        {zonaApagarAberta && (
          <div className="me-bloco me-apagar-revelado">
            <h3><BiTrash /> Apagar dados</h3>
            <p>Digite <strong>APAGAR</strong> para confirmar a remoção permanente dos seus dados.</p>
            <div className="me-apagar-linha">
              <input type="text" placeholder="Digite APAGAR" value={confirmarApagar} onChange={(e) => setConfirmarApagar(e.target.value)} />
              <button type="button" className="me-btn-vermelho" disabled={confirmarApagar !== 'APAGAR' || apagandoDados} onClick={handleApagarDados}>
                {apagandoDados ? 'A apagar...' : 'Apagar dados'}
              </button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}