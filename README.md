# Mermaid Live View

A small browser app for writing Mermaid syntax, previewing the generated diagram live, and downloading the result as an SVG or PNG image.

## Features

- Mermaid text input with a live debounced preview
- Readable syntax errors without breaking the current preview
- Download rendered diagrams as SVG
- Download rendered diagrams as PNG
- Built with React, TypeScript, Vite, Yarn, Tailwind CSS, and Mermaid

## Requirements

- Node.js
- Yarn classic

This project was built with Node `24.11.1` and Yarn `1.22.22`.

## Getting Started

Install dependencies:

```powershell
yarn
```

Start the local dev server:

```powershell
yarn dev --host 127.0.0.1 --port 5173
```

Open the local URL printed by Vite, usually:

```text
http://127.0.0.1:5173/
```

## Scripts

- `yarn dev` starts the Vite dev server.
- `yarn build` type-checks and builds the production app.
- `yarn lint` runs ESLint.
- `yarn preview` serves the production build locally.

## Usage

1. Enter Mermaid syntax in the editor.
2. Wait briefly for the live preview to update.
3. Use `Download SVG` or `Download PNG` once the diagram renders successfully.

Invalid Mermaid syntax appears as an inline error message. The last valid preview stays visible until the text renders successfully again.

## Build

Create a production build:

```powershell
yarn build
```

Preview the production build:

```powershell
yarn preview
```
