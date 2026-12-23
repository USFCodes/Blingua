"use client";

import { useState } from "react";
import Link from "next/link";
import {
  LuArrowLeft,
  LuArrowRight,
  LuCheck,
  LuCircleCheck,
  LuEye,
  LuEyeOff,
  LuLockKeyhole,
  LuMail,
} from "react-icons/lu";
import { useRouter } from "next/navigation";

const URL = process.env.NEXT_PUBLIC_URL;

export default function ForgotPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);

  async function sendCode(event) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const res = await fetch(`${URL}/accounts/forgot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Não foi possível enviar o código. Tente novamente.");
        return;
      }
      setStep(2);
    } catch {
      setError("Não foi possível contactar o servidor. Verifique a sua ligação e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmReset(event) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("As palavras-passe não coincidem.");
      return;
    }

    setBusy(true);

    try {
      const res = await fetch(`${URL}/accounts/confirm-forgot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim(), otp, pass: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Não foi possível alterar a palavra-passe. Tente novamente.");
        return;
      }
      setComplete(true);
    } catch {
      setError("Não foi possível contactar o servidor. Verifique a sua ligação e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-form-wrap">
      {complete ? (
        <div className="auth-success" role="status">
          <span className="auth-success-icon"><LuCircleCheck aria-hidden="true" /></span>
          <span className="auth-eyebrow">PALAVRA-PASSE ATUALIZADA</span>
          <h2>Já pode voltar à sua conta.</h2>
          <p>A sua palavra-passe foi alterada. Inicie sessão com os seus novos dados.</p>
          <a className="auth-primary auth-success-link" onClick={router.back}>
            Começa com login <LuArrowRight aria-hidden="true" />
          </a>
        </div>
      ) : (
        <>
          <div className="auth-heading">
            <span className="auth-eyebrow">RECUPERAÇÃO DE CONTA</span>
            <h2>{step === 1 ? "Esqueceu-se da senha?" : "Crie uma nova senha"}</h2>
            <p>
              {step === 1
                ? "Vamos enviar um código de verificação para o seu email."
                : <>Enviámos um código para <strong>{email}</strong>. Use-o para definir uma nova senha.</>}
            </p>
          </div>

          <div className="auth-stepper" aria-label={`Passo ${step} de 2`}>
            <div className={`auth-step ${step === 1 ? "is-current" : "is-done"}`}>
              <span className="auth-step-number">{step === 1 ? "1" : <LuCheck aria-hidden="true" />}</span>
              <span>Confirmar email</span>
            </div>
            <span className={`auth-step-line ${step === 2 ? "is-done" : ""}`} />
            <div className={`auth-step ${step === 2 ? "is-current" : ""}`}>
              <span className="auth-step-number">2</span>
              <span>Nova senha</span>
            </div>
          </div>

          {step === 1 ? (
            <form className="auth-form" onSubmit={sendCode}>
              <label className="auth-field">
                <span>Email da sua conta</span>
                <span className="auth-input-wrap">
                  <LuMail aria-hidden="true" />
                  <input
                    autoComplete="email"
                    autoFocus
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nome@exemplo.com"
                    required
                    type="email"
                    value={email}
                  />
                </span>
              </label>

              {error && <p className="auth-error" role="alert">{error}</p>}

              <button className="auth-primary" disabled={busy} type="submit">
                {busy ? "A enviar código..." : "Enviar código de recuperação"}
                {!busy && <LuArrowRight aria-hidden="true" />}
              </button>
              <p className="auth-privacy"><LuLockKeyhole aria-hidden="true" /> O código é válido durante 10 minutos.</p>
            </form>
          ) : (
            <form className="auth-form" onSubmit={confirmReset}>
              <label className="auth-field">
                <span>Código de verificação</span>
                <input
                  autoComplete="one-time-code"
                  autoFocus
                  className="auth-otp-input"
                  inputMode="numeric"
                  maxLength={6}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  pattern="[0-9]{6}"
                  placeholder="000000"
                  required
                  value={otp}
                />
              </label>

              <label className="auth-field">
                <span>Nova palavra-passe</span>
                <span className="auth-input-wrap auth-password-wrap">
                  <LuLockKeyhole aria-hidden="true" />
                  <input
                    autoComplete="new-password"
                    minLength={4}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Pelo menos 4 caracteres"
                    required
                    type={showPasswords ? "text" : "password"}
                    value={password}
                  />
                  <button
                    aria-label={showPasswords ? "Ocultar palavra-passe" : "Mostrar palavra-passe"}
                    className="auth-password-toggle"
                    onClick={() => setShowPasswords((v) => !v)}
                    type="button"
                  >
                    {showPasswords ? <LuEyeOff aria-hidden="true" /> : <LuEye aria-hidden="true" />}
                  </button>
                </span>
              </label>

              <label className="auth-field">
                <span>Confirme a nova palavra-passe</span>
                <span className="auth-input-wrap auth-password-wrap">
                  <LuLockKeyhole aria-hidden="true" />
                  <input
                    autoComplete="new-password"
                    minLength={4}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a nova palavra-passe"
                    required
                    type={showPasswords ? "text" : "password"}
                    value={confirmPassword}
                  />
                </span>
              </label>

              {error && <p className="auth-error" role="alert">{error}</p>}

              <button className="auth-primary" disabled={busy || otp.length !== 6} type="submit">
                {busy ? "A guardar nova senha..." : "Alterar palavra-passe"}
                {!busy && <LuArrowRight aria-hidden="true" />}
              </button>

              <button className="auth-back" onClick={() => { setError(""); setStep(1); }} type="button">
                <LuArrowLeft aria-hidden="true" /> Voltar e corrigir o email
              </button>
            </form>
          )}

          <p className="auth-login-prompt">
            Lembrou-se da senha? <a onClick={()=> router.back()}>Voltar ao login</a>
          </p>
        </>
      )}
    </div>
  );
}