# Links between the apps

## How links behave

- **Relative by default.** A link from one app to another is relative (`manuscripts.html?text=…`), so the target is found in the same folder or on the same site: from local files, a web server or GitHub Pages. Links open in a new tab.
- **Switch for absolute links.** 18 apps (all that build links, listed in the `Links` section of their notes in `notes/app-docs/`) have a **Relative links** checkbox in the header, on by default. Off, links go to the apps on `https://neelsmith.github.io/hmt-apps/`, for example when only one app was saved on its own. The choice is remembered in the browser where the browser lets a page keep it (shared by apps on a web server; opened from files some browsers keep it per file). Header links (home, Docs) stay absolute. Code: `src/app-links.js`.
- **Dropped data sets travel with links.** If a release file was dropped on an app (or chosen with its file picker), a plain click on any app link, relative or absolute, opens the target with that release: the new tab keeps a link back to the tab that opened it and asks it for the release (`postMessage`; `src/release-share.js`). The release name shows in the header of each app (*Release: name*), and each app passes it on in turn.
- **No dropped data set: nothing changes.** Links open without an opener, and the target loads the default release as before.
- **Limits.** Middle-click, modifier-click and "open in a new tab" from the menu open the plain link, which loads the default release. The opening tab must stay open while the new tab loads. Only the release is passed, not the lemmatization files of `lemmatizedsearch`. Tested in Chromium; Firefox and Safari may restrict the link between local files.

## Diagram

The links the apps build to one another, as of 2026-12-01 (per-app detail is in the `Links` section of each note in `notes/app-docs/`). Each edge is labelled with the URL parameter the link uses; the target is `manuscripts.html`, `images.html` or `physical-text.html`, opened in a new tab.

Groups are those of `version.txt`. Only three are shown:

- **Facsimiles:** `manuscripts`, `text-image`.
- **Image browsing** (`// images` in `version.txt`): `images`.
- **Text browsing:** `physical-text`, `editorial`, `all-scholia`, `iliad-scholia-columns`, `abstract-text`.

The groups "text searching" (`propernamesearch`, `propernames`, `stringsearch`, `stringcounter`, `lemmatizedsearch`) and "editorial status" (`dse-check`, `coverage`, `commentary-check`, `dsecheck-paginated`, `dsecheck-books`, `dsecheck-viz`) are left out, with their links, as is the `hmt-mom` app, which opens `charusage`, `manuscripts`, `text-image` and `propernames` with `page` (see its note).

```mermaid
flowchart LR
  subgraph FAC["Facsimiles"]
    manuscripts["manuscripts"]
    isimage["text-image"]
  end
  subgraph IMG["Image browsing"]
    images["images"]
  end
  subgraph TXT["Text browsing"]
    phys["physical-text"]
    edit["editorial"]
    allsch["all-scholia"]
    cols["iliad-scholia-columns"]
    abst["abstract-text"]
  end
  style FAC fill:#fff7e8,stroke:#d69e2e,stroke-width:2px
  style IMG fill:#eef6ff,stroke:#3b82f6,stroke-width:2px
  style TXT fill:#f1faf1,stroke:#38a169,stroke-width:2px

  phys -- "page, text" --> manuscripts
  edit -- "page, text" --> manuscripts
  allsch -- "page, text" --> manuscripts
  isimage -- "page, text" --> manuscripts
  cols -- "text" --> manuscripts
  abst -- "text" --> manuscripts
  isimage -- "image" --> images
  manuscripts -- "images" --> images

  classDef fac fill:#ffe9c7,stroke:#b7791f,color:#4a2f05
  classDef img fill:#d6ecff,stroke:#2b6cb0,color:#10304f
  classDef txt fill:#dff3df,stroke:#2f855a,color:#12361f
  class manuscripts,isimage fac
  class images img
  class phys,edit,allsch,cols txt
```

## Edges

| From | To | Parameter | Where the link is |
|---|---|---|---|
| physical-text, editorial, all-scholia, text-image | manuscripts | `page` | page URN under each page heading |
| the same four apps | manuscripts | `text` | *Iliad* line numbers, other passage numbers and scholion headings in the page view |
| iliad-scholia-columns | manuscripts | `text` | line numbers and scholion headings (no page headings here) |
| text-image | images | `image` | each region picture (`<image URN>@x,y,w,h`) |
| manuscripts | images | `images` | "N images" link beside the page count |

`images` links to no other app. Parameters that no link here uses: `images.html` also takes `page` and `text`.
