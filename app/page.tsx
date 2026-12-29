import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ImageIcon, Search, ShieldCheck, Truck } from 'lucide-react';
import { BrandGrid } from '@/entities/brand/ui/BrandGrid';
import { CategoryOverviewGrid } from '@/entities/category/ui/CategoryOverviewGrid';
import type { CategoryItem } from '@/entities/category/model/types';
import { isAdministrator } from '@/shared/lib/access';
import { fetchAllBrands, type BrandItem } from '@/shared/api/services/brands';
import { fetchRootCategories } from '@/shared/api/services/categories';
import { fetchNews, type NewsItem } from '@/shared/api/services/news';
import { getUserFromCookie } from '@/shared/server/auth';
import { NewsButton } from '@/widgets/news/ui/NewsButton';
import { NewsFeedSlider } from '@/widgets/news/ui/NewsFeedSlider';

export const revalidate = 300;

const advantages = [
    {
        icon: Search,
        title: 'Точный подбор позиций',
        description: 'Подбираем оборудование под реальные задачи снабжения, а не только по артикулу.',
    },
    {
        icon: ShieldCheck,
        title: 'Проверенные поставки',
        description: 'Рабочие решения для B2B-заказов с понятной логикой комплектации и сопровождения.',
    },
    {
        icon: Truck,
        title: 'Отгрузка по РФ',
        description: 'Сопровождаем поставки по России, помогаем быстро перейти от поиска к оформлению заказа.',
    },
];

function formatDate(value: string) {
    return new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(value));
}

function SectionTitle({ title, href, linkLabel }: { title: string; href?: string; linkLabel?: string }) {
    return (
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-[28px] font-semibold text-[var(--ink)]">
                {href ? <Link href={href} className="text-inherit hover:underline">{title}</Link> : title}
            </h2>
            {href && linkLabel && (
                <Link href={href} className="inline-flex items-center gap-1.5 font-medium">
                    {linkLabel}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
            )}
        </div>
    );
}

