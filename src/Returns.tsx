import { useId, useRef, useState, type FormEvent } from 'react'
import { formatDate, nameFor, today, type Activity, type Inventory, type ReturnReceiptData } from './inventory'
import { Asset, Badge, Button, Disclosure, Label, ListToggle, Modal, field, panel } from './ui'

type Item = { key: number; asset: string; category: string; condition: string }
const categories = ['Laptop', 'Charger / power adapter', 'Mouse / Keyboard', 'Monitor', 'Mobile phone / SIM', 'Dock', 'Other']
const categoryLabels = ['Laptop', 'Charger / Adapter', 'Mouse / Keyboard', 'Monitor', 'Phone / SIM', 'Dock', 'Other']
type Step = 'registration' | 'review' | 'paper' | 'filled'
const stepButton = 'min-h-11'
const signatureRoles = ['Returned by (Employee)', 'Received & Inspected by (IT Staff)', 'Noted by (HR / Supervisor)']
const signatureFields = ['returnedBy', 'receivedBy', 'notedBy'] as const
const signatureInput = 'min-h-11 w-full min-w-0 border-b border-[#5e697a] bg-transparent py-1 text-sm text-ink placeholder:text-muted'
const categoryFor = (name: string) => /mouse|keyboard/i.test(name) ? categories[2] : /monitor/i.test(name) ? categories[3] : /dock/i.test(name) ? categories[5] : /charger|adapter/i.test(name) ? categories[1] : /phone|\bSIM\b/i.test(name) ? categories[4] : /laptop|latitude|thinkpad|macbook/i.test(name) ? categories[0] : categories[6]
const itemFor = (key: number, device?: Inventory['devices'][number]): Item => ({ key, asset: device?.id || '', category: device ? categoryFor(device.name) : categories[0], condition: '' })
const latestAssetDate = (inventory: Inventory, asset: string, employee: string, initial: string) => inventory.activity
  .filter(a => a.asset === asset && a.employee === employee && a.type !== 'Returned')
  .reduce((latest, a) => a.date > latest ? a.date : latest, initial)

