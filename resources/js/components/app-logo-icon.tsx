import type { SVGAttributes } from 'react';
export default function AppLogoIcon({ className }: SVGAttributes<SVGElement>) {
    return (
        <svg className={className} viewBox="0 0 80 48" aria-hidden="true">
            <image href="/mark.svg" width="80" height="48" />
        </svg>
    );
}
