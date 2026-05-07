import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import mermaid from 'mermaid'

type RenderState = {
  svg: string
  error: string
  exportError: string
  isRendering: boolean
}

const sampleDiagram = `flowchart TD
  A[User writes Mermaid text] --> B{Syntax valid?}
  B -- Yes --> C[Render live preview]
  B -- No --> D[Show readable error]
  C --> E[Download SVG]
  C --> F[Download PNG]`

mermaid.initialize({
  startOnLoad: false,
  suppressErrorRendering: true,
  securityLevel: 'strict',
  theme: 'base',
  themeVariables: {
    primaryColor: '#ccfbf1',
    primaryBorderColor: '#0f766e',
    primaryTextColor: '#0f172a',
    lineColor: '#475569',
    secondaryColor: '#fef3c7',
    tertiaryColor: '#e0f2fe',
    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
  },
})

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }

  return 'Mermaid could not render this diagram. Check the syntax and try again.'
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()

  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function getSvgSize(svg: string) {
  const documentNode = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const svgElement = documentNode.documentElement
  const width = Number.parseFloat(svgElement.getAttribute('width') ?? '')
  const height = Number.parseFloat(svgElement.getAttribute('height') ?? '')

  if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
    return { width, height }
  }

  const viewBox = svgElement.getAttribute('viewBox')?.split(/\s+/).map(Number)

  if (viewBox?.length === 4 && viewBox.every(Number.isFinite)) {
    return { width: viewBox[2], height: viewBox[3] }
  }

  return { width: 1200, height: 800 }
}

function prepareSvgForExport(svg: string) {
  const documentNode = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const svgElement = documentNode.documentElement
  const { width, height } = getSvgSize(svg)

  svgElement.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  svgElement.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink')
  svgElement.setAttribute('width', String(width))
  svgElement.setAttribute('height', String(height))

  return new XMLSerializer().serializeToString(svgElement)
}

function svgToDataUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

async function renderMermaidSvg(renderId: string, source: string) {
  const container = document.createElement('div')

  container.setAttribute('aria-hidden', 'true')
  container.style.position = 'fixed'
  container.style.inset = '0 auto auto 0'
  container.style.width = '1px'
  container.style.height = '1px'
  container.style.overflow = 'hidden'
  container.style.visibility = 'hidden'
  document.body.appendChild(container)

  try {
    return await mermaid.render(renderId, source, container)
  } finally {
    container.remove()
  }
}

function App() {
  const [diagramText, setDiagramText] = useState(sampleDiagram)
  const [renderState, setRenderState] = useState<RenderState>({
    svg: '',
    error: '',
    exportError: '',
    isRendering: true,
  })
  const renderCountRef = useRef(0)

  const canDownload = renderState.svg.length > 0 && !renderState.isRendering

  useEffect(() => {
    const timeout = window.setTimeout(async () => {
      const source = diagramText.trim()

      if (!source) {
        setRenderState({
          svg: '',
          error: 'Add Mermaid text to render a diagram.',
          exportError: '',
          isRendering: false,
        })
        return
      }

      const renderId = `mermaid-live-view-${Date.now()}-${renderCountRef.current++}`
      setRenderState((current) => ({ ...current, error: '', exportError: '', isRendering: true }))

      try {
        const { svg } = await renderMermaidSvg(renderId, source)
        setRenderState({ svg, error: '', exportError: '', isRendering: false })
      } catch (error) {
        setRenderState((current) => ({
          svg: current.svg,
          error: getErrorMessage(error),
          exportError: '',
          isRendering: false,
        }))
      }
    }, 450)

    return () => window.clearTimeout(timeout)
  }, [diagramText])

  const handleDownloadSvg = useCallback(() => {
    if (!renderState.svg) {
      return
    }

    const svg = prepareSvgForExport(renderState.svg)
    setRenderState((current) => ({ ...current, exportError: '' }))
    downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), 'mermaid-diagram.svg')
  }, [renderState.svg])

  const handleDownloadPng = useCallback(() => {
    if (!renderState.svg) {
      return
    }

    const svg = prepareSvgForExport(renderState.svg)
    const { width, height } = getSvgSize(svg)
    const image = new Image()

    setRenderState((current) => ({ ...current, exportError: '' }))

    image.onload = () => {
      const canvas = document.createElement('canvas')
      const scale = Math.min(3, Math.max(1, window.devicePixelRatio || 1))

      canvas.width = Math.ceil(width * scale)
      canvas.height = Math.ceil(height * scale)

      const context = canvas.getContext('2d')

      if (!context) {
        setRenderState((current) => ({
          ...current,
          exportError: 'PNG export is not available in this browser.',
        }))
        return
      }

      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.scale(scale, scale)
      context.drawImage(image, 0, 0, width, height)

      canvas.toBlob((blob) => {
        if (blob) {
          downloadBlob(blob, 'mermaid-diagram.png')
        } else {
          setRenderState((current) => ({
            ...current,
            exportError: 'PNG export failed. Try downloading the SVG instead.',
          }))
        }
      }, 'image/png')
    }

    image.onerror = () => {
      setRenderState((current) => ({
        ...current,
        exportError: 'PNG export failed because the rendered SVG could not be loaded as an image.',
      }))
    }

    image.src = svgToDataUrl(svg)
  }, [renderState.svg])

  const statusText = useMemo(() => {
    if (renderState.isRendering) {
      return 'Rendering'
    }

    if (renderState.error) {
      return 'Needs attention'
    }

    return 'Ready'
  }, [renderState.error, renderState.isRendering])

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">Mermaid Live View</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-normal text-slate-950 sm:text-4xl">
              Write, preview, and export diagrams
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700">
              {statusText}
            </span>
            <button
              type="button"
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-teal-500 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={handleDownloadSvg}
              disabled={!canDownload}
            >
              Download SVG
            </button>
            <button
              type="button"
              className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={handleDownloadPng}
              disabled={!canDownload}
            >
              Download PNG
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-7xl gap-5 px-5 py-5 sm:px-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:px-8">
        <label className="flex min-h-[520px] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <span className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-800">
            Mermaid input
          </span>
          <textarea
            className="min-h-[480px] flex-1 resize-none bg-white p-4 font-mono text-sm leading-6 text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-teal-500"
            value={diagramText}
            onChange={(event) => setDiagramText(event.target.value)}
            spellCheck={false}
            aria-label="Mermaid diagram text"
          />
        </label>

        <div className="flex min-h-[520px] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-800">Generated preview</h2>
            <span className="text-xs font-medium text-slate-500">Live debounce</span>
          </div>

          {renderState.error ? (
            <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {renderState.error}
            </div>
          ) : null}

          {renderState.exportError ? (
            <div className="border-b border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              {renderState.exportError}
            </div>
          ) : null}

          <div className="flex flex-1 items-center justify-center overflow-auto bg-[linear-gradient(90deg,#f8fafc_1px,transparent_1px),linear-gradient(#f8fafc_1px,transparent_1px)] bg-[size:24px_24px] p-5">
            {renderState.svg ? (
              <div
                className="mermaid-preview w-full max-w-full"
                dangerouslySetInnerHTML={{ __html: renderState.svg }}
              />
            ) : (
              <p className="text-center text-sm text-slate-500">Your rendered diagram will appear here.</p>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}

export default App
