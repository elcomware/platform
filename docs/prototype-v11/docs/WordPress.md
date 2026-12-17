# WordPress handoff · E18–E27

This is a proposed conversion specification for Sprints 5–6. The [review record](Design-Review.md) identifies the working direction and the decisions still open.

## Ownership

- The prototype supplies the approved layout, copy, image references, routes and interaction states. Keep the approved build reproducible from its Git revision.
- The future block theme in `wordpress/theme/elcomware/` owns visual presentation, patterns, styles and templates. Keep generated Astro pages out of WordPress core.
- The future plugin in `wordpress/plugin/elcomware-core/` owns records, metadata, capability checks, dynamic queries and the enquiry handler. Records must survive a theme change.
- Keep uploads, the database, recovery archives, hosting credentials and private enquiries outside the public repository.

## Component map

| Prototype area | WordPress destination | Editor controls and acceptance check |
| --- | --- | --- |
| EW marks, colours, type, spacing and buttons | Theme assets, local fonts and `theme.json` presets | Logo variants keep their proportions and remain legible in both themes |
| Header, navigation and footer | `parts/header.html`, `parts/footer.html`, Navigation blocks | Edit a menu for one language, verify the counterpart and keyboard traversal |
| Menu, language and theme controls | Accessible theme scripts and a translation provider | Switching language preserves the paired resource. Theme choice survives navigation |
| Selected hero and introductory sections | `templates/front-page.html` with Cover, Heading, Paragraph and Buttons in a pattern | Edit copy and media, preview long titles and supply a poster for motion |
| Service grid and details | Plugin type `ew_service`, archive and single templates, Query Loop | Stable service key, title, summary, problem, deliverables, handover and action |
| Work filters and studies | Plugin type `ew_project`, shared `ew_discipline` taxonomy, archive and single templates | Filter, reset, open and return. Show explicit concept labels on cards and detail pages |
| Company and process | Page template and ordered process pattern | Preserve Discover, Develop and Deploy in sequence. Edit responsibilities and handover |
| Sectors and product directory | Pages with repeatable linked sections and status labels | Keep Studiora and BookSmith marked in development pending release confirmation |
| Insights index, article and empty state | Posts, categories, `home.html`, `single.html`, Query Loop and Query No Results | Add a draft, preview and publish. Verify navigation and no-results text |
| Project brief | Dynamic `elcomware/brief` block and plugin handler | Retain language, service, project type, objective, timeframe, name, reply channel and contact detail. Budget and organisation are optional. Revalidate on the server |
| Privacy and missing pages | Editable privacy page and `templates/404.html` | Update the notice before collecting data. Provide recovery in the current locale |
| Concept hub and alternate homepages | Design archive only | Exclude internal review pages from the public CMS navigation and sitemap |

## Fields and migration checks

1. Keep stable source keys for translation pairs. Use `identity`, `technology` and `environment` as discipline keys. Pair `school`, `ngo` and `reception` with the correct discipline in both languages. Preserve the public paths or maintain a reviewed redirect map.
2. Use native titles, excerpts and featured images. Map structured body sections to block patterns. For work, include sector, challenge, approach, details, test and an explicit concept or approved-client classification. Store permission evidence separately in restricted storage.
3. Import to staging as drafts first. Re-run an import by locale and source key to prove it updates the intended record without duplicates. Preserve staff edits unless they authorise replacement.
4. Test editor permissions by changing copy, replacing an image, previewing, publishing and restoring a revision. Confirm that editor access cannot change site administration. Verify content remains intact after changing themes.
5. Re-run the two [buyer journeys](Journeys.md) and compare the approved screenshots. Check both language menus, alternate metadata, image alternatives and untranslated fallback. Use a test inbox and fictional briefs until the release owner authorises a live test.
