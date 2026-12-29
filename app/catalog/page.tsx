import { CategoryOverviewGrid } from '@/entities/category/ui/CategoryOverviewGrid';
import { fetchRootCategories } from '@/shared/api/services/categories';

export const revalidate = 300;

export default async function CatalogRootPage() {
    const categories = await fetchRootCategories();

    return (
        <section className="px-4 pb-16 pt-7 sm:px-7">
            <h1 className="m-0 mb-8 text-[32px] font-semibold">Каталог</h1>
            {categories.length > 0 ? (
                <CategoryOverviewGrid items={categories} />
            ) : (
                <p className="text-[var(--muted)]">Категории пока не загружены.</p>
            )}
        </section>
    );
}
