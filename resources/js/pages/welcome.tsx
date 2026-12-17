import { Head, Link, usePage } from '@inertiajs/react';
import { dashboard, login, register } from '@/routes';
export default function Welcome() {
    const { auth } = usePage().props;
    return (
        <div className="flex min-h-svh flex-col">
            <Head title="Elcomware" />
            <header className="flex items-center justify-between px-[6vw] py-5">
                <div className="flex items-center gap-2 font-bold tracking-wide">
                    <img src="/mark.svg" alt="" width="51" />
                    ELCOMWARE
                </div>
                <Link
                    className="rounded-md border border-current px-4 py-2 text-sm font-semibold"
                    href={auth.user ? dashboard() : login()}
                >
                    {auth.user ? 'Workspace' : 'Sign in'}
                </Link>
            </header>
            <main className="relative isolate grid flex-1 items-center overflow-hidden bg-[#12171b] px-[6vw] py-16 text-white">
                <video
                    className="absolute inset-0 -z-20 size-full object-cover motion-reduce:hidden"
                    autoPlay
                    muted
                    playsInline
                    loop
                    poster="/elcomware-film.webp"
                    aria-hidden="true"
                    src="/elcomware.mp4"
                />
                <div className="absolute inset-0 -z-10 bg-linear-to-r from-black/90 via-black/65 to-black/30" />
                <div className="max-w-3xl">
                    <p className="mb-6 text-xs font-bold tracking-[.24em] text-[#efce88]">
                        ELCOMWARE WORKSPACE
                    </p>
                    <h1 className="text-5xl leading-[1.04] font-semibold tracking-[-.055em] sm:text-7xl">
                        Work should fit{' '}
                        <span className="text-[#efce88]">people.</span>
                    </h1>
                    <p className="my-7 max-w-xl text-lg leading-relaxed">
                        We build customised identities, software and physical
                        spaces that help people work better.
                    </p>
                    <Link
                        className="inline-block rounded-md bg-[#ebc477] px-5 py-3 font-semibold text-stone-950 shadow-inner"
                        href={auth.user ? dashboard() : register()}
                    >
                        {auth.user ? 'Open workspace' : 'Create an account'}
                    </Link>
                </div>
            </main>
            <footer className="flex justify-between px-[6vw] py-5 text-sm">
                <span>Elcomware</span>
                <span>Lomé, Togo</span>
            </footer>
        </div>
    );
}
