"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { LuArrowLeft, LuArrowRight, LuCheck, LuCircleCheck, LuLockKeyhole, LuMail, LuUser } from "react-icons/lu";
import { useUserInfo } from "@/app/components/Zustand";

const URL = process.env.NEXT_PUBLIC_URL;
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

export default function CriarPage() {
    const router = useRouter();
    const googleRef = useRef(null);
    const googleCallbackRef = useRef(null);

    const [step, setStep] = useState(1);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [otp, setOtp] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [complete, setComplete] = useState(false);
    const [googleReady, setGoogleReady] = useState(false);

    const userChanger = useUserInfo((e) => e.userChanger);

    googleCallbackRef.current = async function signupWithGoogle(tokens) {
        const token = tokens?.credential;
        if (!token) {
            setError("O Google não devolveu uma credencial válida. Tente novamente.");
            return;
        }

        setError("");
        setBusy(true);
        try {
            const res = await fetch(`${URL}/accounts/login-google`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ token }),
            });
            const data = await res.json();
            if (!res.ok) {
                setError(data.message || "Não foi possível criar conta com o Google.");
                return;
            }
            userChanger(data.user);
            router.refresh();
            router.replace(data.user?.perfil === "owner" ? "/dashboard/owner" : "/dashboard/user");
        } catch {
            setError("Não foi possível contactar o servidor. Verifique a sua ligação e tente novamente.");
        } finally {
            setBusy(false);
        }
    };

    useEffect(() => {
        const button = googleRef.current;
        const g = window.google?.accounts?.id;
        if (!GOOGLE_CLIENT_ID || !button || !g || step !== 1 || complete) return;

        button.innerHTML = "";
        g.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: (tokens) => googleCallbackRef.current?.(tokens),
        });
        g.renderButton(button, {
            theme: "outline",
            size: "large",
            text: "signup_with",
            shape: "rectangular",
            logo_alignment: "left",
            width: Math.min(360, Math.max(200, Math.round(button.clientWidth || 320))),
            locale: "pt-PT",
        });

        return () => {
            button.innerHTML = "";
        };
    }, [googleReady, step, complete]);

    async function sendOtp(event) {
        event.preventDefault();
        setError("");
        setBusy(true);

        try {
            const res = await fetch(`${URL}/accounts/gerotp`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ username: name.trim(), email: email.trim() }),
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

    async function confirmOtp(event) {
        event.preventDefault();
        setError("");
        setBusy(true);

        try {
            const res = await fetch(`${URL}/accounts/confirmotp`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ email: email.trim(), otp }),
            });
            const data = await res.json();
            if (!res.ok) {
                setError(data.message || "Não foi possível confirmar o código. Tente novamente.");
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
        <>
            {GOOGLE_CLIENT_ID && (
                <Script
                    src="https://accounts.google.com/gsi/client"
                    strategy="afterInteractive"
                    onLoad={() => setGoogleReady(true)}
                    onReady={() => setGoogleReady(true)}
                    onError={() => setError("Não foi possível carregar o acesso com Google.")}
                />
            )}

            <div className="auth-form-wrap">
                {complete ? (
                    <div className="auth-success" role="status">
                        <span className="auth-success-icon"><LuCircleCheck aria-hidden="true" /></span>
                        <span className="auth-eyebrow">TUDO PRONTO</span>
                        <h2>Conta criada com sucesso!</h2>
                        <p>Já pode entrar na Blingua com o seu email <strong>{email}</strong>.</p>
                        <button className="auth-primary" onClick={router.back}>
                            Ir para Login <LuArrowRight aria-hidden="true" />
                        </button>
                        <Link className="auth-text-link" href="/">Voltar ao início</Link>
                    </div>
                ) : (
                    <>
                        <div className="auth-heading">
                            <span className="auth-eyebrow">JUNTE-SE À Blingua</span>
                            <h2>{step === 1 ? "Crie a sua conta" : "Confirme o seu email"}</h2>
                            <p>
                                {step === 1
                                    ? "Comece por email ou crie num instante com o Google."
                                    : <>Enviámos um código de 6 dígitos para <strong>{email}</strong>.</>}
                            </p>
                        </div>

                        <div className="auth-stepper" aria-label={`Passo ${step} de 2`}>
                            <div className={`auth-step ${step === 1 ? "is-current" : "is-done"}`}>
                                <span className="auth-step-number">{step === 1 ? "1" : <LuCheck aria-hidden="true" />}</span>
                                <span>Os seus dados</span>
                            </div>
                            <span className={`auth-step-line ${step === 2 ? "is-done" : ""}`} />
                            <div className={`auth-step ${step === 2 ? "is-current" : ""}`}>
                                <span className="auth-step-number">2</span>
                                <span onClick={()=> router.replace('/auth/access')}>Verificação</span>
                            </div>
                        </div>

                        {step === 1 ? (
                            <>
                                <form className="auth-form" onSubmit={sendOtp}>
                                    <label className="auth-field">
                                        <span>Nome completo</span>
                                        <span className="auth-input-wrap">
                                            <LuUser aria-hidden="true" />
                                            <input
                                                autoComplete="name"
                                                autoFocus
                                                maxLength={100}
                                                onChange={(e) => setName(e.target.value)}
                                                placeholder="Como devemos chamar-lhe?"
                                                required
                                                value={name}
                                            />
                                        </span>
                                    </label>

                                    <label className="auth-field">
                                        <span>Email</span>
                                        <span className="auth-input-wrap">
                                            <LuMail aria-hidden="true" />
                                            <input
                                                autoComplete="email"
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
                                        {busy ? "A enviar código..." : "Continuar com email"}
                                        {!busy && <LuArrowRight aria-hidden="true" />}
                                    </button>
                                </form>

                                <div className="auth-method-divider auth-google-divider">
                                    <span>OU</span>
                                </div>

                                {GOOGLE_CLIENT_ID ? (
                                    <div
                                        aria-label="Criar conta com Google"
                                        className={`auth-google-button ${busy ? "is-busy" : ""}`}
                                        ref={googleRef}
                                    />
                                ) : (
                                    <p className="auth-provider-note" role="note">
                                        O acesso com Google ainda não está configurado neste ambiente.
                                    </p>
                                )}

                                <p className="auth-privacy">
                                    <LuLockKeyhole aria-hidden="true" /> Os seus dados estão protegidos.
                                </p>
                            </>
                        ) : (
                            <form className="auth-form" onSubmit={confirmOtp}>
                                <label className="auth-field">
                                    <span>Código de verificação</span>
                                    <input
                                        aria-describedby="auth-otp-help"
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

                                <p className="auth-otp-help" id="auth-otp-help">
                                    Introduza o código enviado para o seu email. É válido durante 10 minutos.
                                </p>

                                {error && <p className="auth-error" role="alert">{error}</p>}

                                <button className="auth-primary" disabled={busy || otp.length !== 6} type="submit">
                                    {busy ? "A confirmar..." : "Confirmar e criar conta"}
                                    {!busy && <LuArrowRight aria-hidden="true" />}
                                </button>

                                <button className="auth-back" onClick={() => { setError(""); setStep(1); }} type="button">
                                    <LuArrowLeft aria-hidden="true" /> Voltar e corrigir os dados
                                </button>
                            </form>
                        )}

                        <p className="auth-login-prompt">
                            Já tem uma conta? <a onClick={router.back}>Volta a Login</a>
                        </p>
                    </>
                )}
            </div>
        </>
    );
}