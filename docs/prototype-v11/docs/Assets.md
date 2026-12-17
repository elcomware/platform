# Website asset register

The prototype includes its own website photographs, logo variations and fonts. Building the site does not require an external photo service or a font API key.

| Source in the repository | Use | Origin and limits |
| --- | --- | --- |
| `prototype/public/brand/elcomware.svg` and `elcomware-dark.svg` | Header, footer | Elcomware EW horizontal lockups from the brand system v2, outlined for consistent display. White and dark text respectively |
| `prototype/public/brand/mark.svg` and `favicon.svg` | Standalone EW mark and browser icon | Elcomware brand system v2 |
| `prototype/src/styles/brand.css`, `global.css` | Palette, contrast, typography and spacing | Midnight Obsidian, Titanium Silver and Antique Gold. The light theme uses a darker bronze for text |
| `prototype/public/fonts/` | Montserrat Bold, Inter Regular and Bold | Converted to WOFF2 from the supplied masters. Retain both SIL Open Font License files when redistributing |
| `prototype/src/components/Icon.astro` | Interface symbols | Inline path definitions, decorative beside text or inside named controls |
| `prototype/public/images/school-*.webp` | Homepage admissions example, identity, software and space | Generated illustration of a school reception desk with an application screen, printed letter and matching folder |
| `prototype/public/images/studio-*.webp` | Studio concept and method | Generated illustration of two designers studying plans |
| `prototype/public/images/identity-*.webp` | Identity, admissions and guide | Generated illustration of a materials and print study |
| `prototype/public/images/technology-*.webp` | Software, applications and guide | Generated illustration of a discussion at a laptop |
| `prototype/public/images/environment-*.webp` | Spaces, reception and guide | Generated illustration of a reception desk |

The graphite edition adds the owner-supplied monitor and guidelines references in `console.webp` and `kit.webp`. The wide studio image in `atelier.webp` is generated concept artwork. Manrope and Inter variable fonts and Newsreader italic are bundled from Fontsource with their individual licence files.

The generated scenes are illustrative. They do not document actual personnel, customers, locations or installed work. All projects use fictional briefs. Keep concept labels in place until a replacement case and its images have specific publication permission. Record evidence in private storage. Public access to this repository does not grant permission to use the Elcomware identity.

For new photographs export WebP at 640, 1024 and 1536 px wide in a 3:2 ratio. Supply alternative text for informative images. Decorative scenes repeat information in the adjacent copy and have empty alt text. Check mobile crops and fallbacks with images blocked.

The office also uses the bundled `lucide-react` package for interface icons. The original screenshots in [the design archive](review/README.md) predate the connected workflow. Keep unrelated social exports, staff signatures, personal contact data and authoring archives separate.

The resource library ships five original documents in English, French and Arabic. The files in `prototype/public/downloads/` include a letterhead guide, two Word templates, a workflow map with 21 fields and a launch checklist with 23 fields. Each fillable A4 PDF has a matching JPEG preview. Follow the same language and file naming scheme in `src/site/resources.ts` when adding a built-in resource. Test saved entries and print output in the intended PDF reader, particularly for right-to-left input.
