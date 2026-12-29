import { redirect } from 'next/navigation';
import { getUserFromCookie } from '@/shared/server/auth';
import { canAccessAdminPanel } from '@/shared/lib/access';
import { AdminPageClient } from '@/features/admin/ui/AdminPageClient';

export const metadata = {
	title: 'Админ-панель',
};

export default async function AdminPage({ searchParams }: {
	searchParams: Promise<{ tab?: string; productId?: string }>;
}) {
	const user = await getUserFromCookie();

	if (!user) {
		redirect('/auth/login');
	}

	if (!canAccessAdminPanel(user)) {
		redirect('/');
	}

	const { tab, productId } = await searchParams;
	const initialProductId = tab === 'products' && typeof productId === 'string' &&
		/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(productId) ? productId : undefined;
	return <AdminPageClient user={user} initialTab={tab} initialProductId={initialProductId} />;
}
