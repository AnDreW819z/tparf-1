import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/** Кнопка-призыв под новостью. Внутренние ссылки (/catalog/…) — переходом по сайту, внешние — в новой вкладке. */
export function NewsButton({
    url,
    text,
    className = '',
}: {
    url?: string | null;
    text?: string | null;
    className?: string;
}) {
    const href = url?.trim();
    if (!href) return null;

    const label = text?.trim() || 'Подробнее';
    const classes = `button-brand-primary inline-flex max-w-full items-center gap-2 px-5 py-2 text-sm font-semibold [overflow-wrap:anywhere] hover:text-white [&_svg]:shrink-0 ${className}`;

    if (/^https?:\/\//i.test(href)) {
        return (
            <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
                {label}
                <ArrowRight size={16} aria-hidden="true" />
            </a>
        );
    }

    return (
        <Link href={href} className={classes}>
            {label}
            <ArrowRight size={16} aria-hidden="true" />
        </Link>
    );
}
