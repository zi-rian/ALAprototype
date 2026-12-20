import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

export const panel = 'rounded-md border border-line bg-white'
export const field = 'min-h-10 w-full min-w-0 rounded border border-[#c9c9c9] bg-white px-3 py-2 text-sm text-ink max-sm:min-h-11'
export const buttonClass = (primary = false) => `inline-flex min-h-[30px] items-center justify-center rounded border px-3 py-1.5 text-center text-[13px] font-semibold max-sm:min-h-11 ${primary ? 'border-accent bg-accent text-white hover:bg-[#bd2626]' : 'border-line bg-white text-ink hover:bg-[#f2f2f2]'}`

export function Button({ primary, className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return <button type={type} className={`${buttonClass(primary)} ${className}`} {...props} />
}
export function ListToggle({ expanded, controls, onToggle }: { expanded: boolean; controls: string; onToggle: () => void }) {
  return <Button className="min-h-11" aria-expanded={expanded} aria-controls={controls} onClick={onToggle}>{expanded ? 'Hide list' : 'Show list'}<span className="ml-1.5" aria-hidden="true">▾</span></Button>
}
export function Asset({ file, alt = '', fallback, className }: { file: string; alt?: string; fallback: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  return failed ? <span aria-hidden={!alt}>{fallback}</span> : <img src={`${import.meta.env.BASE_URL}assets/${file}`} alt={alt} className={className} onError={() => setFailed(true)} />
}
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'warning' | 'green' | 'blue' }) {
  const colors = { neutral: 'bg-[#f2f2f2] text-[#444] ring-[#dedede]', warning: 'bg-[#fff1d9] text-[#724307] ring-transparent', green: 'bg-[#e4f4eb] text-[#135639] ring-transparent', blue: 'bg-[#e9f2fc] text-[#205486] ring-transparent' }
  return <span className={`inline-block rounded px-2 py-1 text-xs font-medium leading-tight ring-1 ring-inset ${colors[tone]}`}>{children}</span>
}
export function Label({ name, children }: { name: string; children: ReactNode }) {
  return <label className="grid min-w-0 content-start gap-1 text-[13px] font-medium">{name}{children}</label>
}
export function Table({ columns, rows, empty, compactPrint = false }: { columns: string[]; rows: ReactNode[][]; empty: string; compactPrint?: boolean }) {
  return (
    <table className={`block w-full text-left text-[13px] lg:table ${compactPrint ? 'sm:table print:table print:text-xs' : ''}`}>
      <thead className={`sr-only bg-[#f2f2f2] text-xs text-[#444] lg:not-sr-only lg:table-header-group ${compactPrint ? 'sm:not-sr-only sm:table-header-group print:not-sr-only print:table-header-group' : ''}`}>
        <tr>{columns.map((column, i) => <th key={column} scope="col" className={`px-3 py-2.5 font-semibold xl:px-5 ${i === columns.length - 1 && column === 'Actions' ? 'text-right' : ''}`}>{column}</th>)}</tr>
      </thead>
      <tbody className={`block lg:table-row-group ${compactPrint ? 'sm:table-row-group print:table-row-group' : ''}`}>{rows.length ? rows.map((row, i) => <tr key={i} className={`block border-t border-line px-3 py-2 lg:table-row lg:p-0 ${compactPrint ? 'sm:table-row sm:p-0 print:table-row print:p-0' : ''}`}>
        {row.map((cell, j) => <td key={columns[j]} className={`flex min-w-0 items-start justify-between gap-3 px-2 py-1.5 text-right break-words lg:table-cell lg:px-3 lg:py-2 lg:text-left xl:px-5 ${columns[j] === 'Actions' ? 'lg:text-right' : ''} ${compactPrint ? 'sm:table-cell sm:text-left print:table-cell print:px-2 print:py-1 print:text-left' : ''}`}><span className={`shrink-0 font-semibold lg:hidden ${compactPrint ? 'sm:hidden print:hidden' : ''}`} aria-hidden>{columns[j]}</span><div className="min-w-0">{cell}</div></td>)}
      </tr>) : <tr className="block border-t border-line lg:table-row"><td colSpan={columns.length} className="block px-5 py-5 text-sm text-muted lg:table-cell">{empty}</td></tr>}</tbody>
    </table>
  )
}
export function Disclosure({ label, icon, children, returnActions = false }: { label: string; icon?: string; children: ReactNode; returnActions?: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const dismiss = (e: PointerEvent) => {
      if (ref.current?.open && e.target instanceof Node && !ref.current.contains(e.target)) ref.current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  return <details ref={ref} className="relative inline-block text-left" onKeyDown={e => {
    if (e.key === 'Escape' && ref.current?.open) { ref.current.open = false; ref.current.querySelector('summary')?.focus(); e.stopPropagation() }
  }}>
    <summary aria-label={label} title={label} className="grid min-h-11 min-w-11 cursor-pointer list-none place-items-center rounded [&::-webkit-details-marker]:hidden">
      {icon ? <Asset key={icon} file={icon} fallback="…" /> : <span className={buttonClass()}>…</span>}
    </summary>
    <div className={`absolute right-0 z-20 grid rounded-md border border-line bg-white shadow-lg ${returnActions ? 'w-63 max-w-[calc(100vw-2rem)] justify-items-start gap-1.5 p-2' : 'w-56 gap-1 p-1'}`} onClick={e => {
      if (e.target instanceof Element && e.target.closest('button') && ref.current) { ref.current.open = false; ref.current.querySelector('summary')?.focus() }
    }}>{children}</div>
  </details>
}
export function Modal({ title, children, close, wide = false, timeline = false, review = false, picker = false, deviceDetails = false, confirmReturn = false }: { title: string; children: ReactNode; close: () => void; wide?: boolean; timeline?: boolean; review?: boolean; picker?: boolean; deviceDetails?: boolean; confirmReturn?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    const trigger = document.activeElement
    dialog?.showModal()
    return () => { dialog?.close(); if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus() }
  }, [])
  return <dialog ref={ref} aria-labelledby={titleId} className={`m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto border border-line bg-white text-ink backdrop:bg-black/35 ${confirmReturn ? 'max-w-[464px] rounded-md px-6 py-[22px]' : deviceDetails ? 'max-w-[500px] rounded-lg px-6 py-[22px]' : review ? 'max-w-[480px] rounded-[10px] p-[26px]' : `rounded-md p-5 ${wide ? 'max-w-[1088px]' : timeline ? 'max-w-[650px]' : 'max-w-[470px]'}`}`} onCancel={e => { e.preventDefault(); e.stopPropagation(); close() }} onClick={e => { if (e.target === e.currentTarget) {
    const r = e.currentTarget.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
  } }}>
    {picker ? <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 id={titleId} className="text-base font-semibold">{title}</h2><Button className="min-h-11" onClick={close}>Cancel</Button></div> : <h2 id={titleId} className={`font-semibold ${confirmReturn ? 'mb-3 text-[23px] leading-7' : deviceDetails ? 'mb-3.5 text-xl leading-6' : review ? 'mb-4 text-2xl' : 'mb-2 text-[19px]'}`}>{title}</h2>}{children}
  </dialog>
}
