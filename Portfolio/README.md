# Aditya Constructions – portfolio website

Public portfolio site built with React, Vite, React Router and Tailwind CSS.

## Run it

```bash
npm install
npm run dev      # local site at http://localhost:5173
npm run build    # production build in dist/
npm run lint
```

## Where things live

| Folder | What it holds |
| --- | --- |
| `src/data/` | All text content: company details, services, projects, team, navigation. Edit here to change wording. |
| `src/assets/images/` | Photos. Project photos go in `projects/<project-id>/01.jpg, 02.jpg …` and appear automatically. |
| `src/styles/index.css` | Tailwind entry: brand colours, fonts and the few shared utilities (`container-site`, `section-y`, `eyebrow`). |
| `src/components/` | Reusable pieces: Header, Navbar, Footer, Button, SectionTitle, ProjectCard, ProjectGallery … |
| `src/sections/` | Page sections. `home/` holds the five home page sections in order. |
| `src/pages/` | One file per route: Home, About Us, Our Work, Project Details, Our Team, Contact, 404. |
| `src/layouts/` | `MainLayout` wraps every page with the header and footer. |
| `src/utils/` | Small helpers (image lookup, link formatting, page titles). |

## Common edits

- **Add a project:** add an entry to `src/data/projects.js` and a folder of photos under `src/assets/images/projects/<id>/`. Set `featured: true` to show it on the home page (keep three featured).
- **Add a team member:** add an entry to `src/data/team.js`. Add `photo` (an imported image) to replace the monogram.
- **Change colours or fonts:** edit the `@theme` block in `src/styles/index.css`.

`vite.config.zip` is the previous version of the site, kept for reference only.
