import { Head, Link } from '@inertiajs/react';
import { ArrowUpLeft, ChevronRight, Folder, FolderOpen } from 'lucide-react';
import { CreateFolderForm } from '@/modules/media/create-folder-form';
import { index, show } from '@/routes/media';

type Item = { id: number; name: string };
type Props = {
    library: { id: number; title: string };
    parent: (Item & { parent_id: number | null }) | null;
    folders: {
        data: Item[];
        total: number;
        current_page: number;
        last_page: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    canCreate: boolean;
};

export default function Browser({
    library,
    parent,
    folders,
    canCreate,
}: Props) {
    const title = parent?.name ?? library.title;
    const up = parent
        ? show({ library, folder: parent.parent_id ?? undefined })
        : index();
    return (
        <>
            <Head title={title} />
            <main className="mx-auto grid w-full max-w-5xl gap-5 p-5 md:p-8">
                <header className="grid gap-3">
                    <Link
                        href={up}
                        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:underline"
                    >
                        <ArrowUpLeft aria-hidden className="size-4" />
                        {parent ? 'Up one level' : 'All libraries'}
                    </Link>
                    <h1 className="flex items-center gap-3 text-2xl font-semibold tracking-tight wrap-anywhere">
                        <FolderOpen
                            aria-hidden
                            className="shrink-0 text-primary"
                        />
                        {title}
                    </h1>
                </header>
                <section className="ew-panel grid gap-5">
                    {canCreate && (
                        <CreateFolderForm
                            key={parent?.id ?? 'root'}
                            libraryId={library.id}
                            parentId={parent?.id ?? null}
                        />
                    )}
                    <div className="grid gap-2 border-t pt-4">
                        <h2 className="text-sm font-medium text-muted-foreground">
                            Folders ({folders.total})
                        </h2>
                        {!folders.total && (
                            <p className="py-6 text-center text-sm text-muted-foreground">
                                This folder is empty.
                            </p>
                        )}
                        <div className="grid gap-2 sm:grid-cols-2">
                            {folders.data.map((folder) => (
                                <Link
                                    key={folder.id}
                                    href={show({ library, folder: folder.id })}
                                    className="flex items-center gap-3 rounded-lg border bg-background p-3 text-sm font-medium hover:border-primary"
                                >
                                    <Folder
                                        aria-hidden
                                        className="size-5 shrink-0 fill-primary/15 text-primary"
                                    />
                                    <span className="flex-1 wrap-anywhere">
                                        {folder.name}
                                    </span>
                                    <ChevronRight
                                        aria-hidden
                                        className="size-4 shrink-0 text-muted-foreground"
                                    />
                                </Link>
                            ))}
                        </div>
                        {folders.last_page > 1 && (
                            <nav
                                aria-label="Folder pages"
                                className="flex justify-center gap-4 pt-4 text-sm"
                            >
                                {folders.prev_page_url && (
                                    <Link
                                        className="underline"
                                        href={folders.prev_page_url}
                                    >
                                        Previous
                                    </Link>
                                )}
                                Page {folders.current_page} of{' '}
                                {folders.last_page}
                                {folders.next_page_url && (
                                    <Link
                                        className="underline"
                                        href={folders.next_page_url}
                                    >
                                        Next
                                    </Link>
                                )}
                            </nav>
                        )}
                    </div>
                </section>
            </main>
        </>
    );
}
Browser.layout = { breadcrumbs: [{ title: 'Media', href: index() }] };
