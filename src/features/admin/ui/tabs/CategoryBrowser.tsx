import { useMemo, useState } from 'react';
import { ChevronRight, ExternalLink, FolderPlus, Pencil, Plus, Search } from 'lucide-react';
import type { Category } from '../../api';
import { Btn, BulkBar, DangerLink, Empty, Panel, PanelHeader, Pill, RowCheck, fieldClass } from '../kit';
import { useAdminPanel } from '../useAdminPanelState';

export type CategoryRow = Category & {
	parents: Category[];
	parentPath: string;
};

const PAGE_SIZE = 50;

type BrowserProps = {
	rows: CategoryRow[];
	expanded: Set<string>;
	onExpand: (ids: Set<string>) => void;
	onCreate: (parent?: CategoryRow) => void;
	onEdit?: (row: CategoryRow) => void;
	parentId?: string;
};

export function CategoryBrowser({ rows, expanded, onExpand, onCreate, onEdit, parentId }: BrowserProps) {
	const {
		admin, editingCategoryId, busyAction, selectedCategoryIds, setSelectedCategoryIds,
		toggleSelected, handleBulkCategories,
	} = useAdminPanel();
	const [query, setQuery] = useState('');
	const [status, setStatus] = useState('all');
	const [limit, setLimit] = useState(PAGE_SIZE);
	const needle = query.trim().toLowerCase();
	const filtering = Boolean(needle) || status !== 'all';
	const results = useMemo(() => rows.filter((row) => {
		if (status !== 'all' && row.isActive !== (status === 'active')) return false;
		return row.name.toLowerCase().includes(needle);
	}), [rows, status, needle]);
	const visible = filtering ? results.slice(0, limit) : rows.filter((row) => row.parents.every((p) => expanded.has(p.id)));
	const selected = new Set(selectedCategoryIds);
	const selectedCount = results.filter((row) => selected.has(row.id)).length;
	const allChecked = results.length > 0 && selectedCount === results.length;

	function toggleAll() {
		const next = new Set(selected);
		for (const { id } of results) {
			if (allChecked) next.delete(id);
			else next.add(id);
		}
		setSelectedCategoryIds([...next]);
	}

	function toggleBranch(id: string) {
		const next = new Set(expanded);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		onExpand(next);
	}

	return (
		<Panel className="min-w-0">
			<PanelHeader
				title="Категории"
				count={rows.length}
				actions={admin &&
					<Btn variant="primary" onClick={() => onCreate()}>
						<Plus size={16} aria-hidden />Новая категория
					</Btn>
				}
			/>
			<div className="space-y-2 px-3 py-3 sm:px-5">
				<div className="flex flex-col gap-2 sm:flex-row">
					<label className="relative min-w-0 flex-1">
						<Search size={16} className="pointer-events-none absolute left-3 top-2.5 text-[var(--muted)]" aria-hidden />
						<input
							type="search" className={`${fieldClass} pl-9`}
							aria-label="Поиск по всем категориям" placeholder="Поиск категорий"
							value={query} onChange={(event) => { setQuery(event.target.value); setLimit(PAGE_SIZE); }}
						/>
					</label>
					{admin && <select
						className={`${fieldClass} sm:w-auto`} aria-label="Статус категории" value={status}
						onChange={(event) => { setStatus(event.target.value); setLimit(PAGE_SIZE); }}
					>
						<option value="all">Все статусы</option>
						<option value="active">Активные</option>
						<option value="hidden">Скрытые</option>
					</select>}
				</div>
				<p className="text-[13px] leading-5 text-[var(--muted)]">
					{admin
						? 'Нажмите на название, чтобы изменить категорию, или на «+», чтобы добавить подкатегорию.'
						: 'Выберите раздел по названию или нажмите на папку с плюсом, чтобы добавить в него подкатегорию.'}
				</p>
			</div>

			{admin && <BulkBar count={selected.size} onClear={() => setSelectedCategoryIds([])}>
				<Btn onClick={() => void handleBulkCategories('activate')} loading={busyAction === 'bulk-categories-activate'}>Показать</Btn>
				<Btn onClick={() => void handleBulkCategories('deactivate')} loading={busyAction === 'bulk-categories-deactivate'}>Скрыть</Btn>
				{selectedCount < selected.size && (
					<span className="w-full text-xs text-[#944104]">Вне результатов поиска выбрано ещё {selected.size - selectedCount}</span>
				)}
			</BulkBar>}

			{admin && results.length > 0 && (
				<div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-[13px] sm:px-5">
					<label className="flex min-h-7 cursor-pointer items-center gap-2">
						<input
							type="checkbox" className="size-4 accent-[var(--primary-blue)]" checked={allChecked}
							ref={(node) => { if (node) node.indeterminate = selectedCount > 0 && !allChecked; }}
							onChange={toggleAll}
						/>
						<span aria-live="polite">{filtering ? 'Выбрать все найденные' : 'Выбрать всё дерево'} ({results.length})</span>
					</label>
					{filtering ? (
						<button type="button" className="min-h-7 text-[var(--blue-accent)] hover:underline" onClick={() => { setQuery(''); setStatus('all'); }}>
							Сбросить фильтры
						</button>
					) : expanded.size > 0 && (
						<button type="button" className="min-h-7 text-[var(--blue-accent)] hover:underline" onClick={() => onExpand(new Set())}>
							Свернуть всё
						</button>
					)}
				</div>
			)}

			{!results.length && (
				<Empty>
					{filtering ? (
						<>
							<p>Нет подходящих категорий.</p>
							<Btn className="mt-3" onClick={() => { setQuery(''); setStatus('all'); }}>Сбросить фильтры</Btn>
						</>
					) : 'Категорий пока нет. Создайте первую категорию.'}
				</Empty>
			)}
			<ul className="max-h-[60vh] overflow-y-auto sm:max-h-[68vh]">
				{visible.map((row) => {
					const open = expanded.has(row.id);
					const hasChildren = Boolean(row.children?.length);
					const editing = row.id === (admin ? editingCategoryId : parentId);
					const choosing = selected.has(row.id);
					return (
						<li key={row.id} className={`flex items-center gap-1 border-t border-[var(--line)] px-2 py-1.5 sm:px-4 ${editing || choosing ? 'bg-[#EEF3FA]' : 'hover:bg-[#F7F9FB]'}`}>
							{admin && <label className="grid min-h-9 w-6 shrink-0 cursor-pointer place-items-center">
								<RowCheck label={`Выбрать ${row.name}`} checked={choosing} onChange={() => toggleSelected(selectedCategoryIds, row.id, setSelectedCategoryIds)} />
							</label>}

							{!filtering && (
								<div className="shrink-0" style={{ paddingLeft: `min(${row.parents.length * 14}px, 5vw)` }}>
									{hasChildren ? (
										<button
											type="button" className="grid size-7 place-items-center rounded text-[var(--blue-accent)] hover:bg-[#DFE9F5]"
											aria-label={`${open ? 'Свернуть' : 'Развернуть'} ${row.name}`}
											aria-expanded={open} onClick={() => toggleBranch(row.id)}
										>
											<ChevronRight size={18} className={open ? 'rotate-90' : ''} aria-hidden />
										</button>
									) : <span className="block w-7" />}
								</div>
							)}

							<button
								type="button" onClick={() => onEdit ? onEdit(row) : onCreate(row)} aria-current={editing ? 'true' : undefined}
								aria-label={`${admin ? 'Изменить' : 'Выбрать раздел'} ${row.parentPath ? row.parentPath + ' / ' : ''}${row.name}`}
								className="group flex min-h-10 min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 py-1 text-left text-sm hover:text-[var(--blue-accent)]"
							>
								<span className="min-w-0 basis-full [overflow-wrap:anywhere] sm:flex-1">
									{filtering && row.parentPath && <span className="block text-xs text-[var(--muted)]">{row.parentPath}</span>}
									<span className={row.parents.length ? '' : 'font-medium'}>{row.name}</span>
									{row.externalUrl && <ExternalLink size={14} className="ml-1 inline text-[var(--blue-accent)]" aria-label="Внешняя ссылка" />}
									{hasChildren && <span className="ml-1 inline-block whitespace-nowrap text-xs text-[var(--muted)]">({row.children.length})</span>}
								</span>
								{row.isActive === undefined ? (
									<Pill tone="amber">Нет статуса</Pill>
								) : !row.isActive ? (
									<Pill>Скрыта</Pill>
								) : row.parents.some((parent) => !parent.isActive) ? (
									<Pill tone="amber">Раздел скрыт</Pill>
								) : <Pill tone="green">Активна</Pill>}
								{admin && <Pencil size={14} className="hidden text-[var(--muted)] group-hover:text-[var(--blue-accent)] sm:block" aria-hidden />}
							</button>

							<button
								type="button" className="grid size-9 shrink-0 place-items-center rounded text-[var(--blue-accent)] hover:bg-[#DFE9F5]"
								title={`Добавить подкатегорию в «${row.name}»`} aria-label={`Добавить подкатегорию в «${row.name}»`} onClick={() => onCreate(row)}
							>
								<FolderPlus size={18} aria-hidden />
							</button>
						</li>
					);
				})}
				{filtering && limit < results.length && (
					<li className="p-3 text-center"><Btn onClick={() => setLimit(limit + PAGE_SIZE)}>Показать ещё ({results.length - limit})</Btn></li>
				)}
			</ul>

			{admin && rows.length > 0 && (
				<details className="border-t border-[var(--line)] px-5 py-3 text-[13px] text-[var(--muted)]">
					<summary className="cursor-pointer">Удаление всего каталога категорий</summary>
					<p className="my-2">Удалятся все категории и их связи с товарами, включая скрытые и невыбранные категории.</p>
					<DangerLink onClick={() => void handleBulkCategories('delete-all')} loading={busyAction === 'bulk-categories-delete-all'}>
						Удалить все категории ({rows.length})
					</DangerLink>
				</details>
			)}
		</Panel>
	);
}
