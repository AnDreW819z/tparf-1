import { BrandGrid } from '@/entities/brand/ui/BrandGrid';
import { fetchAllBrands } from '@/shared/api/services/brands';

export const metadata = { title: 'Производители' };
export const revalidate = 300;

export default async function BrandsPage() {
    const brands = (await fetchAllBrands())
        .filter((brand) => brand.isActive)
        .sort((a, b) => a.name.localeCompare(b.name, 'ru'));

    return (
        <section className="px-4 pb-16 pt-7 sm:px-7">
            <h1 className="mb-6 text-[32px] font-semibold">Производители</h1>
            {brands.length ? (
                <BrandGrid brands={brands} />
            ) : (
                <p className="text-[var(--muted)]">Производители пока не добавлены.</p>
            )}
        </section>
    );
}
