import { Head, Link } from '@inertiajs/react';
import { ChevronRight, FolderLock, Library } from 'lucide-react';
import { index, show } from '@/routes/media';

type Props = { libraries: { id: number; title: string }[] };

export default function Libraries({ libraries }: Props) {
    return (
        <>
            <Head title="Media libraries" />
            <main className="mx-auto grid w-full max-w-5xl gap-5 p-5 md:p-8">
                <h1 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
                    <Library aria-hidden className="text-primary" />
                    Media libraries
                </h1>
                {libraries.length ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                        {libraries.map((library) => (
                            <Link
                                key={library.id}
                                href={show({ library })}
                                className="ew-panel flex items-center gap-4 hover:border-primary"
                            >
                                <FolderLock
                                    aria-hidden
                                    className="size-8 shrink-0 text-primary"
                                />
                                <span className="grid flex-1 gap-1">
                                    <strong className="font-semibold wrap-anywhere">
                                        {library.title}
                                    </strong>
                                    <span className="text-sm text-muted-foreground">
                                        Private folders
                                    </span>
                                </span>
                                <ChevronRight aria-hidden />
                            </Link>
                        ))}
                    </div>
                ) : (
                    <section className="ew-panel">
                        <h2 className="font-semibold">No libraries assigned</h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Ask your workspace administrator for access to a
                            media library.
                        </p>
                    </section>
                )}
            </main>
        </>
    );
}
Libraries.layout = { breadcrumbs: [{ title: 'Media', href: index() }] };
