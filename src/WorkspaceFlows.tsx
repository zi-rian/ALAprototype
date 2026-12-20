import { useEffect, useRef, useState, type FormEvent, type Ref } from 'react'
import { formatDate, returnStatus, status, today, type Activity, type Device, type Employee, type Inventory } from './inventory'
import { Asset, Badge, Button, Label, Modal, Table, field, panel } from './ui'

export const accounts = [
  { role: 'Administrator', email: 'admin@example.com' },
  { role: 'HR Personnel', email: 'hr@example.com' },
] as const
export type Role = (typeof accounts)[number]['role']

export function AccountPicker({ heading, select }: { heading: Ref<HTMLHeadingElement>; select: (role: Role) => void }) {
  return <div className="min-h-dvh bg-[#f6f6f6]">
    <header className="flex flex-wrap items-center justify-between gap-2 bg-white px-[var(--gutter)] py-5"><span className="font-bold">Device Management</span><span className="text-[13px] font-medium text-muted">Inventory workspace</span></header>
    <main className="mx-auto grid w-full max-w-[746px] gap-6 px-4 pt-4 pb-10">
      <div className="grid justify-items-center gap-1"><Asset file="cdbca788b3959e54.png" alt="ALA Group" fallback="ALA Group" className="h-[clamp(160px,17.8vw,242px)] w-[280px] max-w-full object-cover" /><p className="text-center text-[13px] font-bold text-accent">DRIVEN BY VARIETY, UNITED IN EXCELLENCE</p></div>
      <div className="grid gap-1.5"><p className="text-xs font-semibold text-muted">ACCOUNT ACCESS</p><h1 ref={heading} tabIndex={-1} className="text-[clamp(26px,2.8vw,32px)] leading-tight font-bold">Sign in to Device Management</h1><p className="text-sm text-muted">Choose an account to open your device management workspace.</p></div>
      <div className="grid gap-4 sm:grid-cols-2">{accounts.map(account => <section className={`${panel} grid gap-3 p-[22px]`} key={account.role}><div><h2 className="text-[19px] font-semibold">{account.role}</h2><p className="text-[13px] font-medium">{account.email}</p><p className="mt-1 text-sm text-muted">Manage devices, employees, assignments, returns, and logs.</p></div><Button primary className="min-h-11 w-full" onClick={() => select(account.role)}>Sign in as {account.role}</Button></section>)}</div>
      <p className="text-[13px] text-muted">Demo accounts only. No credentials are collected.</p>
    </main>
  </div>
}

export function AssignmentForm({ employees, devices, initialDevice = '', error, save, cancel, addDevice }: {
  employees: Employee[]; devices: Device[]; initialDevice?: string; error: string
  save: (employee: Employee, device: Device, date: string, ticket: string) => void; cancel: () => void; addDevice: () => void
}) {
  const [employeeId, setEmployee] = useState(employees.find(e => e.id === 'EMP-1078')?.id ?? employees[0]?.id ?? '')
  const [asset, setAsset] = useState(initialDevice)
  const available = devices.filter(d => !d.holder)
  const employee = employees.find(e => e.id === employeeId)
  const device = available.find(d => d.id === asset)
  const [date, setDate] = useState(() => (device?.updated || '') > today() ? device!.updated : today())
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (employee && device && date) save(employee, device, date, String(new FormData(e.currentTarget).get('ticket') || '').trim())
  }
  return <form onSubmit={submit} className={`${panel} grid gap-4 p-5 sm:p-6`}>
    <h2 className="text-[19px] font-semibold">Assignment details</h2>
    <p className="text-[13px] text-muted">Select an inventory device and issue date to save the assignment.</p>
    <div className="grid max-w-[680px] gap-4 sm:grid-cols-2">
      <Label name="Employee"><select className={field} value={employeeId} onChange={e => setEmployee(e.target.value)} required><option value="">Select employee</option>{employees.map(e => <option key={e.id} value={e.id}>{e.name} · {e.id}</option>)}</select></Label>
      <Label name="Company / branch"><input className={field} value={employee?.company || ''} readOnly /></Label>
      <Label name="Quantity issued"><input className={field} value="1 unit" readOnly /></Label>
      <Label name="Ticket ID"><input className={field} name="ticket" placeholder="ASG-2026-090" maxLength={50} /></Label>
      <Label name="Inventory device"><select className={field} value={asset} onChange={e => {
        setAsset(e.target.value)
        const latest = available.find(d => d.id === e.target.value)?.updated
        if (latest && latest > date) setDate(latest)
      }} required><option value="">Select an available device</option>{available.map(d => <option key={d.id} value={d.id}>{d.name} · {d.id}</option>)}</select></Label>
      <Label name="Date assigned"><input className={field} type="date" value={date} min={device?.updated} onChange={e => setDate(e.target.value)} required /></Label>
    </div>
    {!available.length && <p className="text-sm text-muted">No devices are available. <button className="min-h-11 font-semibold text-accent underline" type="button" onClick={addDevice}>Add a device</button> or record a return first.</p>}
    <p className="text-[13px] text-muted">The device will appear as waiting to be returned after it is issued.</p>
    {error && <p className="text-sm font-semibold text-accent" role="alert">{error}</p>}
    <div className="flex flex-wrap justify-end gap-2"><Button onClick={cancel}>Cancel</Button><Button primary type="submit" disabled={!device || !employee || !date}>Save assignment</Button></div>
  </form>
}

