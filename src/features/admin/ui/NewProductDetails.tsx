import { useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ClipboardPaste, FileText, ImageOff, ImagePlus, ListChecks, Plus, Trash2, Upload } from 'lucide-react';
import { api } from '@/shared/api/axios';
import { Btn, Field, areaClass, fieldClass } from './kit';
import { characteristicTypeOptions, descriptionTypeOptions, getErrorMessage } from './shared';
import { emptyDescription, emptySpec, filled, parseSpecs, photoError, specError, type Draft } from './newProduct';

type Props = {
    draft: Draft;
    change: (patch: Partial<Draft>) => void;
    uploading: boolean;
    onUploading: (busy: boolean) => void;
};

function RowControls({ index, count, label, move, remove }: {
    index: number;
    count: number;
    label: string;
    move: (offset: number) => void;
    remove: () => void;
}) {
    return (
        <div className="flex items-center gap-1">
            {count > 1 && <>
                <Btn variant="ghost" className="!w-9 !px-0" aria-label={`Выше — ${label}`} title="Выше" disabled={!index} onClick={() => move(-1)}>
                    <ArrowUp size={16} aria-hidden />
                </Btn>
                <Btn variant="ghost" className="!w-9 !px-0" aria-label={`Ниже — ${label}`} title="Ниже" disabled={index === count - 1} onClick={() => move(1)}>
                    <ArrowDown size={16} aria-hidden />
                </Btn>
            </>}
            <Btn variant="ghost" className="!w-9 !px-0 hover:!text-red-700" aria-label={`Удалить — ${label}`} title="Удалить" onClick={remove}>
                <Trash2 size={16} aria-hidden />
            </Btn>
        </div>
    );
}

function reorder<T>(rows: T[], from: number, to: number) {
    const next = [...rows];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
}

function edited<T>(rows: T[], index: number, patch: Partial<T>) {
    return rows.map((row, i) => i === index ? { ...row, ...patch } : row);
}

function Detail({ title, icon, count, children }: { title: string; icon: ReactNode; count: number; children: ReactNode }) {
    return (
        <details className="group min-w-0 border-t border-[var(--line)]">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-3 text-[15px] font-medium hover:bg-[var(--surface)] focus-visible:-outline-offset-2 sm:px-5 [&::-webkit-details-marker]:hidden">
                {icon}{title}
                {!!count && <span className="rounded bg-[#EAF0F8] px-2 py-0.5 text-xs text-[var(--primary-blue)]">{count}</span>}
                <ChevronDown size={17} aria-hidden className="ml-auto shrink-0 text-[var(--muted)] group-open:rotate-180" />
            </summary>
            <div className="space-y-4 px-3 pb-5 sm:px-5">{children}</div>
        </details>
    );
}

export function ProductPhoto({ url, alt, compact = false }: { url: string; alt: string; compact?: boolean }) {
    const [failedUrl, setFailedUrl] = useState('');
    if (failedUrl === url) {
        return (
            <div className="grid justify-items-center gap-2 px-1 text-center text-xs text-red-800" role="status">
                <ImageOff size={20} aria-hidden />
                <span className={compact ? 'sr-only' : undefined}>Не удалось показать фото. Проверьте ссылку.</span>
            </div>
        );
    }
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alt} referrerPolicy="no-referrer" onError={() => setFailedUrl(url)}
            className={compact ? 'size-full min-h-0 object-contain' : 'h-28 w-full object-contain'} />
    );
}