export default async function Home() {
    let categories: CategoryItem[] = [];
    let brands: BrandItem[] = [];
    let news: NewsItem[] = [];
    const user = await getUserFromCookie();
    const canManageNews = isAdministrator(user);

    try {
        categories = (await fetchRootCategories()).slice(0, 6);
    } catch (error) {
        console.error('Failed to load categories for home page', error);
    }

    try {
        brands = (await fetchAllBrands())
            .filter((brand) => brand.isActive)
            .slice(0, 8);
    } catch (error) {
        console.error('Failed to load brands for home page', error);
    }

    try {
        news = (await fetchNews()).slice(0, 9);
    } catch (error) {
        console.error('Failed to load news for home page', error);
    }

    const [leadNews, ...feed] = news;
    const leadSummary = leadNews?.content.trim().split(/\r?\n/, 1)[0];

    return (
        <div>
            {/* О компании */}
            <section
                aria-label="О компании"
                className="grid gap-6 border-b border-[var(--line)] px-4 py-9 sm:px-7 lg:grid-cols-2 lg:items-center lg:gap-10"
            >
                <div className="flex min-w-0 flex-col gap-3">
                    <h1 className="m-0 text-[clamp(17px,4.4vw,28px)] font-bold uppercase leading-[1.12] tracking-[0.02em] text-[var(--primary-blue)]">
                        <span className="block sm:whitespace-nowrap">Торгово-промышленное</span>
                        <span className="block">агентство</span>
                    </h1>
                    <span className="text-[13px] font-medium uppercase tracking-[0.08em] text-[var(--muted)]">
                        В интересах бизнеса, во благо человечества
                    </span>
                </div>

                <p lang="ru" className="m-0 max-w-[460px] border-l-[3px] border-[var(--gold)] py-1 pl-5 sm:text-justify sm:hyphens-auto text-[17px] leading-relaxed text-[#26303E]">
                    Комплексное обеспечение предприятий на территории Российской Федерации и экспорт продукции на мировой рынок.
                </p>
            </section>

            <section className={`mx-auto box-content max-w-[1100px] px-4 pb-6 pt-10 sm:px-7 ${feed.length > 0 ? 'xl:max-w-none' : ''}`}>
                <SectionTitle title="Новости и обновления" />
                {leadNews ? (
                    <div className={feed.length > 0 ? 'xl:grid xl:grid-cols-[minmax(0,1fr)_18rem] xl:items-start xl:gap-8' : undefined}>
                        <article className="flex w-full flex-col items-start gap-4 sm:gap-5">
                            <header className="flex w-full flex-col gap-2">
                                <time dateTime={leadNews.createdAt} className="font-mono text-xs text-[var(--muted)]">
                                    {formatDate(leadNews.createdAt)}
                                </time>
                                <h3 className="text-lg font-semibold leading-snug text-[var(--ink)] [overflow-wrap:anywhere] sm:text-[23px]">
                                    <Link href={`/news/${leadNews.id}`} className="text-inherit hover:underline">
                                        {leadNews.title}
                                    </Link>
                                </h3>
                            </header>
                            <Link
                                href={`/news/${leadNews.id}`}
                                aria-label={leadNews.title}
                                className="relative block aspect-video w-full overflow-hidden rounded-lg bg-[var(--surface)]"
                            >
                                {leadNews.imageUrl ? (
                                    <Image
                                        src={leadNews.imageUrl}
                                        alt=""
                                        fill
                                        className="object-cover"
                                        sizes={feed.length > 0
                                            ? '(min-width: 1540px) 1064px, (min-width: 1280px) 70vw, (min-width: 1230px) 1100px, 90vw'
                                            : '(min-width: 1230px) 1100px, 90vw'}
                                        preload
                                    />
                                ) : (
                                    <span className="flex h-full items-center justify-center text-[var(--muted)]">
                                        <ImageIcon className="h-8 w-8" aria-hidden="true" />
                                    </span>
                                )}
                            </Link>
                            {leadSummary && (
                                <p className="line-clamp-5 max-w-prose leading-relaxed [overflow-wrap:anywhere] sm:line-clamp-3">
                                    {leadSummary}
                                </p>
                            )}
                            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                                <NewsButton url={leadNews.buttonUrl} text={leadNews.buttonText} />
                                <Link href={`/news/${leadNews.id}`} className="py-2 text-sm font-medium hover:underline">
                                    Читать новость
                                </Link>
                            </div>
                        </article>

                        <NewsFeedSlider
                            items={feed.map((item) => ({
                                id: item.id,
                                title: item.title,
                                imageUrl: item.imageUrl,
                                date: formatDate(item.createdAt),
                            }))}
                        />
                    </div>
                ) : (
                    <div className="rounded-md border border-dashed border-[#C9D0D8] p-8 text-sm text-[var(--muted)]">
                        Новости ещё не добавлены.
                        {canManageNews && (
                            <>
                                {' '}
                                <Link href="/admin" className="font-semibold">
                                    Добавить в админ-панели
                                </Link>
                            </>
                        )}
                    </div>
                )}
            </section>

            {/* Каталог */}
            <section className="px-4 pb-6 pt-6 sm:px-7 sm:pt-8">
                <SectionTitle title="Каталог" href="/catalog" linkLabel="Все категории" />
                {categories.length > 0 ? (
                    <CategoryOverviewGrid items={categories} />
                ) : (
                    <div className="rounded-md border border-dashed border-[#C9D0D8] p-6 text-sm text-[var(--muted)]">
                        Категории появятся здесь, как только API вернёт данные.
                    </div>
                )}
            </section>

            {/* Производители */}
            {brands.length > 0 && (
                <section id="manufacturers" className="px-4 py-10 sm:px-7">
                    <SectionTitle title="Производители" href="/brands" linkLabel="Все производители" />
                    <BrandGrid brands={brands} />
                </section>
            )}

            {/* Преимущества */}
            <section className="mt-4 border-y border-[var(--line)] bg-[var(--surface)]">
                <div className="grid gap-8 px-4 py-12 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))] sm:px-7">
                    {advantages.map(({ icon: Icon, title, description }) => (
                        <div key={title} className="flex flex-col gap-2.5">
                            <Icon className="h-7 w-7 text-[var(--primary-blue)]" strokeWidth={1.8} aria-hidden="true" />
                            <h3 className="text-lg font-semibold">{title}</h3>
                            <p className="m-0 leading-relaxed text-[#3D4757]">{description}</p>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    );
}
