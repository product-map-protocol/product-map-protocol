# visualiser

A web app for exploring a product's definition: its flows, what each step
leads to, and what it sets off further down. It reads everything through
`core` and needs no server, so it can also be packaged as a desktop app.

To look at a product you're working on, name its folder (the one holding
`product.spec.yaml`) when you start it:

```sh
cd tools
PRODUCT=path/to/product pnpm visualise
```

The product opens straight away, and the page reloads whenever one of its
files changes, so it stays current while you edit claims. A relative path is
taken from the folder you run the command in.

Without `PRODUCT`, choose **Open a product folder** and pick the folder, or
**Open the example**. Files never leave your machine.

- **What it affects** puts the selected subject in the middle, and everything
  downstream of it on rings, one ring per step away.
- **Its flow** lays out the chain of steps the selected subject is part of,
  in the order they lead to each other, wherever they sit in the tree. Effects
  that land outside the chain get a column of their own.
- Colours show each subject's and link's state in the chosen build. A red
  dotted link was seen happening but nobody recorded it.
- The address bar keeps the subject, view and build, so a view can be shared.
  `?example` opens the example.

`pnpm --filter visualiser build` writes a static site to `dist/`.
