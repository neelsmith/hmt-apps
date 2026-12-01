# Links between the apps

The links the apps build to one another, as of 2026-11-30 (per-app detail is in the `Links` section of each note in `notes/app-docs/`). Each edge is labelled with the URL parameter the link uses; the target is `codices.html`, `images.html` or `iliad-scholia.html`, opened in a new tab. Addresses are relative (the apps are found next to each other); the switch **Relative links** in each app's header turns that off, and the links then go to `https://neelsmith.github.io/hmt-apps/`.

Groups are those of `version.txt`. Only three are shown:

- **Facsimiles:** `codices`, `iliad-scholia-image`.
- **Image browsing** (`// images` in `version.txt`): `images`.
- **Text browsing:** `iliad-scholia`, `editorial`, `all-scholia`, `iliad-scholia-columns`.

The groups "text searching" (`propernames`, `stringsearch`, `stringcounter`, `lemmatizedsearch`) and "editorial status" (`dse-check`, `coverage`, `commentary-check`, `dsecheck-paginated`, `dsecheck-books`, `dsecheck-viz`) are left out, with their links.

```mermaid
flowchart LR
  subgraph FAC["Facsimiles"]
    codices["codices"]
    isimage["iliad-scholia-image"]
  end
  subgraph IMG["Image browsing"]
    images["images"]
  end
  subgraph TXT["Text browsing"]
    isch["iliad-scholia"]
    edit["editorial"]
    allsch["all-scholia"]
    cols["iliad-scholia-columns"]
  end

  isch -- "page, text" --> codices
  edit -- "page, text" --> codices
  allsch -- "page, text" --> codices
  isimage -- "page, text" --> codices
  cols -- "text" --> codices
  isimage -- "image" --> images
  codices -- "urns" --> images

  classDef fac fill:#ffe9c7,stroke:#b7791f,color:#4a2f05
  classDef img fill:#d6ecff,stroke:#2b6cb0,color:#10304f
  classDef txt fill:#dff3df,stroke:#2f855a,color:#12361f
  class codices,isimage fac
  class images img
  class isch,edit,allsch,cols txt
```

## Edges

| From | To | Parameter | Where the link is |
|---|---|---|---|
| iliad-scholia, editorial, all-scholia, iliad-scholia-image | codices | `page` | page URN under each page heading |
| the same four apps | codices | `text` | *Iliad* line numbers, other passage numbers and scholion headings in the page view |
| iliad-scholia-columns | codices | `text` | line numbers and scholion headings (no page headings here) |
| iliad-scholia-image | images | `image` | each region picture (`<image URN>@x,y,w,h`) |
| codices | images | `urns` | "N images" link beside the page count |

`images` links to no other app. Parameters that no link here uses: `images.html` also takes `page` and `text`.

## Dropped releases

When a release file is dropped on an app (or chosen with its file picker), a plain click on any of these links opens the target with that release, whether the link is relative or goes to GitHub Pages: the new tab keeps a link back to the tab that opened it and asks it for the release (`postMessage`, see `src/release-share.js`). With the default release nothing changes: the links open without an opener. Middle or modifier clicks and "open in a new tab" open the plain link, which loads the default release.