function Photos({ draft, change, uploading, onUploading }: Props) {
    const input = useRef<HTMLInputElement>(null);
    const [uploadError, setUploadError] = useState('');
    const { photos, photoUrl } = draft;
    const urlError = photoError(photoUrl, photos);

    async function upload(files: File[]) {
        if (uploading || !files.length) return;
        onUploading(true);
        setUploadError('');
        const next = [...photos];
        const errors: string[] = [];
        for (const file of files) {
            if (!file.type.startsWith('image/') || !/\.(jpe?g|png|webp|gif)$/i.test(file.name) || !file.size || file.size > 10 * 1024 * 1024) {
                errors.push(`Проверьте размер и формат файла «${file.name}».`);
                continue;
            }
            try {
                const data = new FormData();
                data.append('file', file);
                const result = await api.post<{ url: string }>('uploads/images', data);
                if (!result.data.url || photoError(result.data.url, next)) errors.push(`Не удалось добавить «${file.name}».`);
                else next.push(result.data.url);
            } catch (error) {
                errors.push(`Не удалось загрузить «${file.name}». ${getErrorMessage(error)}`);
            }
        }
        change({ photos: next });
        setUploadError(errors.join(' '));
        onUploading(false);
    }

    function addLink() {
        if (urlError || !photoUrl.trim() || uploading) return;
        change({ photos: [...photos, photoUrl.trim()], photoUrl: '' });
    }

    return (
        <Detail title="Фотографии" icon={<ImagePlus size={19} aria-hidden />} count={photos.length}>
            <fieldset disabled={uploading} className="min-w-0 space-y-3">
                {!!photos.length && (
                    <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(150px,100%),1fr))]">
                        {photos.map((url, index) => (
                            <div key={url} className="flex flex-col items-center gap-1 rounded border border-[var(--line)] p-2">
                                <ProductPhoto url={url} alt={`Фото ${index + 1}`} />
                                {index === 0 ? <span className="py-2 text-sm font-medium text-[var(--primary-blue)]">Главное фото</span> : (
                                    <Btn variant="ghost" className="!text-[var(--blue-accent)]" onClick={() => change({ photos: reorder(photos, index, 0) })}>Сделать главным</Btn>
                                )}
                                <RowControls index={index} count={photos.length} label={`фото ${index + 1}`}
                                    remove={() => change({ photos: photos.filter((_, i) => i !== index) })}
                                    move={(offset) => change({ photos: reorder(photos, index, index + offset) })} />
                            </div>
                        ))}
                    </div>
                )}
                <div className="flex flex-wrap items-center gap-3 rounded border border-dashed border-[#A9B6C7] bg-[var(--surface)] p-3">
                    <input type="file" multiple ref={input} accept="image/jpeg,image/png,image/webp,image/gif" className="hidden"
                        onChange={(event) => {
                            const files = Array.from(event.target.files ?? []);
                            event.target.value = '';
                            void upload(files);
                        }} />
                    <Btn onClick={() => input.current?.click()} loading={uploading}>
                        {!uploading && <Upload size={15} aria-hidden />} {uploading ? 'Загрузка…' : 'Выбрать файлы'}
                    </Btn>
                    <span className="text-[13px] text-[var(--muted)]">JPG, PNG, WEBP или GIF, до 10 МБ каждый. Первое фото будет главным.</span>
                </div>
                {uploadError && <p role="alert" className="text-sm text-red-800 [overflow-wrap:anywhere]">{uploadError}</p>}
                <label htmlFor="photo" className="mb-1.5 block text-[13px] font-medium">Или добавьте фото по ссылке</label>
                <div className="flex flex-wrap gap-2">
                    <input id="photo" type="url" className={`${fieldClass} min-w-0 flex-[1_1_160px]`} placeholder="https://…" value={photoUrl}
                        aria-invalid={Boolean(urlError)} aria-describedby={urlError ? 'photo-error' : undefined}
                        onChange={(event) => change({ photoUrl: event.target.value })}
                        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addLink(); } }} />
                    <Btn onClick={addLink} disabled={!!urlError || !photoUrl.trim()}>Добавить</Btn>
                </div>
                {urlError && <p id="photo-error" className="text-sm text-red-800">{urlError}</p>}
            </fieldset>
        </Detail>
    );
}