export function EmployeeTimeline({ employee, activity, close, devices, history }: { employee: Employee; activity: Activity[]; close: () => void; devices: () => void; history: () => void }) {
  const events = activity.filter(a => a.employee === employee.id && (a.type === 'Assigned' || a.type === 'Returned')).reverse().sort((a, b) => b.date.localeCompare(a.date))
  const showDevices = employee.id === 'EMP-1024'
  return <Modal title="Employee details" timeline close={close}>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13px] text-muted">{employee.name} · {employee.id} · {employee.department} · {employee.company}</p>
      {showDevices && <div className="flex flex-wrap gap-2"><Button onClick={devices}>View device inventory</Button><Button onClick={close}>Close details</Button></div>}
    </div>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-[15px] font-semibold">Device activity</h3><p className="text-xs text-muted">{events.length} {events.length === 1 ? 'event' : 'events'} · Newest first</p></div>
    <div className={panel}><Table columns={['Date', 'Device', 'Event']} empty="No assignments or returns have been recorded for this employee." rows={events.map(a => [
      formatDate(a.date), <><strong>{a.device}</strong><div className="text-xs text-muted">{a.asset}</div></>,
      <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${a.type === 'Assigned' ? 'bg-[#eaf0fa] text-[#244e84]' : 'bg-[#dff2e7] text-[#24613d]'}`}>{a.type}</span>,
    ])} /></div>
    <div className="mt-3 flex flex-wrap gap-2"><Button onClick={history}>Per-employee history</Button>{!showDevices && <Button onClick={close}>Close details</Button>}</div>
  </Modal>
}

const sampleRange = { from: '2026-11-01', to: '2026-12-11' }
const rangeLabel = ({ from, to }: typeof sampleRange) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).formatRange(new Date(`${from}T12:00:00`), new Date(`${to}T12:00:00`))

export function EmployeeHistory({ inventory, initialEmployee }: { inventory: Inventory; initialEmployee: string }) {
  const [employeeId, setEmployee] = useState(initialEmployee)
  const [range, setRange] = useState<typeof sampleRange | null>(null)
  const [picker, setPicker] = useState<'employee' | 'range' | null>(null)
  const [show, setShow] = useState(false)
  const result = useRef<HTMLHeadingElement>(null)
  const employee = inventory.employees.find(e => e.id === employeeId)
  const rows = employee && range ? [...inventory.activity].reverse().filter(a => a.employee === employee.id && a.date >= range.from && a.date <= range.to).sort((a, b) => b.date.localeCompare(a.date)) : []
  const choice = 'grid min-h-11 gap-1 rounded-md border border-line bg-[#f8f8f8] px-3 py-2.5 text-left text-sm hover:bg-[#eee]'
  function selectRange(next: typeof sampleRange) { setRange(next); setShow(false); setPicker(null) }
  useEffect(() => { if (show) result.current?.focus() }, [show])
  return <>
    <section className={`${panel} grid gap-3.5 p-5`} aria-labelledby="report-filters">
      <div><h2 id="report-filters" className="text-[17px] font-semibold leading-[25px]">Filter by employee</h2><p className="mt-1 text-[13px] text-muted">Choose an employee and date range to see their device activity.</p></div>
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        {([['employee', 'Employee', employee ? `${employee.name} · ${employee.id}` : 'Select an employee'], ['range', 'Date range', range ? rangeLabel(range) : 'Select a date range']] as const).map(([id, label, value]) => <div className="grid min-w-0 gap-1.5" key={id}><span id={`${id}-label`} className="text-[13px] font-semibold">{label}</span><button id={`${id}-value`} type="button" aria-labelledby={`${id}-label ${id}-value`} aria-haspopup="dialog" disabled={id === 'range' && !employee} className={`${field} flex min-h-11 items-center justify-between gap-3 text-left`} onClick={() => setPicker(id)}>{value}<Asset file="1ae201f148ae7479.svg" fallback="⌄" className="shrink-0" /></button></div>)}
        <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2 lg:col-span-1">{(employee || range) && <Button className="min-h-11 border-transparent" onClick={() => { setEmployee(''); setRange(null); setShow(false); document.getElementById('employee-value')?.focus() }}>Clear filters</Button>}<Button className="min-h-11 disabled:border-line disabled:bg-[#f2f2f2] disabled:text-muted" primary disabled={!employee || !range} onClick={() => { if (show) result.current?.focus(); else setShow(true) }}>View report</Button></div>
      </div>
    </section>
    {show && employee && range ? <section className={panel} aria-labelledby="employee-report">
      <div className="flex flex-wrap justify-between gap-3 p-5"><div><h2 id="employee-report" ref={result} tabIndex={-1} className="text-[19px] font-semibold">{employee.name}</h2><p className="mt-1 text-[13px] text-muted">{employee.id} · {employee.company}</p></div><div className="text-[13px] sm:text-right"><p className="font-semibold">{rangeLabel(range)}</p><p className="mt-1 text-muted">{rows.length} {rows.length === 1 ? 'record' : 'records'} · Newest first</p></div></div>
      <Table columns={['Date ↓', 'Ticket ID', 'Device', 'Activity', 'Return status']} empty="No device activity was recorded for this employee in the selected date range." rows={rows.map(a => {
        const state = returnStatus(a, inventory.activity)
        return [<>{formatDate(a.date)}<div className="text-xs text-muted">Time not recorded</div></>, a.ticket || <span className="text-muted">Not recorded</span>, <strong>{a.device} · {a.asset || 'Unassigned'}</strong>, a.label || a.type, <Badge tone={state === status.waiting ? 'warning' : state === status.returned ? 'green' : 'neutral'}>{state}</Badge>]
      })} />
    </section> : <section className={`${panel} grid gap-1.5 px-5 py-[45px] text-center`} aria-live="polite"><h2 className="text-base font-semibold">No report to display yet</h2><p className="text-[13px] text-muted">{!employee ? 'Select an employee to get started.' : !range ? 'Choose a date range to continue.' : 'Select View report to see the device activity.'}</p></section>}
    {picker === 'employee' && <Modal picker title="Choose an employee" close={() => setPicker(null)}><p className="mb-3 text-sm text-muted">Select an employee to see their recorded devices.</p><div className="grid gap-2">{inventory.employees.filter(e => !e.archived || inventory.activity.some(a => a.employee === e.id)).map(e => <button key={e.id} type="button" className={choice} onClick={() => { setEmployee(e.id); setShow(false); setPicker(null) }}><strong>{e.name}</strong><span className="text-muted">{e.id} · {e.company}{e.archived ? ' · Archived' : ''}</span></button>)}{!inventory.employees.length && <p className="text-sm text-muted">No employees on file.</p>}</div></Modal>}
    {picker === 'range' && <Modal picker title="Choose a date range" close={() => setPicker(null)}>
      <p className="mb-3 text-sm text-muted">Select the start and end dates for the report.</p>
      <button type="button" className={`${choice} w-full`} onClick={() => selectRange(sampleRange)}><strong>{rangeLabel(sampleRange)}</strong><span className="text-muted">From {formatDate(sampleRange.from)} · To {formatDate(sampleRange.to)}</span></button>
      <form className="mt-4 grid gap-3" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); const from = String(data.get('from')); const to = String(data.get('to')); if (from <= to) selectRange({ from, to }); else { const end = e.currentTarget.elements.namedItem('to') as HTMLInputElement; end.setCustomValidity('Choose an end date on or after the start date.'); end.reportValidity() } }}>
        <div className="grid gap-2 sm:grid-cols-2" onChange={e => { const end = e.currentTarget.closest('form')?.elements.namedItem('to') as HTMLInputElement | null; end?.setCustomValidity('') }}><Label name="Start date"><input type="date" name="from" className={field} defaultValue={range?.from} required /></Label><Label name="End date"><input type="date" name="to" className={field} defaultValue={range?.to} required /></Label></div>
        <Button className="min-h-11 justify-self-end" primary type="submit">Apply date range</Button>
      </form>
    </Modal>}
  </>
}

export function ReviewEdit({ title, summary, label, current, sample, close, save }: { title: string; summary: string; label: string; current: string; sample?: string; close: () => void; save: (value: string) => void }) {
  const [value, setValue] = useState(current)
  const [review, setReview] = useState(false)
  const step = useRef<HTMLParagraphElement>(null)
  const changedStep = useRef(false)
  useEffect(() => {
    if (changedStep.current) step.current?.focus()
    changedStep.current = true
  }, [review])
  return <Modal title={review ? 'Confirm changes' : title} review close={close}>
    <div className="grid gap-4">
      <p ref={step} tabIndex={-1} className="text-[13px] font-medium text-muted">{summary}</p>
      <div className="grid gap-1 rounded bg-[#f7f7f7] px-3 py-2.5"><p className="text-xs font-medium text-muted">{review ? `Current ${label.toLowerCase()}` : `${label} · current value`}</p><p className="break-words text-sm font-semibold">{current}</p></div>
      {review ? <>
        <div className="grid gap-1 rounded bg-[#e8f5eb] px-3 py-2.5"><p className="text-xs font-medium text-muted">New {label.toLowerCase()}</p><p className="break-words text-sm font-semibold">{value.trim()}</p></div>
        <p className="text-[13px] text-muted">Nothing changes until you confirm.</p>
        <div className="flex flex-wrap justify-end gap-2"><Button onClick={() => setReview(false)}>Back to edit</Button><Button primary onClick={() => save(value.trim())}>Confirm changes</Button></div>
      </> : <form className="grid gap-4" onSubmit={e => { e.preventDefault(); if (value.trim() && value.trim() !== current) setReview(true) }}>
        {sample && sample !== current && <><p className="text-[13px] text-muted">Choose the sample replacement below, then review the change before saving.</p><button type="button" className="grid gap-1 rounded border border-[#edbfc2] bg-[#fceded] px-3 py-2.5 text-left hover:bg-[#f9dcdc]" onClick={() => { setValue(sample); setReview(true) }}><span className="text-xs font-medium text-muted">Use sample replacement</span><span className="text-sm font-semibold">{sample}</span></button></>}
        <Label name={label}><input className={field} value={value} onChange={e => setValue(e.target.value)} required maxLength={120} /></Label>
        <div className="flex flex-wrap justify-end gap-2"><Button onClick={close}>Cancel</Button><Button primary type="submit" disabled={!value.trim() || value.trim() === current}>Review changes</Button></div>
      </form>}
    </div>
  </Modal>
}
