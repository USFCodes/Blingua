"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { LuArrowRight, LuEye, LuEyeOff, LuLockKeyhole, LuMail } from "react-icons/lu";
import { useUserInfo } from "@/app/components/Zustand";

const URL = process.env.NEXT_PUBLIC_URL;
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

export default function LoginPage() {
    const router = useRouter();
    const googleRef = useRef(null);
    const googleCallbackRef = useRef(null);

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [googleReady, setGoogleReady] = useState(false);

    const user = useUserInfo((e) => e.user);
    const userChanger = useUserInfo((e) => e.userChanger);

    function getDashboardRoute(perfil) {
        if (perfil === "owner") return "/access/owner/overview";
        if (perfil === "admin") return "/access/admin/overview";
        return "/access/user/overview";
    }

    function finishLogin(userData) {
        userChanger(userData);
        router.refresh();
        router.replace(getDashboardRoute(userData?.perfil));
    }

    useEffect(() => {
        if (user) {
            router.replace(getDashboardRoute(user.perfil));
        }
    }, [user, router]);

    googleCallbackRef.current = async function loginWithGoogle(tokens) {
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
                setError(data.message || "Não foi possível iniciar sessão com o Google.");
                return;
            }
            finishLogin(data.user);
        } catch {
            setError("Não foi possível contactar o servidor. Verifique a sua ligação e tente novamente.");
        } finally {
            setBusy(false);
        }
    };

    useEffect(() => {
        const button = googleRef.current;
        const g = window.google?.accounts?.id;
        if (!GOOGLE_CLIENT_ID || !button || !g) return;

        button.innerHTML = "";
        g.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: (tokens) => googleCallbackRef.current?.(tokens),
        });
        g.renderButton(button, {
            theme: "outline",
            size: "large",
            text: "continue_with",
            shape: "rectangular",
            logo_alignment: "left",
            width: Math.min(360, Math.max(200, Math.round(button.clientWidth || 320))),
            locale: "pt-PT",
        });

        return () => {
            button.innerHTML = "";
        };
    }, [googleReady]);

    async function loginWithPassword(event) {
        event.preventDefault();
        setError("");
        setBusy(true);
        try {
            const res = await fetch(`${URL}/accounts/login-email`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ email: email.trim(), pass: password }),
            });
            const data = await res.json();
            if (!res.ok) {
                setError(data.message || "Não foi possível iniciar sessão. Verifique os seus dados.");
                return;
            }
            finishLogin(data.user);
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
                <div className="auth-heading">
                    <span className="auth-eyebrow">A SUA CONTA Blingua</span>
                    <h2>Iniciar sessão</h2>
                    <p>Continue com o seu email ou numa toca com o Google.</p>
                </div>

                <form className="auth-form" onSubmit={loginWithPassword}>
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

                    <label className="auth-field">
                        <span>Palavra-passe</span>
                        <span className="auth-input-wrap auth-password-wrap">
                            <LuLockKeyhole aria-hidden="true" />
                            <input
                                autoComplete="current-password"
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Introduza a sua palavra-passe"
                                required
                                type={showPassword ? "text" : "password"}
                                value={password}
                            />
                            <button
                                aria-label={showPassword ? "Ocultar palavra-passe" : "Mostrar palavra-passe"}
                                className="auth-password-toggle"
                                onClick={() => setShowPassword((v) => !v)}
                                type="button"
                            >
                                {showPassword ? <LuEyeOff aria-hidden="true" /> : <LuEye aria-hidden="true" />}
                            </button>
                        </span>
                    </label>

                    <p className="auth-forgot-prompt">
                        <Link className="auth-text-link" href="/auth/forgot">Esqueceu-se da palavra-passe?</Link>
                    </p>

                    {error && <p className="auth-error" role="alert">{error}</p>}

                    <button className="auth-primary" disabled={busy} type="submit">
                        {busy ? "A iniciar sessão..." : "Entrar"}
                        {!busy && <LuArrowRight aria-hidden="true" />}
                    </button>
                </form>

                <div className="auth-method-divider auth-google-divider">
                    <span>OU</span>
                </div>

                {GOOGLE_CLIENT_ID ? (
                    <div
                        aria-label="Continuar com Google"
                        className={`auth-google-button ${busy ? "is-busy" : ""}`}
                        ref={googleRef}
                    />
                ) : (
                    <p className="auth-provider-note" role="note">
                        O acesso com Google ainda não está configurado neste ambiente.
                    </p>
                )}

                <p className="auth-privacy">
                    <LuLockKeyhole aria-hidden="true" /> A sua sessão é protegida.
                </p>

                <p className="auth-login-prompt">
                    Ainda não tem conta? <Link href="/auth/criar">Criar conta</Link>
                </p>
            </div>
        </>
    );
}