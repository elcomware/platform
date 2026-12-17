import { Head, router, usePage } from '@inertiajs/react';
import { EditorContent, useEditor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { BarChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { use, init } from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes';
import { store } from '@/routes/notes';
use([BarChart, GridComponent, TooltipComponent, SVGRenderer]);
type Props = {
    week: { day: string; count: number }[];
    notes: { id: number; content: JSONContent; created: string }[];
};
function plain(node: JSONContent): string {
    return (
        node.text ??
        node.content?.map(plain).join(node.type === 'paragraph' ? '' : ' ') ??
        ''
    );
}
export default function Dashboard({ week, notes }: Props) {
    const {
        auth: { user },
    } = usePage().props;
    const chart = useRef<HTMLDivElement>(null);
    const [busy, setBusy] = useState(false);
    const [error, report] = useState('');
    const editor = useEditor({
        extensions: [StarterKit.configure({ link: false })],
        immediatelyRender: false,
        editorProps: {
            attributes: { 'aria-label': 'Private note', role: 'textbox' },
        },
    });
    useEffect(() => {
        const element = chart.current!;
        const graph = init(element, undefined, { renderer: 'svg' });
        graph.setOption({
            grid: { left: 30, right: 14, top: 12, bottom: 35 },
            tooltip: { trigger: 'axis' },
            xAxis: {
                type: 'category',
                data: week.map((w) =>
                    new Date(w.day + 'T12:00:00Z').toLocaleDateString(
                        user.locale,
                        { weekday: 'short', timeZone: 'UTC' },
                    ),
                ),
            },
            yAxis: { type: 'value', minInterval: 1 },
            series: [
                {
                    type: 'bar',
                    data: week.map((w) => w.count),
                    itemStyle: { color: '#bd9146', borderRadius: [4, 4, 0, 0] },
                    barMaxWidth: 34,
                },
            ],
        });
        const watcher = new ResizeObserver(() => graph.resize());
        watcher.observe(element);
        return () => {
            watcher.disconnect();
            graph.dispose();
        };
    }, [week, user.locale]);
    useEffect(() => {
        if (!import.meta.env.VITE_REVERB_APP_KEY) return;
        let stopped = false;
        let release = () => {};
        void import('@/workspace-live').then(({ watch }) => {
            if (!stopped)
                release = watch(user.id, () =>
                    router.reload({ only: ['week', 'notes'] }),
                );
        });
        return () => {
            stopped = true;
            release();
        };
    }, [user.id]);
    function save() {
        if (!editor || editor.isEmpty || busy) return;
        setBusy(true);
        report('');
        editor.setEditable(false);
        router.post(
            store.url(),
            { content: editor.getJSON() },
            {
                preserveScroll: true,
                onSuccess: () => {
                    editor.commands.clearContent();
                },
                onError: (errors) =>
                    report(errors.content || 'Check the note and try again.'),
                onFinish: () => {
                    setBusy(false);
                    editor.setEditable(true);
                },
            },
        );
    }
    return (
        <>
            <Head title="Dashboard" />
            <main className="mx-auto grid w-full max-w-6xl gap-5 p-5 md:p-8">
                <header>
                    <p className="text-xs font-semibold tracking-widest text-primary uppercase">
                        Personal workspace
                    </p>
                    <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                        Welcome, {user.name}
                    </h1>
                </header>
                <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
                    <section className="ew-panel grid gap-3">
                        <h2 className="font-semibold">Private notebook</h2>
                        <div className="flex gap-1">
                            <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                    editor?.chain().focus().toggleBold().run()
                                }
                            >
                                Bold
                            </Button>
                            <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                    editor?.chain().focus().toggleItalic().run()
                                }
                            >
                                Italic
                            </Button>
                            <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                    editor
                                        ?.chain()
                                        .focus()
                                        .toggleBulletList()
                                        .run()
                                }
                            >
                                List
                            </Button>
                        </div>
                        <EditorContent editor={editor} />
                        {error && <p role="alert">{error}</p>}
                        <Button
                            className="justify-self-end"
                            disabled={busy}
                            onClick={save}
                        >
                            Save note
                        </Button>
                    </section>
                    <section className="ew-panel min-w-0">
                        <h2 className="font-semibold">Notes this week</h2>
                        <p className="my-3 text-3xl font-semibold">
                            {week.reduce((n, d) => n + d.count, 0)}{' '}
                            <span className="text-sm font-normal">
                                in the last seven days
                            </span>
                        </p>
                        <div
                            ref={chart}
                            className="h-48"
                            role="img"
                            aria-label={week
                                .map((d) => d.day + ' ' + d.count)
                                .join(', ')}
                        />
                    </section>
                </div>
                <section className="ew-panel">
                    <h2 className="mb-3 font-semibold">Recent notes</h2>
                    {!notes.length && (
                        <p className="text-muted-foreground">
                            Your first saved note will appear here.
                        </p>
                    )}
                    {notes.map((n) => (
                        <article key={n.id} className="border-t py-3">
                            <time className="text-xs text-muted-foreground">
                                {new Date(n.created).toLocaleString(
                                    user.locale,
                                    { timeZone: user.timezone },
                                )}
                            </time>
                            <p className="wrap-anywhere">{plain(n.content)}</p>
                        </article>
                    ))}
                </section>
            </main>
        </>
    );
}
Dashboard.layout = { breadcrumbs: [{ title: 'Dashboard', href: dashboard() }] };