export function NewProductDetails(props: Props) {
    const { draft: { descriptions, specs, paste }, change } = props;

    return (
        <section className="min-w-0 rounded-lg border border-[var(--line)] bg-white">
            <div className="flex flex-wrap items-baseline gap-x-3 px-3 py-4 sm:px-5">
                <h2 className="text-lg font-semibold">Дополнительно</h2>
                <span className="text-[13px] text-[var(--muted)]">Можно заполнить позже</span>
            </div>
            <Photos {...props} />
            <Detail title="Описание" icon={<FileText size={19} aria-hidden />} count={descriptions.filter((row) => row.content.trim()).length}>
                {descriptions.map((row, index) => (
                    <div key={index} className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <select className={`${fieldClass} min-w-0 !w-auto max-w-full`} aria-label={`Тип описания ${index + 1}`}
                                value={row.type} onChange={(event) => change({ descriptions: edited(descriptions, index, { type: Number(event.target.value) }) })}>
                                {descriptionTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                            </select>
                            <RowControls index={index} count={descriptions.length} label={`описание ${index + 1}`}
                                remove={() => change({ descriptions: descriptions.filter((_, i) => i !== index) })}
                                move={(offset) => change({ descriptions: reorder(descriptions, index, index + offset) })} />
                        </div>
                        <textarea aria-label={`Текст описания ${index + 1}`} rows={4} value={row.content} placeholder="Расскажите о назначении, особенностях и комплектации товара"
                            className={areaClass} onChange={(event) => change({ descriptions: edited(descriptions, index, { content: event.target.value }) })} />
                    </div>
                ))}
                <Btn onClick={() => change({ descriptions: [...descriptions, emptyDescription] })}><Plus size={16} aria-hidden />Добавить описание</Btn>
            </Detail>
            <Detail title="Характеристики" icon={<ListChecks size={19} aria-hidden />} count={specs.filter(filled).length}>
                {specs.map((row, index) => {
                    const error = specError(row);
                    const update = (patch: Partial<typeof row>) => change({ specs: edited(specs, index, patch) });
                    return (
                        <div key={index} className="space-y-2 rounded-md border border-[var(--line)] bg-[#FAFBFC] p-3">
                            <div className="flex flex-wrap items-center justify-between gap-1">
                                <span className="text-[13px] font-semibold text-[var(--muted)]">Параметр {index + 1}</span>
                                <RowControls index={index} count={specs.length} label={`характеристику ${index + 1}`}
                                    remove={() => change({ specs: specs.filter((_, i) => i !== index) })}
                                    move={(offset) => change({ specs: reorder(specs, index, index + offset) })} />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.4fr_1.2fr_0.8fr_1fr]">
                                <Field label="Название">
                                    <input id={`spec-${index}`} value={row.name} className={`${fieldClass} min-w-0`} placeholder="Мощность"
                                        aria-describedby={error ? `spec-error-${index}` : undefined} onChange={(event) => update({ name: event.target.value })} />
                                </Field>
                                <Field label="Значение">
                                    <input value={row.value} className={`${fieldClass} min-w-0`} placeholder="1,5" onChange={(event) => update({ value: event.target.value })} />
                                </Field>
                                <Field label="Единица">
                                    <input value={row.unit ?? ''} className={`${fieldClass} min-w-0`} placeholder="кВт" onChange={(event) => update({ unit: event.target.value })} />
                                </Field>
                                <Field label="Тип">
                                    <select value={row.type} className={`${fieldClass} min-w-0`} onChange={(event) => update({ type: Number(event.target.value) })}>
                                        {characteristicTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                                    </select>
                                </Field>
                            </div>
                            {error && <p id={`spec-error-${index}`} className="text-sm text-red-800">{error}</p>}
                        </div>
                    );
                })}
                <Btn onClick={() => change({ specs: [...specs, emptySpec] })}><Plus size={16} aria-hidden />Добавить строку</Btn>
                <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm font-medium" htmlFor="paste"><ClipboardPaste size={16} aria-hidden />Вставить из Excel или текста</label>
                    <p className="text-[13px] text-[var(--muted)]">Скопируйте столбцы с названием, значением и единицей измерения. Третий столбец необязателен. В тексте отделяйте значение двоеточием.</p>
                    <textarea id="paste" className={areaClass} rows={3} value={paste} onChange={(event) => change({ paste: event.target.value })}
                        placeholder={'Мощность: 1,5 кВт\nВес: 8,5 кг'} />
                    {paste.trim() && <Btn onClick={() => change({ specs: [...specs.filter(filled), ...parseSpecs(paste)], paste: '' })}>
                        Добавить в таблицу ({parseSpecs(paste).length})
                    </Btn>}
                </div>
            </Detail>
        </section>
    );
}
