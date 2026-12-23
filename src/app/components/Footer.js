'use client';
import Link from "next/link";
import { LuPhone } from "react-icons/lu";
import { useLangs } from "./Zustand";
import { getText } from "@/utilities/lang";
import '../styles/footer.css';

export function Footer({nLang}) {
    const t = getText(nLang, 'footer');

    return (
        <footer className="footer">
            <Link className="footer-brand" href="/">
                Blingua <span>{t.tagline}</span>
            </Link>
            <span className="footer-credit">{t.credit}</span>
            <a className="footer-phone" href="tel:+245955959589" aria-label={t.phoneAria}>
                <LuPhone /> (+245) 955 95 95 89
            </a>
        </footer>
    );
}