# Shared media management

**Status** — The [first working slice](../app/Modules/Media) implements private library browsing, nested folder creation and active owner checks. Run `php artisan media:demo your-email@example.com` for an existing verified local user, then open Media. Private profile photos remain separate. Shared file uploads, the picker and delegated access are planned after identity and access. The [dictionary](database/10-shared-media-library.md), [assets registry](database/01-access-and-governance.md#assets), [design SQL](database/proposed.sql) and [database checks](database/checks.sql) define the baseline.

## One library experience

Open **Media** from the workspace or **Choose media** inside a page, campaign, report, offer, message, HR record or project. Both use the same query and policy. Start the picker in the permitted folder for that record. A user who can insert a photo in a page may still lack permission to download the original or publish it.

- A compact top bar holds back, folder breadcrumbs, search, filter, list/grid and upload. Search by title, tag, type, size range, uploader, date, usage, license expiry and approval state. Server-side pagination, keyboard navigation and bulk results follow workspace conventions.
- The left tree groups libraries, nested folders, collections, recent uploads and trash. The main view supports folder creation, renaming, drag-and-drop with keyboard alternatives, ordering, multi-select and uploads with progress, pause, cancel and retry. Moving an item changes its filing location. Its URL and storage key remain independent from the folder name.
- The right inspector has Preview, Details, Accessibility, Versions, Usage, Permissions and History. Show effective rights and why they apply. Hide inaccessible record names and thumbnails. A blocked deletion can say “Used by a restricted record” without revealing the record.
- The phone layout uses a folder drawer, single-column results and a full-screen inspector. Keep Upload and Choose within thumb reach. Never require dragging for a move or reorder.
- Save a collection as a curated list of references. A collection cannot confer access. Tags are scoped to the organisation. Moving a folder must reject ancestry cycles and preview lost or newly inherited grants before confirmation.

## Filing and access

Use protected object storage. Give each organisation separate libraries for publishable brand materials, internal work, client deliverables, recruitment, personnel and finance. Restricted HR and finance roots stop inherited access. Folder visibility controls discovery. Permission to read the underlying business record is also required for a protected attachment.

| Principal | Suggested grants within assigned scope | Boundary |
|---|---|---|
| Organisation administrator | Create libraries, manage policies, inspect audit events | No automatic access to protected originals |
| Media steward | File, rename, tag, version, quarantine and restore | Purge and public release require separate authorization |
| CMS editor | List, preview, upload and attach approved items to drafts | Cannot publish or bypass consent |
| Publisher | Approve eligible site renditions and withdraw releases | Requires publication approval and current rights |
| Project manager | Organise project files, attach versions and issue controlled shares | Assigned projects only |
| Client reviewer | Preview or download a specific shared version | Valid portal grant and project match, no general library access |
| People or finance officer | Use files permitted by job function and record policy | No publication or cross-department reuse by default |
| Volunteer | Preview selected approved material | No download, move, share or administration by default |
| Anonymous applicant | Upload through a bounded submission only | Cannot list, preview or reuse existing objects |

**Policy order**

1. Resolve the active organisation and the target record on the server. Validate membership, role and unit scope. Portal access and one-purpose upload tickets use separate policies.
2. Reject a revoked, expired, quarantined, unscanned, trashed or incompatible item for ordinary consumption. Allow only the relevant remediation action to authorized stewards. A legal hold prevents destruction even for an administrator.
3. Collect active grants for the member, their teams, units and active roles. Walk from the file through its folder ancestors. Stop at the first inheritance boundary. A library grant applies at the root if inheritance reaches it. An explicit applicable denial wins. Missing permission means denied. Evaluate each action separately.
4. Require both the media capability and the destination model capability. Check every selected record on every request, including background jobs, thumbnails, signed downloads and bulk operations. Reauthorize at execution. For a move, require move permission at the source and filing permission at the destination.
5. Write the actor, target, outcome, time and request ID to media_events. Never log credentials, download tokens or file contents.

The proposed media_grants fields support list, preview, download, upload, edit, create_folder, move, attach, version, publish, share, trash, restore, purge and manage_access. A grant has one principal and one scope. Null folder and item mean library scope. Separate assignment roles from file ownership.

## Laravel relationships

~~~mermaid
erDiagram
  media_libraries ||--o{ media_folders : contains
  media_folders o|--o{ media_folders : nests
  media_folders ||--o{ media_items : files
  media_items ||--o{ media_versions : retains
  assets ||--o| media_versions : stores
  media_versions ||--o{ media_renditions : generates
  media_versions ||--o{ media_attachments : reused
  media_attachments ||--o{ media_publications : releases
  media_versions ||--o{ media_rights : licenses
  media_versions ||--o{ media_shares : shares
~~~

- An asset represents immutable bytes with disk, opaque object key, byte count, verified MIME type, SHA-256, scan state and uploader. Deduplication must stay inside an authorized security boundary. Never reveal a matching digest to another organisation.
- MediaItem belongs to a folder and retains versions. MediaVersion belongs to one item and points to one original asset. Derivatives, subtitles and consent evidence are separate assets. Create a draft item first, then its version, then assign current_version_id in the same transaction. A published page, signed contract or payslip pins an exact version.
- Implement a HasMedia trait with morphMany(MediaAttachment::class, 'mediable'). In MediaAttachment use morphTo() for the owning business record and belongsTo(MediaVersion::class, 'version_id'). Use Relation::enforceMorphMap with stable aliases from the SQL allowlist. Never accept a PHP class name from a request. A Laravel morph pair cannot enforce an arbitrary parent FK in PostgreSQL. Resolve the scoped parent, verify its policy, lock it during attachment and check for orphaned references on a schedule.
- Each collection key is a named position such as hero_video, portrait, gallery, cover, evidence or signed_copy. Filing rules define its default folder, allowed types, size, cardinality, approval requirement and version behavior. Multiple attachments preserve order. Only working drafts may follow the latest approved revision. Freeze the chosen version when publishing.
- The media_usage view covers 17 direct file pointers plus the attachment relation. Use it for dependency checks. During migration, backfill existing domain pointers into attachments and reconcile counts before removing any old columns. Exclude duplicate rows from usage counts during the transition. Version derivatives, rights evidence, holds, active shares, translations and public copies must also be checked separately before purge. Keep the private starter avatar endpoint until its transition is tested.

## Ingest, transform and release

| Class | Processing and safe default |
|---|---|
| JPEG, PNG, WebP, AVIF | Verify decoded pixels and limits, remove GPS metadata on public versions, make responsive variants, record focal point and localised alt text |
| SVG and design source files | Quarantine and sanitize or rasterize for preview. Never inline arbitrary active content |
| Video | Verify codec and duration, generate poster, smaller streams and captions. Respect reduced motion |
| Audio | Validate codec, generate preview and support transcripts |
| PDF and office documents | Scan, create isolated previews, disable active execution and restrict originals |
| Archives, fonts, CAD and other approved formats | Restrict by collection allowlist and licence. Default to private download only. Prevent unbounded unpacking |

1. Authorize an upload session and reserve quota. Issue a short-lived, narrowly scoped multipart URL. Enforce declared size and the actual received bytes. Expire abandoned sessions and clean up pending parts.
2. Complete uploads into a private quarantine prefix. Check signatures, MIME, checksum, dimensions and decompression limits. Queue a scanner. Fail closed on timeout and keep rejected objects unavailable.
3. Generate permitted derivatives in isolated workers. Use idempotent jobs keyed by version and preset. Publish status updates on private Reverb channels. Show pending and failed states in the UI.
4. Authorize draft insertion using the destination model and collection. Before public release require a publishable library, clean source and derivative, matching site and version, current licence, appropriate consents, accessibility metadata and approval. Release only the approved derivative to its public path. Do not expose the original object key.
5. On replacement, show usage and preserve previous versions. Never silently change an approved client delivery or public page. On withdrawal revoke shares, unpublish public copies and invalidate caches. On trash, respect active references and holds. Purge only after retention expiry, an independent approval and a final transaction-level reference check.

## Implementation backlog and acceptance

| Order | Deliverable | Acceptance test |
|---|---|---|
| M1 | Libraries, folders, quota, grants and policies | Another organisation cannot enumerate folders, preview a thumbnail or attach a guessed ID. Deny beats inherited allow |
| M2 | Resumable intake, scan pipeline and private storage | Interrupted uploads resume once. Spoofed formats, malicious files and expired tickets cannot become ready |
| M3 | Workspace library and reusable picker | A phone user can create folders, move an item and choose a file without a mouse. Restricted results stay hidden |
| M4 | Morph map, filing rules and usage index | One approved image serves a page and a proposal. Usage shows both and blocks premature deletion |
| M5 | Renditions, locale metadata, rights and CMS approval | A replacement stays in draft until approved. Expired consent prevents publication |
| M6 | Portal sharing, HR and finance | Expired, cross-project and over-limit links fail. A CMS editor cannot republish a payslip or CV |
| M7 | Audit, retention, restoration and operations | A hold blocks purge. Restoring a folder rechecks permissions. Scheduled jobs reconcile orphaned objects and quotas |

Current tests cover the owner-only folder workflow, invalid names, conflicting siblings, revoked access and isolation. The wider grants, processing, picker and lifecycle scenarios above remain planned.