function CategoryChoices({ selected, onSelect }: { selected: string; onSelect: (category: string) => void }) {
  const name = useId()
  return <fieldset className="min-w-0">
    <legend className="mb-1.5 text-sm font-semibold">Device category</legend>
    <div className="flex flex-wrap gap-2">{categories.map((category, i) => <label key={category} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded border px-2.5 py-2 text-sm text-[#232a33] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${selected === category ? 'border-[#d93838] bg-[#fdf5f5]' : 'border-[#d9dde3] bg-[#fafafa]'}`}>
      <input type="radio" className="peer sr-only" name={name} value={category} checked={selected === category} onChange={() => onSelect(category)} />
      <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center rounded-[3px] border border-[#68717f] text-transparent peer-checked:border-[#bb1724] peer-checked:bg-[#bb1724] peer-checked:text-white">✓</span>
      {categoryLabels[i]}
    </label>)}</div>
  </fieldset>
}

export function Receipt({ inventory, initialAsset, onSave, close, step, role, onStep }: { inventory: Inventory; initialAsset?: string; onSave: (activity: Activity[]) => void; close: () => void; step?: Step; role?: string; onStep?: (next: Step) => void }) {
  const full = !!step
  const first = inventory.devices.find(d => d.holder && d.id === initialAsset) || inventory.devices.find(d => d.holder && d.id === 'ITM-2195') || inventory.devices.find(d => d.holder)
  const employees = inventory.employees.filter(e => !e.archived)
  const [employeeId, setEmployeeId] = useState(first?.holder || employees[0]?.id || '')
  const [items, setItems] = useState([itemFor(1, first)])
  const [error, setError] = useState('')
  const [date, setDate] = useState(() => first ? latestAssetDate(inventory, first.id, first.holder, today()) : today())
  const [verified, setVerified] = useState(false)
  const [reference, setReference] = useState(() => `RET-${today().slice(0, 4)}-${String(11 + inventory.activity.filter(a => a.type === 'Returned').length).padStart(3, '0')}`)
  const [issued, setIssued] = useState(today)
  const [reason, setReason] = useState('Equipment refresh / Role transition')
  const [reviewReference] = useState(() => `DRR-${today().slice(0, 4)}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`)
  const [pending, setPending] = useState<Activity[] | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const employee = inventory.employees.find(e => e.id === employeeId)
  const available = inventory.devices.filter(d => d.holder === employeeId)
  const itemLabel = (asset: string) => {
    const d = inventory.devices.find(d => d.id === asset)
    return d ? `${d.name} · ${d.id}` : 'Select issued equipment'
  }
  const changeEmployee = (id: string) => {
    const issued = inventory.devices.find(d => d.holder === id)
    setEmployeeId(id); setItems([itemFor(1, issued)]); setVerified(false); setError('')
    if (issued) setDate(latestAssetDate(inventory, issued.id, id, date > issued.assigned ? date : issued.assigned))
  }
  const changeItem = (key: number, value: Partial<Item>) => {
    setItems(items.map(i => i.key === key ? { ...i, ...value } : i))
    setVerified(false)
  }
  function receiptDetails(values: FormData | null) {
    const get = (key: string) => String(values?.get(key) || '').trim()
    const signatures: ReturnReceiptData['signatures'] = [values ? get(signatureFields[0]) : employee?.name || '', get(signatureFields[1]), get(signatureFields[2])]
    return { employeeName: employee?.name || '', company: get('company') || employee?.company || '', address: get('address'), department: get('department') || employee?.department || '', contact: get('contact'), remarks: get('remarks'), signatures }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values = new FormData(e.currentTarget)
    if (!employee || !items.length || new Set(items.map(i => i.asset)).size !== items.length || items.some(i => !available.some(d => d.id === i.asset))) {
      setError('Select a different issued device for each returned item.'); return
    }
    for (const item of items) {
      const d = available.find(d => d.id === item.asset)!
      if (date < latestAssetDate(inventory, d.id, employee.id, d.assigned)) { setError(`The return date for ${d.id} cannot be before its latest assignment or check.`); return }
    }
    const details = receiptDetails(values)
    const { signatures } = details
    if (signatures.some(x => !x)) { setError('Enter all three signature names before recording the return.'); return }
    if (full && !verified) { setError('Acknowledge the review before recording the return.'); return }
    const receipt: ReturnReceiptData = { ...details, id: crypto.randomUUID(), reference: full ? reference.trim() : '', reviewReference, recordedOn: today() }
    setError('')
    setPending(items.map((i): Activity => ({
      id: crypto.randomUUID(), asset: i.asset, device: available.find(d => d.id === i.asset)!.name, employee: employee.id,
      company: details.company, date, type: 'Returned', condition: i.condition, quantity: 1, category: i.category, receipt, ticket: receipt.reference || undefined,
      verified: full && verified, notes: `${full ? `Return sheet: ${reference} · Issued: ${formatDate(issued)} · Reason: ${reason || '—'} · ` : ''}Address: ${details.address || '—'} · Department: ${details.department || '—'} · Returned by: ${signatures[0]} · Received by: ${signatures[1]} · Noted by: ${signatures[2]}${details.remarks ? ` · Remarks: ${details.remarks}` : ''}`,
    })))
  }
  function download(form: HTMLFormElement | null) {
    const values = form ? new FormData(form) : null
    const lines = ['IT Equipment Return Receipt', '', `Company: ${values?.get('company') || employee?.company || ''}`, `Address: ${values?.get('address') || '________________'}`, `Employee: ${employee?.name || ''} · ${employee?.id || ''}`, `Department: ${values?.get('department') || employee?.department || ''}`, `Date: ${formatDate(date)}`, '', 'Returned items', ...items.map(i => `${i.category} | ${itemLabel(i.asset)} | Qty: 1 | Condition: ${i.condition || '________'}`), '', 'Employee confirmation: All listed equipment has been returned and company data handed over to IT.', '', `Returned by: ${values?.get('returnedBy') || employee?.name || ''} ____________________`, `Received by: ${values?.get('receivedBy') || ''} ____________________`, `Noted by: ${values?.get('notedBy') || ''} ____________________`]
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url; link.download = 'it-equipment-return-receipt.txt'; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const canContinue = !!employee && available.some(d => d.id === items[0]?.asset) && !!reference.trim() && !!issued
  const canVerify = !!employee && items.length > 0 && items.every(i => available.some(d => d.id === i.asset)) && new Set(items.map(i => i.asset)).size === items.length
  const previewing = step === 'paper' || step === 'filled'
  const previewDetails = previewing ? receiptDetails(formRef.current ? new FormData(formRef.current) : null) : undefined
  return <div className={`grid min-w-0 ${previewing ? 'print:block' : 'gap-3.5'}`}>
    {step && !previewing && <div className={`${panel} flex flex-wrap items-center justify-between gap-2 px-4 py-2 print:hidden`} aria-label="Return registration progress">
      <ol className="flex flex-wrap items-center gap-2 text-xs">
        <li aria-current={step === 'registration' ? 'step' : undefined}>{step === 'registration' ? <span className="inline-flex items-center gap-2 rounded border border-[#f5c2c2] bg-[#fef2f2] px-3 py-1.5 font-semibold"><span className="grid size-5 place-items-center rounded-full bg-accent text-white">1</span>Employee Return Registration</span> : <Button className="min-h-11 border-[#b2dcc2] bg-[#eff9f3] text-[#135639]" onClick={() => onStep?.('registration')}>✓ Employee Return Registration</Button>}</li>
        <li aria-hidden="true" className="text-muted">→</li>
        <li aria-current={step === 'review' ? 'step' : undefined} className={`inline-flex items-center gap-2 rounded border px-3 py-1.5 font-medium ${step === 'review' ? 'border-[#f5c2c2] bg-[#fef2f2]' : 'border-[#e5e7eb] bg-[#f7f7f8] text-muted'}`}><span className={`grid size-5 place-items-center rounded-full font-bold ${step === 'review' ? 'bg-accent text-white' : 'bg-[#e5e7eb]'}`}>2</span>Device Return Review</li>
      </ol><Badge>Step {step === 'registration' ? 1 : 2} of 2</Badge>
    </div>}
    {step === 'registration' && <section className={`${panel} grid gap-3.5 px-[22px] py-[18px]`}>
      <div>
      <h2 className="text-base font-semibold">1. Employee Return Registration &amp; Paper Receipt</h2>
      <p className="text-[13px] text-muted">Register the returning employee and print or download the IT Equipment Return Receipt sheet for them to fill out.</p>
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-2">
        <Label name="Returning employee"><select className={`${field} min-h-11 bg-[#fbfbfc]`} value={employeeId} onChange={e => changeEmployee(e.target.value)}>{employees.map(x => <option key={x.id} value={x.id}>{x.name} · {x.id} · {x.company}</option>)}</select></Label>
        <Label name="Issued equipment on file"><select className={`${field} min-h-11 bg-[#fbfbfc]`} value={items[0]?.asset || ''} onChange={e => changeItem(items[0].key, itemFor(items[0].key, available.find(d => d.id === e.target.value)))}><option value="">{available.length ? 'Select issued equipment' : 'No issued equipment on file'}</option>{available.map(d => <option key={d.id} value={d.id}>{itemLabel(d.id)}</option>)}</select></Label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Label name="Return sheet reference"><input className={`${field} min-h-11 bg-[#fbfbfc]`} value={reference} onChange={e => setReference(e.target.value)} maxLength={50} /></Label>
        <Label name="Issue date"><input className={`${field} min-h-11 bg-[#fbfbfc]`} type="date" value={issued} onChange={e => setIssued(e.target.value)} /></Label>
        <Label name="Return reason"><input className={`${field} min-h-11 bg-[#fbfbfc]`} value={reason} onChange={e => setReason(e.target.value)} maxLength={150} /></Label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
        <p className="text-[13px] text-muted">Use the paper receipt to collect return details.</p>
        <div className="flex flex-wrap gap-2"><Button className={stepButton} disabled={!canContinue} onClick={() => onStep?.('paper')}>Preview / download PDF</Button><Button className={stepButton} primary disabled={!canContinue} onClick={() => { setError(''); onStep?.('review') }}>Continue to Device Return Review</Button></div>
      </div>
    </section>}
    {previewDetails && <PaperReceipt {...previewDetails} employeeId={employeeId} reference={reference.trim()} reviewReference={reviewReference} items={items.filter(i => i.asset).map(i => ({ ...i, name: inventory.devices.find(d => d.id === i.asset)?.name || '', quantity: 1 }))} filled={step === 'filled'} verified={verified} date={date} toggle={() => onStep?.(step === 'paper' ? 'filled' : 'paper')} back={() => onStep?.(step === 'paper' ? 'registration' : 'review')} backLabel={step === 'paper' ? 'Back to Return Registration' : 'Back to Return Review'} />}
    <form ref={formRef} onSubmit={submit} className={`${full && step !== 'review' ? 'hidden' : 'grid'} min-w-0 gap-3 ${full ? `${panel} p-5` : ''}`}>
      {full && <div><h2 className="text-[18px] font-semibold">2. Device Return Review — IT Equipment Return Receipt</h2><p className="text-[13px] text-muted">Registration submitted · Verify the receipt details below before recording the return.</p></div>}
      {!full && <p className="text-[13px] text-muted">This receipt updates the inventory saved in this browser.</p>}
      <div key={employeeId} className="grid gap-3 sm:grid-cols-3">
        <Label name="Company name"><input className={field} name="company" defaultValue={employee?.company} required /></Label>
        <Label name="Company address"><input className={field} name="address" placeholder="Enter company address" /></Label>
        <Label name="Contact no. / company email (optional)"><input className={field} name="contact" maxLength={100} /></Label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Label name="Date of return"><input className={field} type="date" value={date} onChange={e => setDate(e.target.value)} required /></Label>
        <Label name="Employee name">{full ? <input className={field} value={employee?.name || ''} readOnly /> : <select className={field} value={employeeId} onChange={e => changeEmployee(e.target.value)} required>{employees.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}</Label>
        <Label name="Position / department"><input key={employeeId} className={field} name="department" defaultValue={employee?.department} placeholder="Enter position / department" /></Label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Returned items</h3><Button onClick={() => { setVerified(false); setItems([...items, itemFor(Math.max(...items.map(i => i.key), 0) + 1)]) }}>+ Add item</Button></div>
      <p className="text-[13px] text-muted">Laptop, charger / power adapter, mouse / keyboard, monitor, mobile phone / SIM, dock, or other.</p>
      {items.map((i, index) => <div key={i.key} role="group" aria-label={`Returned item ${index + 1}`} className="grid min-w-0 gap-2.5 rounded-md border border-line p-3">
        <CategoryChoices selected={i.category} onSelect={category => changeItem(i.key, { category })} />
        <div className="grid items-end gap-2 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_3.25rem_1.4fr_auto]">
        <Label name="Brand / model"><select className={field} value={i.asset} onChange={e => changeItem(i.key, itemFor(i.key, available.find(d => d.id === e.target.value)))} required><option value="">Select device</option>{available.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Label>
        <Label name="Serial no. / asset tag"><input className={field} value={i.asset} readOnly /></Label>
        <Label name="Qty"><input className={field} value="1" readOnly /></Label>
        <Label name="Condition"><select className={field} value={i.condition} onChange={e => changeItem(i.key, { condition: e.target.value })} required><option value="">Select condition</option>{['Good', 'Minor wear', 'Damaged', 'Not working'].map(x => <option key={x}>{x}</option>)}</select></Label>
        {items.length > 1 && <Button className="print:hidden" onClick={() => { setVerified(false); setItems(items.filter(row => row.key !== i.key)) }}>Remove</Button>}
        </div>
      </div>)}
      <Label name="Remarks (optional)"><textarea key={employeeId} className={field} name="remarks" maxLength={500} rows={2} /></Label>
      <label className="flex items-start gap-3 rounded bg-[#f5f5f5] p-3 text-[13px]"><input key={employeeId} type="checkbox" className="mt-0.5 size-4 shrink-0 accent-accent" required />The employee confirms that all company-issued IT equipment listed above has been returned, and that company data has been handed over to IT.</label>
      {full && <div className={`flex flex-wrap items-center justify-between gap-3 rounded border p-3 ${verified ? 'border-[#b2dcc2] bg-[#eff9f3]' : 'border-line bg-[#f8f8f8]'}`}><div><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold">Online return verification</h3>{verified && <Badge tone="green">Acknowledged</Badge>}</div><p className="mt-1 text-[13px] text-muted" aria-live="polite">{verified ? `Acknowledged by ${role}. Issued equipment matched for ${items.map(i => i.asset).join(', ')}.` : 'Review the receipt and match the returned items against the employee’s issued equipment.'}</p></div><Button className={stepButton} aria-pressed={verified} disabled={!canVerify} onClick={() => { setVerified(!verified); setError('') }}>{verified ? 'Undo acknowledgment' : 'Acknowledge review'}</Button></div>}
      <h3 className="font-semibold">Signatures &amp; approvals</h3>
      <div key={`sign-${employeeId}`} className="grid gap-3 sm:grid-cols-3">
        <Label name="Returned by · Employee"><input className={signatureInput} name="returnedBy" defaultValue={employee?.name} required /></Label>
        <Label name="Received by · IT staff"><input className={signatureInput} name="receivedBy" placeholder="Enter IT staff name" required /></Label>
        <Label name="Noted by · HR / supervisor"><input className={signatureInput} name="notedBy" placeholder="Enter HR / supervisor name" required /></Label>
      </div>
      <p className="text-[13px] text-muted">Download the receipt for the employee, IT officer and HR manager to sign.</p>
      {error && <p role="alert" className="text-sm font-semibold text-[#a01c1c]">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-3">{full && <Button className={stepButton} onClick={() => onStep?.('registration')}>← Back to Step 1</Button>}<p className="text-[13px] text-muted">Recording adds an entry to Devices Log History.</p></div>
        <div className="flex flex-wrap gap-2">{full ? <Button className={stepButton} onClick={() => onStep?.('filled')}>Preview PDF</Button> : <><Button onClick={close}>Cancel</Button><Button onClick={e => download(e.currentTarget.form)}>Download text receipt</Button></>}<Button primary className={stepButton} type="submit" disabled={full && (!verified || !canVerify)}>Record return</Button></div>
      </div>
    </form>
    {pending && <Modal title="Record this device return?" confirmReturn close={() => setPending(null)}>
      <p className="text-sm leading-[17px]">Confirm that {employee?.name} returned {pending.length === 1 ? 'the ' : ''}{pending.map(a => `${a.device} (${a.asset})`).join(', ')}. This adds {pending.length === 1 ? (verified ? 'a verified return' : 'a return') : (verified ? 'verified returns' : 'returns')} to Devices Log History.</p>
      <div className="mt-3 flex flex-wrap justify-end gap-2"><Button className={stepButton} autoFocus onClick={() => setPending(null)}>Cancel</Button><Button primary className={stepButton} onClick={() => { setPending(null); onSave(pending) }}>Confirm return</Button></div>
    </Modal>}
  </div>
}

const paperCategories = categories.map((category, i) => [category === 'Other' ? 'Other: _________' : categoryLabels[i], category])
const paperConditions = ['Good', 'Minor wear', 'Damaged', 'Not working']
const receiptColumns = ['No.', 'Item', 'Brand / Model', 'Serial No. / Asset Tag', 'Qty', 'Condition (Check One)']
const receiptWidths = ['4%', '16%', '24%', '17%', '5%', '34%']
const sectionTitle = 'mb-1.5 text-[10px] leading-3 font-bold'
type PaperProps = {
  employeeName: string; employeeId: string; company: string; address: string; department: string
  signatures: ReturnReceiptData['signatures']; reference: string; date: string; verified: boolean; filled: boolean
  items: { asset: string; category: string; condition: string; name: string; quantity: number }[]
  recorded?: boolean; reviewReference?: string; recordedOn?: string; contact?: string; remarks?: string
  exportAsset?: string; toggle?: () => void; back: () => void; backLabel: string
}
function ReceiptCheck({ label, checked }: { label: string; checked: boolean }) {
  return <span className="inline-flex items-baseline gap-1 whitespace-nowrap"><span aria-hidden="true" className="font-['Noto_Sans_Symbols:Regular',sans-serif]">{checked ? '☑' : '☐'}</span><span className="sr-only">{checked ? 'Checked: ' : 'Unchecked: '}</span>{label}</span>
}

function PaperReceipt({ employeeName, employeeId, company, address, department, signatures, reference, items, filled, date, verified, recorded, reviewReference, recordedOn, contact, remarks, exportAsset, toggle, back, backLabel }: PaperProps) {
  const lines = Array.from({ length: Math.max(4, items.length) }, (_, i) => items[i])
  const safeFile = (value: string) => value.replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, '')
  const fileName = recorded ? `Device-Return-${safeFile(exportAsset || items[0]?.asset || reference)}` : filled ? `Device-Return-Review_${safeFile(employeeName)}_${safeFile(items[0]?.asset || reference)}` : `IT-Equipment-Return-Receipt-Sheet_${safeFile(reference)}`
  async function print() {
    await document.fonts.ready
    const title = document.title
    document.title = fileName
    try { window.print() } finally { document.title = title }
  }
  const fields = [
    ['Company Name', company, '3'], ['Company Address (Write clearly)', filled ? address || (recorded ? 'Not recorded' : '') : '', '3'],
    ['Employee Name', employeeName, '2'], ['Employee ID', employeeId, '2'],
    ['Date of Return (MM / DD / YYYY)', filled ? formatDate(date) : '____ / ____ / 20____', '2'],
    ['Position / Department', filled ? department : '', '3'], ['Contact No. / Company Email', filled ? contact : '', '3'],
  ]
  const description = recorded
    ? `${verified ? 'Verified and recorded' : 'Recorded'} on ${formatDate(recordedOn || date)}.`
    : filled ? `${verified ? 'Review acknowledged. ' : ''}The return is not recorded until confirmed.` : 'Instructions: Complete all blank fields clearly in ink upon returning company-issued IT equipment. Submit this signed paper receipt to IT Support for verification and recording in Devices Log History.'
  return <>
    <header className="flex min-h-[58px] flex-wrap items-center justify-between gap-2 border-b border-line px-[var(--gutter)] py-1.5 print:hidden">
      <div className="flex min-w-0 flex-wrap items-center gap-3"><Button className={stepButton} onClick={back}>← {backLabel}</Button><span aria-hidden="true" className="hidden h-5 border-l border-line lg:block" /><span className="text-[13px] font-semibold [overflow-wrap:anywhere]">{fileName}.pdf</span><Badge tone={recorded && verified ? 'green' : 'neutral'}>{recorded ? verified ? 'Verified · Recorded' : 'Recorded' : filled ? 'Review preview · Not recorded' : 'Printable Paper Form · IT-ERR-01'}</Badge></div>
      <div className="flex flex-wrap gap-2">{toggle && <Button className={stepButton} onClick={toggle}>{filled ? 'View Paper Receipt Sheet' : 'View completed return'}</Button>}<Button className={stepButton} primary onClick={print}>Print / Save as PDF</Button></div>
    </header>
    <article className="mx-auto mt-6 mb-7 flex w-[calc(100%-2rem)] max-w-[860px] flex-col gap-3.5 rounded-[2px] border border-[#c5c8ce] bg-white px-4 pt-[30px] pb-7 text-[#111827] shadow-[0_6px_20px_#0000000f] sm:px-10 print:m-0 print:block print:w-full print:max-w-none print:space-y-3.5 print:border-0 print:p-0 print:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-3.5 border-b-2 border-[#111827] pb-3.5">
        <div className="flex min-w-0 items-center gap-3.5"><Asset file="c3a4416a0c3424b6.png" alt="ALA Group" fallback="ALA Group" className="size-[42px] shrink-0 object-contain" /><div><p className="text-[10px] leading-3 font-bold">ALA GROUP · IT ASSET MANAGEMENT</p><h2 className="mt-0.5 text-[19px] leading-[1.15] font-bold">IT EQUIPMENT RETURN RECEIPT SHEET</h2><p className="mt-0.5 text-[11px] text-[#5b616c]">{recorded ? `${verified ? 'Completed & verified' : 'Completed'} IT equipment return record` : filled ? 'IT equipment return review' : 'Printable hand-fill receipt for returning company-issued IT assets'}</p></div></div>
        <div className="min-w-0 max-w-full rounded-[2px] border border-[#374151] px-3 py-[7px] text-right text-[10px] leading-[14px] [overflow-wrap:anywhere]"><p className="font-bold">Form No.: IT-ERR-01</p><p className="font-semibold text-[#374151]">Receipt Ref: {reference || 'Not recorded'}</p><p className="text-[#5b616c]">{filled ? `Review Ref: ${reviewReference || 'Not recorded'}` : 'Copy: IT / HR / Employee'}</p></div>
      </div>
      <p className="min-h-12 rounded-[2px] border border-[#d1d5db] bg-[#f8f9fa] px-3 py-[7px] text-[11px] leading-4 text-[#374151]">{description}</p>
      <section className="break-inside-avoid"><h3 className={sectionTitle}>A. COMPANY &amp; EMPLOYEE INFORMATION</h3><dl className="grid grid-cols-1 border border-[#4b5563] sm:grid-cols-6 print:grid-cols-6">{fields.map(([label, value, span], i) => <div key={label} className={`min-h-[46px] min-w-0 border-[#9ca3af] px-2.5 py-[7px] ${i < 5 ? 'border-b' : i === 5 ? 'border-b sm:border-b-0 print:border-b-0' : ''} ${[0, 2, 3, 5].includes(i) ? 'sm:border-r print:border-r' : ''} ${span === '3' ? 'sm:col-span-3 print:col-span-3' : 'sm:col-span-2 print:col-span-2'}`}><dt className="text-[9px] leading-3 font-medium text-[#4b5563]">{label}</dt><dd className={`mt-0.5 text-xs leading-4 [overflow-wrap:anywhere] ${[0, 2, 3].includes(i) ? 'font-semibold' : 'text-[#374151]'}`}>{value}</dd></div>)}</dl></section>
      <section className="break-inside-avoid"><h3 className={sectionTitle}>B. EQUIPMENT CATEGORIES RETURNED (CHECK ALL THAT APPLY)</h3><div className="flex flex-wrap gap-x-3.5 gap-y-1 border border-[#9ca3af] px-3 py-[7px] text-[11px] leading-[15px] text-[#1f2937]">{paperCategories.map(([label, category]) => <ReceiptCheck key={category} label={label} checked={filled && items.some(i => i.category === category)} />)}</div></section>
      <section><h3 className={`${sectionTitle} break-after-avoid`}>C. RETURNED IT EQUIPMENT DETAILS</h3><table className="block w-full border-collapse border border-[#4b5563] text-left text-[11px] leading-[13px] text-[#1f2937] sm:table sm:table-fixed print:table print:table-fixed">
        <colgroup className="max-sm:hidden print:table-column-group">{receiptWidths.map(width => <col key={width} style={{ width }} />)}</colgroup>
        <thead className="sr-only bg-[#f3f4f6] text-[10px] text-[#111827] sm:not-sr-only print:not-sr-only"><tr>{receiptColumns.map(label => <th key={label} scope="col" className="px-1 py-[6px] leading-[13px] font-bold first:pl-2.5">{label}</th>)}</tr></thead>
        <tbody className="block sm:table-row-group print:table-row-group">{lines.map((item, row) => <tr key={item?.asset || row} className="block break-inside-avoid border-t border-[#9ca3af] px-2 py-1 sm:table-row print:table-row">
          {[row + 1, item?.category, item?.name, item?.asset, item?.quantity, <span className="flex flex-wrap gap-x-3 gap-y-1">{paperConditions.filter(c => c !== 'Not working' || (filled && item?.condition === c)).map(c => <ReceiptCheck key={c} label={c} checked={filled && item?.condition === c} />)}</span>].map((cell, col) => <td key={receiptColumns[col]} className="flex min-w-0 justify-between gap-2 px-1 py-1 [overflow-wrap:anywhere] sm:table-cell sm:py-[9px] sm:first:pl-2.5 print:table-cell print:py-[9px] print:first:pl-2.5"><span className="font-semibold sm:hidden print:hidden" aria-hidden="true">{receiptColumns[col]}</span>{cell}</td>)}
        </tr>)}</tbody>
      </table></section>
      <section className="break-inside-avoid"><h3 className={sectionTitle}>D. REMARKS</h3><div className="flex min-h-[108px] flex-col justify-between gap-2.5 border border-[#9ca3af] px-3 py-2.5 text-[11px] leading-4 text-[#374151]"><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{filled ? remarks || (recorded ? 'No additional remarks recorded.' : '') : ''}</p><div className={`border-b border-[#9ca3af] ${recorded ? 'mb-4' : ''}`} /></div></section>
      <section className="break-inside-avoid"><h3 className={sectionTitle}>E. SIGNATURES &amp; APPROVALS</h3><div className="grid gap-3 sm:grid-cols-3 print:grid-cols-3">{signatureRoles.map((role, i) => <div key={role} className="grid content-start gap-1.5 pt-1.5 text-[10px] leading-3 [overflow-wrap:anywhere] sm:pr-3 print:pr-3">
        <p className="font-bold">{role}</p><p className="flex min-h-[26px] items-end border-b border-[#5e697a] pb-[3px] text-[9px] font-medium text-[#5b616c]">{filled ? signatures[i] || (recorded ? 'Signature not recorded' : '') : ''}</p><p className="text-[9px] font-medium text-[#5b616c]">Signature over Printed Name</p>
        <p className="text-[#374151]">{i === 0 && employeeName ? recorded ? employeeName : `${employeeName} · ${employeeId}` : filled ? signatures[i] || 'Name not recorded' : 'Printed Name & Position'}</p><p className="text-[#4b5563]">{recorded ? `Date: ${signatures[i] ? formatDate(recordedOn || date) : 'Not recorded'}` : 'Date: _____ / _____ / 20_____'}</p>
      </div>)}</div></section>
    </article>
  </>
}

function legacyField(notes: string, label: string) {
  return notes.split(' · ').find(part => part.startsWith(`${label}: `))?.slice(label.length + 2) || ''
}

export function CompletedReceipt({ inventory, record, back }: { inventory: Inventory; record: Activity; back: () => void }) {
  const employee = inventory.employees.find(e => e.id === record.employee)
  const { receipt, notes = '' } = record
  const group = receipt ? inventory.activity.filter(a => a.type === 'Returned' && a.receipt?.id === receipt.id) : [record]
  return <PaperReceipt employeeName={receipt?.employeeName || nameFor(inventory, record.employee)} employeeId={record.employee}
    company={record.company} address={receipt?.address ?? legacyField(notes, 'Address')} department={receipt?.department || legacyField(notes, 'Department') || employee?.department || ''}
    signatures={receipt?.signatures ?? [legacyField(notes, 'Returned by'), legacyField(notes, 'Received by'), legacyField(notes, 'Noted by')]}
    reference={receipt?.reference || legacyField(notes, 'Return sheet') || record.ticket || ''} date={record.date} verified={!!record.verified}
    reviewReference={receipt?.reviewReference} recordedOn={receipt?.recordedOn} contact={receipt?.contact} exportAsset={record.asset}
    items={group.map(a => ({ asset: a.asset, name: a.device, category: a.category || categoryFor(a.device), condition: a.condition || '', quantity: a.quantity || 1 }))}
    remarks={receipt?.remarks ?? (notes.includes('Address: ') ? '' : notes)} filled recorded back={back} backLabel="Back to Return Devices" />
}

export default function Returns({ inventory, onExport }: { inventory: Inventory; onExport: (record: Activity) => void }) {
  const [expanded, setExpanded] = useState(true)
  const recent = inventory.activity.filter(x => x.type === 'Returned').reverse().sort((a, b) => b.date.localeCompare(a.date))
  return <section className={`${panel} px-5 py-3 print:hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold">Recent returned devices</h2><p className="text-[13px] text-muted">{recent.length} recorded {recent.length === 1 ? 'return' : 'returns'} · Newest first</p></div><ListToggle expanded={expanded} controls="recent-returns" onToggle={() => setExpanded(!expanded)} /></div>
      <div id="recent-returns" hidden={!expanded} className="mt-3">{recent.length ? <ul className="divide-y divide-line rounded border border-line">{recent.map(a => <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-1.5"><div><p className="text-sm font-semibold">{a.device} · {a.asset}</p><p className="text-[13px] text-muted">{nameFor(inventory, a.employee)} · {a.company} · {formatDate(a.date)} · Condition: {a.condition || 'Not recorded'} · Ticket ID: {a.ticket || 'Not recorded'}</p></div><div className="ml-auto flex items-center gap-2"><Badge tone="green">{a.verified ? 'Verified · Recorded' : 'Recorded'}</Badge><Disclosure label={`Completed return options · ${a.asset}`} returnActions><Button className="min-h-11 justify-start" onClick={() => onExport(a)}>Download completed return PDF</Button><Button className="min-h-11">Cancel</Button></Disclosure></div></li>)}</ul> : <p className="text-sm text-muted">No returns have been recorded in this workspace yet.</p>}</div>
    </section>
}
