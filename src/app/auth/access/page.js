"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  LuArrowLeft,
  LuArrowRight,
  LuCheck,
  LuImagePlus,
  LuShieldCheck,
} from "react-icons/lu";
import { useRouter } from "next/navigation";

const API_URL = process.env.NEXT_PUBLIC_URL;

export default function AccessPage() {
  const router = useRouter();
  const [invite, setInvite] = useState("");
  const [inviteValid, setInviteValid] = useState(false);
  const [countries, setCountries] = useState([]);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [countryId, setCountryId] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const photoPreviewUrl = useRef("");
  const [busy, setBusy] = useState(false);
  const [checkingInvite, setCheckingInvite] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(null);

  async function verificarConvite(rawToken) {
    let token = rawToken.trim();
    if (token.includes("://")) {
      token = new URL(token).searchParams.get("invite") || "";
    }
    if (!token) {
      setError("Código do convite inválido.");
      return;
    }

    setError("");
    setCheckingInvite(true);
    try {
      const res = await fetch(`${API_URL}/accounts/owner-invites/${encodeURIComponent(token)}`, {
        credentials: "include",
      });
      const data = await res.json();
      setInvite(token);

      if (!res.ok || !data.success) {
        setInviteValid(false);
        setError(data.message || "Este convite é inválido ou expirou.");
        return;
      }

      setCountries(data.data?.countries || []);
      setInviteValid(true);
    } catch {
      setInvite(token);
      setError("Não foi possível validar o convite. Verifique a sua ligação e tente novamente.");
    } finally {
      setCheckingInvite(false);
    }
  }

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("invite");
    if (!token) return;
    window.history.replaceState({}, "", window.location.pathname);
    verificarConvite(token);
  }, []);

  useEffect(() => () => {
    if (photoPreviewUrl.current) URL.revokeObjectURL(photoPreviewUrl.current);
  }, []);

  function selecionarFoto(file) {
    setPhoto(file);
    if (photoPreviewUrl.current) URL.revokeObjectURL(photoPreviewUrl.current);
    photoPreviewUrl.current = file ? URL.createObjectURL(file) : "";
    setPhotoPreview(photoPreviewUrl.current);
  }

  async function validarConvite(event) {
    event.preventDefault();
    await verificarConvite(invite);
  }

  async function criarConta(event) {
    event.preventDefault();
    setError("");

    if (password !== passwordConfirm) {
      setError("As palavras-passe não coincidem.");
      return;
    }
    if (!countryId) {
      setError("Selecione o seu país.");
      return;
    }

    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("invite", invite.trim());
      formData.append("username", username.trim().toLowerCase());
      formData.append("fullName", fullName.trim());
      formData.append("countryId", countryId);
      formData.append("password", password);
      formData.append("passwordConfirm", passwordConfirm);
      if (photo) formData.append("foto", photo);

      const res = await fetch(`${API_URL}/accounts/register-owner`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        const msg = data.message || "Não foi possível criar a conta. Verifique os dados e o convite.";
        setError(data.requestId ? `${msg} Código de suporte: ${data.requestId}` : msg);
        return;
      }

      setComplete({ email: data.data.email, username: data.data.username });
    } catch {
      setError("Não foi possível contactar o servidor. Verifique a sua ligação e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  const emailGenerated = username.trim()
    ? `${username.trim().toLowerCase()}@y2tech.com`
    : "username@y2tech.com";

  return (
    <div className="auth-form-wrap">
      {complete ? (
        <div className="auth-success" role="status">
          <span className="auth-success-icon"><LuCheck aria-hidden="true" /></span>
          <span className="auth-eyebrow">CONTA REGISTADA</span>
          <h2>Bem-vindo à equipa, {complete.username}.</h2>
          <p>A conta administrador foi criada com o email <strong>{complete.email}</strong>.</p>
          <p>Palavra passe temporario será <strong> ultimos sete numeros </strong> do seu telefone</p>
          <a className="auth-primary" onClick={router.back}>
            Começa via Login <LuArrowRight aria-hidden="true" />
          </a>
        </div>
      ) : (
        <>
          <div className="auth-heading">
            <span className="auth-eyebrow">ACESSO DE OWNER</span>
            <h2>Criar conta administrativa</h2>
            <p>O papel Owner é atribuído pelo servidor e não pode ser alterado neste formulário.</p>
          </div>

          {!inviteValid ? (
            <form className="auth-form" onSubmit={validarConvite}>
              <label className="auth-field">
                <span>Código do convite</span>
                <input
                  autoComplete="off"
                  onChange={(e) => setInvite(e.target.value)}
                  placeholder="Cole aqui o link ou código recebido"
                  required
                  value={invite}
                />
              </label>

              {error && <p className="auth-error" role="alert">{error}</p>}

              <button className="auth-primary" disabled={checkingInvite} type="submit">
                {checkingInvite ? "A validar..." : "Validar convite"}
                {!checkingInvite && <LuArrowRight aria-hidden="true" />}
              </button>
            </form>
          ) : (
            <form className="auth-form" onSubmit={criarConta}>
              <div className="auth-role">
                <LuShieldCheck aria-hidden="true" />
                <span>Papel atribuído</span>
                <strong>Owner</strong>
              </div>

              <label className="auth-field">
                <span>Nome completo</span>
                <input
                  autoComplete="name"
                  maxLength={120}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nome e apelido"
                  required
                  value={fullName}
                />
              </label>

              <div className="auth-row">
                <label className="auth-field">
                  <span>Username</span>
                  <input
                    autoComplete="username"
                    maxLength={30}
                    minLength={3}
                    onChange={(e) => setUsername(e.target.value)}
                    pattern="[A-Za-z0-9._-]{3,30}"
                    placeholder="ex. ana.silva"
                    required
                    value={username}
                  />
                </label>

                <label className="auth-field">
                  <span>Email gerado automaticamente</span>
                  <input aria-readonly="true" readOnly value={emailGenerated} />
                </label>
              </div>

              <label className="auth-field">
                <span>País</span>
                <select
                  onChange={(e) => setCountryId(e.target.value)}
                  required
                  value={countryId}
                >
                  <option value="">Selecione o país</option>
                  {countries.map((country) => (
                    <option key={country.id} value={country.id}>{country.nome}</option>
                  ))}
                </select>
              </label>

              {countries.length === 0 && (
                <p className="auth-privacy">
                  Não há países ativos configurados. Peça a um administrador para configurar os países antes de continuar.
                </p>
              )}

              <div className="auth-row">
                <label className="auth-field">
                  <span>Palavra-passe</span>
                  <input
                    autoComplete="new-password"
                    minLength={12}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    type="password"
                    value={password}
                  />
                  <small>Use pelo menos 12 caracteres.</small>
                </label>

                <label className="auth-field">
                  <span>Confirmar palavra-passe</span>
                  <input
                    autoComplete="new-password"
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    required
                    type="password"
                    value={passwordConfirm}
                  />
                </label>
              </div>

              <label className="auth-photo">
                <input
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => selecionarFoto(e.target.files?.[0] || null)}
                  type="file"
                />
                {photoPreview ? (
                  <Image
                    alt="Pré-visualização da foto de perfil"
                    height={40}
                    src={photoPreview}
                    unoptimized
                    width={40}
                  />
                ) : (
                  <span className="auth-photo-placeholder"><LuImagePlus aria-hidden="true" /></span>
                )}
                <span>
                  <strong>Foto de perfil</strong>
                  <small>JPG, PNG ou WebP · até 5 MB · opcional</small>
                </span>
              </label>

              {error && <p className="auth-error" role="alert">{error}</p>}

              <button className="auth-primary" disabled={busy || countries.length === 0} type="submit">
                {busy ? "A criar conta..." : "Criar conta Owner"}
                {!busy && <LuArrowRight aria-hidden="true" />}
              </button>
            </form>
          )}
        </>
      )}

      <a className="auth-back" onClick={router.back}>
        <LuArrowLeft aria-hidden="true" /> Voltar ao Login
      </a>
    </div>
  );
}