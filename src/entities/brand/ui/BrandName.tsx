import { ExternalLink } from 'lucide-react';

const brandWebsites: Record<string, string> = {
    'ab467b0e-801a-50f6-8da8-59af908484cd': 'https://www.mttn-nsk.ru/',
};

export function brandWebsite(brandId?: string) {
    return brandId ? brandWebsites[brandId.toLowerCase()] : undefined;
}

export function BrandName({ brandId, name }: { brandId?: string; name: string }) {
    const url = brandWebsite(brandId);
    if (!url) return <span>{name}</span>;

    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 inline-flex min-h-6 max-w-full items-center gap-1 align-middle text-[var(--blue-accent)] underline decoration-current/40 underline-offset-2 hover:text-[var(--primary-blue)] hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-blue)]"
        >
            <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
            <ExternalLink className="h-[1em] w-[1em] shrink-0" aria-hidden="true" />
            <span className="sr-only"> — сайт производителя, откроется в новой вкладке</span>
        </a>
    );
}
