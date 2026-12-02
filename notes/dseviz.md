# DSE relations

Each pair of the three kinds of object is linked in both directions.

```mermaid
flowchart LR
  text["text"]
  artifact["artifact"]
  image["image"]

  text <--> artifact
  text <--> image
  artifact <--> image

  classDef fac fill:#ffe9c7,stroke:#b7791f,color:#4a2f05
  classDef img fill:#d6ecff,stroke:#2b6cb0,color:#10304f
  classDef txt fill:#dff3df,stroke:#2f855a,color:#12361f
  class text txt
  class artifact fac
  class image img
```

Colors are those of the node classes in `notes/links.md`: *text* as the Text browsing group, *artifact* as Facsimiles, *image* as Image browsing.
