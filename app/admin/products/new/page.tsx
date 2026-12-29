import { redirect } from 'next/navigation';
import { getUserFromCookie } from '@/shared/server/auth';
import { canAccessAdminPanel, isAdministrator } from '@/shared/lib/access';
import { NewProductForm } from '@/features/admin/ui/NewProductForm';

export const metadata = { title: 'Новый товар' };

function readId(value: string | string[] | undefined) {
    return typeof value === 'string' && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value)
        ? value.toLowerCase() : undefined;
}

export default async function NewProductPage({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const user = await getUserFromCookie();
    if (!user) redirect('/auth/login');
    if (!canAccessAdminPanel(user)) redirect('/');

    const params = await searchParams;
    return (
        <NewProductForm
            allowedBrandIds={isAdministrator(user) ? null : user.brandIds ?? []}
            initialBrandId={readId(params.brandId)}
            initialCategoryId={readId(params.categoryId)}
            templateId={readId(params.templateId)}
        />
    );
}
