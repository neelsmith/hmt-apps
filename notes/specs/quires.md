I want to create a new app `quire.html`. This app will work with data analyzing manuscripts in their organization by *quire* or *gather*.

Each quire is a stack of folio sheets. Normally there are four bifolio sheets in a quire (called a *quaternion*). When bifolio sheets are folded in half, each sheet forms two *folios*. Each folio in turn has two sides or pages called *recto* and *verso*. 

Counting from the outermost sheet in a quire to the innermost, the pairing of the 8 pages in a bifolio is

1 - 8
2 - 7
3 - 6
4 -5 


The HMT archive now includes data for quire analyses in data sets following the data model `urn:cite2:hmt:quiremodel.v1:`. Sheets are identified by urns with object values in the form {QUIRE}.{SHEET}.
A URN like `urn:cite2:hmt:vaquires.v1:3.4` identifies quire `3`, sheet `4` (the fourth sheet of the third quire).

The app should offer a menu of manuscripts that have quire models in the release, and let the user choose from the menu.

In the first version, list each quire by its ID, eg, `Quire 3` for `urn:cite2:hmt:vaquires.v1:3.4`.


