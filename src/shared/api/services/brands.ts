// src/shared/api/services/brands.ts
import { api } from '@/shared/api/axios';

export type BrandItem = {
    id: string;
    name: string;
    description: string | null;
    logoUrl: string | null;
    countryOfOrigin: string | null;
    isActive: boolean;
};

export type BrandsResponse = {
    items: BrandItem[];
    totalCount: number;
    page: number;
    pageSize: number;
};

export async function fetchAllBrands(): Promise<BrandItem[]> {
    const fetchPage = async (page: number) => {
        const { data } = await api.get<BrandsResponse>('brands', { params: { Page: page, PageSize: 100 } });
        return data;
    };

    const firstPage = await fetchPage(1);
    const pageCount = Math.ceil(firstPage.totalCount / firstPage.pageSize);
    if (!Number.isFinite(pageCount) || pageCount <= 1) return firstPage.items;

    const pages = await Promise.all(Array.from({ length: pageCount - 1 }, (_, index) => fetchPage(index + 2)));
    return firstPage.items.concat(pages.flatMap((page) => page.items));
}

export type MinMaxPrice = {
    minPrice: number;
    maxPrice: number;
};

export async function fetchPriceRange(categoryId?: string): Promise<MinMaxPrice> {
    const params: Record<string, string> = {};
    if (categoryId) params.categoryId = categoryId;
    const { data } = await api.get<MinMaxPrice>('products/price-range', {
        params,
    });
    return data;
}
