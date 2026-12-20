import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { availableUnits, companies, deviceIcons, deviceStatus, employeeIcons, hrEmployeeIcons, formatDate, historyIcons, issueUnit, latestReturn, loadInventory, nameFor, returnedDeviceIcons, returnStatus, status, storageKey, today, type Activity, type Device, type Employee, type Inventory } from './inventory'
import Returns, { CompletedReceipt, Receipt } from './Returns'
import JobOrders from './JobOrders'
import { Asset, Badge, Button, Disclosure, Label, ListToggle, Modal, Table, buttonClass, field, panel } from './ui'
import { AccountPicker, AssignmentForm, EmployeeHistory, EmployeeTimeline, ReviewEdit, type Role } from './WorkspaceFlows'

const sections = [
  { label: 'Navigation', links: [['dashboard', 'Dashboard']] },
  { label: 'Records', links: [['employees', 'Employee'], ['devices', 'Devices']] },
  { label: 'Activity', links: [['assignments', 'Assign Devices'], ['returns', 'Return Devices'], ['history', 'Devices Log History'], ['job-orders', 'Job Order Requests']] },
]
const pages = {
  dashboard: ['Dashboard', 'Track employee devices, inventory, assignments, and returns.'],
  employees: ['Employee Inventory', 'Select an employee to see their assigned and returned device history.'],
  devices: ['Device Inventory', 'See which devices are assigned and who holds them.'],
  history: ['Devices Log History', 'Review assignments, inventory checks, and verified returns.'],
  'job-orders': ['Job Order Request Portal', 'Prepare IT-related material and parts requests or equipment repair requests for the ALA Group IT Department.'],
  'employee-history': ['Devices Log History', 'Review assignments, inventory checks, and verified returns.'],
  assignments: ['Assign Devices', 'Record and review devices issued to employees.'],
  'add-assignment': ['Add assigned device', 'Record an inventory device issued to an employee.'],
  returns: ['Return Devices', 'Register a device return or review recently returned equipment.'],
  'return-registration': ['Employee Return Registration', 'Register the returning employee and prepare the paper receipt before reviewing the return.'],
  'return-review': ['Device Return Review', 'Register a returning employee, issue the IT Equipment Return Receipt sheet, and log verified returns in Devices Log History.'],
  'return-receipt': ['IT Equipment Return Receipt Sheet', 'Printable hand-fill receipt for returning company-issued IT assets.'],
  'return-review-preview': ['Filled-out return preview', 'Preview the current return review before recording it.'],
  'completed-return': ['Completed return PDF', 'Preview and export the recorded return.'],
  'add-employee': ['Add employee', 'Create an employee record before assigning company equipment.'],
  'add-device': ['Add device', 'Register an asset first. An unassigned device is available for a later handoff.'],
  'add-record': ['Add inventory record', 'Log an inventory check against the employee and device already on record.'],
  'signed-out': ['Signed out', 'This standalone workspace uses local records and does not connect to an identity provider.'],
} as const
type Page = keyof typeof pages
type Overlay = { type: 'sample' } | { type: 'assigned' | 'edit-employee' | 'remove-employee'; employee: Employee } | { type: 'return'; asset?: string } | { type: 'record' | 'edit-record'; record: Activity } | { type: 'delete' | 'device' | 'edit-device'; device: Device }
const getPage = (): Page => {
  const path = window.location.hash.slice(1).split('/')[0]
  return Object.hasOwn(pages, path) ? path as Page : 'dashboard'
}
const menuClass = 'min-h-11 w-full rounded px-3 text-left text-sm hover:bg-[#f2f2f2] disabled:cursor-not-allowed disabled:text-muted'
const actionDate = (date: string) => <><div>{formatDate(date)}</div>{date && <span className="text-xs text-muted">Time not recorded</span>}</>
function CardHeading({ title, children, extra }: { title: string; children?: ReactNode; extra?: ReactNode }) {
  return <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-[19px] font-semibold leading-[26px]">{title}</h2>{children && <div className="mt-1 text-[13px] text-muted">{children}</div>}</div>{extra}</div>
}

function Toolbar({ children, actions }: { children: ReactNode; actions: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-[13px] text-muted">{children}</p><div className="flex flex-wrap gap-2">{actions}</div></div>
}

export default function App() {
  const [inventory, setInventory] = useState(loadInventory)
  const [page, setPage] = useState(getPage)
  const [role, setRole] = useState<Role>(() => {
    try { return sessionStorage.getItem('ala-demo-role') === 'HR Personnel' ? 'HR Personnel' : 'Administrator' }
    catch { return 'Administrator' }
  })
  const [assignmentAsset, setAssignmentAsset] = useState('')
  const [dissolve, setDissolve] = useState(false)
  const [overlay, open] = useState<Overlay | null>(null)
  const [query, setQuery] = useState('')
  const [company, setCompany] = useState('')
  const [deviceCompany, setDeviceCompany] = useState('')
  const [assignmentExpanded, setAssignmentExpanded] = useState(false)
  const [completedReturnId, setCompletedReturnId] = useState(() => window.location.hash.split('/')[1] || '')
  const [quantity, setQuantity] = useState(2)
  const [removedDevice, setRemovedDevice] = useState<Device | null>(null)
  const [filter, setFilter] = useState('All Records')
  const [notice, setNotice] = useState('')
  const [storageError, setStorageError] = useState(false)
  const [oldest, setOldest] = useState(false)
  const [formError, setFormError] = useState('')
  const [reportEmployee, setReportEmployee] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)

  useEffect(() => {
    const change = () => { setPage(getPage()); setCompletedReturnId(window.location.hash.split('/')[1] || ''); setDissolve(false); open(null); setNotice(''); setFormError(''); setRemovedDevice(null); setQuantity(2) }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return }
    heading.current?.focus()
    window.scrollTo(0, 0)
  }, [page])

  function go(next: Page, detailId = '') {
    open(null); setFormError(''); setNotice(''); setRemovedDevice(null)
    if (next === 'add-device') setQuantity(2)
    if (next !== page) {
      setDissolve(page === 'employees' && next === 'devices')
      window.history.pushState(null, '', `#${next}${detailId ? `/${detailId}` : ''}`)
      setPage(next)
    }
  }
  function enterWorkspace(nextRole: Role) {
    setRole(nextRole)
    try { sessionStorage.setItem('ala-demo-role', nextRole) } catch { /* The selected demo view still works for this mount. */ }
    setQuery(''); setCompany(''); setDeviceCompany(''); setFilter('All Records'); setOldest(false)
    setAssignmentExpanded(false)
    go('dashboard')
  }
  function startAssignment(asset = '') {
    setAssignmentAsset(asset)
    go('add-assignment')
  }
  function saveAssignment(employee: Employee, device: Device, date: string, ticket: string) {
    if (device.holder || date < device.updated) { setFormError('Choose an available device and a date no earlier than its latest activity.'); return }
    if (ticket && inventory.activity.some(a => a.type === 'Assigned' && a.ticket?.toLowerCase() === ticket.toLowerCase())) { setFormError('This assignment ticket ID is already in use.'); return }
    const entry: Activity = { id: crypto.randomUUID(), asset: device.id, device: device.name, employee: employee.id, company: employee.company, date, type: 'Assigned', quantity: 1, ticket }
    go('assignments')
    save({ ...inventory, devices: issueUnit(inventory, device, employee.id, date), activity: [...inventory.activity, entry] }, 'Device assigned.')
  }
  function save(next: Inventory, message: string) {
    setInventory(next)
    setRemovedDevice(null)
    try { localStorage.setItem(storageKey, JSON.stringify(next)); setStorageError(false) }
    catch { setStorageError(true) }
    setNotice(message)
  }
  function saveReturns(records: Activity[]) {
    const ids = new Set(records.map(r => r.asset))
    const linkedRecords = records.map(record => ({ ...record, ticket: record.ticket || [...inventory.activity].reverse().find(a => a.type === 'Assigned' && a.asset === record.asset && a.employee === record.employee)?.ticket }))
    const devices = inventory.devices.map(d => ids.has(d.id) ? { ...d, holder: '', updated: [d.updated, records.find(r => r.asset === d.id)!.date].sort()[1], use: 'Not in use' as const } : d)
    open(null)
    if (page === 'return-review') go('history')
    if (page === 'history' || page === 'return-review') { setFilter(status.returned); setOldest(false) }
    save({ ...inventory, devices, activity: [...inventory.activity, ...linkedRecords] }, `${records.length === 1 ? 'Return' : 'Returns'} recorded in Devices Log History.`)
  }

  const activeEmployees = inventory.employees.filter(e => !e.archived)
  const matchingEmployees = activeEmployees.filter(e => (!company || e.company === company) && `${e.id} ${e.name}`.toLowerCase().includes(query.trim().toLowerCase()))
  const matchingDevices = [...inventory.devices].reverse().filter(d => !deviceCompany || d.company === deviceCompany).sort((a, b) => b.updated.localeCompare(a.updated))
  const orderedActivity = [...inventory.activity].reverse().sort((a, b) => (oldest ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)))
  const matchingActivity = orderedActivity.filter(a => filter === 'All Records' || returnStatus(a, inventory.activity) === filter)
  const assignments = [...inventory.activity].reverse().filter(a => a.type === 'Assigned').sort((a, b) => b.date.localeCompare(a.date))
  const lastAssignment = assignments[0]
  const lastEmployee = inventory.employees.find(e => e.id === lastAssignment?.employee)
  const parentPages: Partial<Record<Page, Page>> = { 'add-device': 'devices', 'add-employee': 'employees', 'add-record': 'history', 'add-assignment': 'assignments', 'employee-history': 'history', 'return-registration': 'returns', 'return-review': 'returns', 'return-receipt': 'returns' }
  const currentSection = parentPages[page] || page
  const paper = page === 'return-receipt' || page === 'return-review-preview' || page === 'completed-return'
  const completedReturn = inventory.activity.find(a => a.id === completedReturnId && a.type === 'Returned')
  const companySelect = (initial = 'Nissan') => <select className={field} name="company" defaultValue={initial}>{companies.map(c => <option key={c}>{c}</option>)}</select>
  const employeeSelect = (initial = '') => <select className={field} name="employee" defaultValue={initial} required><option value="">Select employee</option>{activeEmployees.map(e => <option key={e.id} value={e.id}>{e.name} · {e.id}</option>)}</select>
  const accountIcons = role === 'HR Personnel' ? hrEmployeeIcons : employeeIcons
  function activityActions(a: Activity, edit = false) {
    const device = inventory.devices.find(d => d.id === a.asset)
    return <div className="flex flex-wrap items-center justify-end gap-1">
      {a.asset ? <Disclosure label={`More actions for ${a.asset}, ${a.label || a.type}`} icon={historyIcons[a.asset]}>
        <button className={menuClass} onClick={() => open({ type: 'record', record: a })}>View record</button>
        {returnStatus(a, inventory.activity) === status.waiting && device?.holder === a.employee && <button className={menuClass} onClick={() => open({ type: 'return', asset: a.asset })}>Record return</button>}
        {edit && a.type === 'Condition checked' && <button className={menuClass} onClick={() => open({ type: 'edit-record', record: a })}>Edit log entry</button>}
      </Disclosure> : <Button onClick={() => open({ type: 'record', record: a })}>View</Button>}
      {edit && a.id === 'check-1' && <Button aria-label={`Edit log entry for ${a.asset}`} onClick={() => open({ type: 'edit-record', record: a })}>Edit</Button>}
    </div>
  }

  function saveForm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const get = (key: string) => String(data.get(key) ?? '').trim()
    const id = get('id').toUpperCase()
    if (page === 'add-employee' || page === 'add-device') {
      const employee = page === 'add-employee'
      if (!id || !get('name') || (employee && !get('department'))) { setFormError('Enter all required details.'); return }
      if ((employee ? inventory.employees : inventory.devices).some(x => x.id === id) || (!employee && inventory.activity.some(a => a.asset === id))) { setFormError('That ID is already on file. Enter a unique ID.'); return }
      if (employee) {
        setQuery(''); setCompany(''); go('employees')
        save({ ...inventory, employees: [...inventory.employees, { id, name: get('name'), department: get('department'), company: get('company') }] }, 'Employee saved.')
      } else {
        if (deviceCompany) setDeviceCompany(get('company'))
        go('devices'); save({ ...inventory, devices: [...inventory.devices, { id, name: get('name'), company: get('company'), holder: '', assigned: '', updated: today(), use: 'Not in use', quantity }] }, `Device added · ${get('name')} · ${id} was added to ${get('company')} inventory (${quantity} ${quantity === 1 ? 'unit' : 'units'}).`)
      }
      return
    }
    const device = inventory.devices.find(d => d.id === get('asset'))
    const employee = inventory.employees.find(x => x.id === get('employee'))
    if (!device || !employee) { setFormError('Select an employee and device.'); return }
    if (get('activity') === 'Condition checked' && device.holder !== employee.id) { setFormError('Select the employee currently assigned to this device.'); return }
    if (get('activity') === 'Condition checked' && get('date') < device.assigned) { setFormError('The check cannot be dated before the device was assigned.'); return }
    const record: Activity = { id: crypto.randomUUID(), asset: get('activity') === 'Requested' ? '' : device.id, device: device.name, employee: employee.id, company: get('company'), date: get('date'), type: get('activity') === 'Requested' ? 'Requested' : 'Condition checked', notes: get('notes'), ticket: get('ticket') }
    setFilter('All Records'); go('history')
    save({ ...inventory, activity: [...inventory.activity, record], devices: inventory.devices.map(d => d.id === record.asset && record.date > d.updated ? { ...d, updated: record.date } : d) }, 'Inventory record saved.')
  }

  if (page === 'signed-out') return <AccountPicker heading={heading} select={enterWorkspace} />

  return <div className={`min-h-dvh ${paper ? 'bg-white print:min-h-0' : 'md:grid md:grid-cols-[clamp(172px,17.06vw,232px)_minmax(0,1fr)]'} ${dissolve ? 'motion-safe:animate-workspace-dissolve' : ''}`} onAnimationEnd={() => setDissolve(false)}>
    <a href="#main-content" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:absolute" onClick={e => { e.preventDefault(); heading.current?.focus() }}>Skip to content</a>
    {!paper && <aside className="flex flex-col justify-between gap-8 border-line bg-[#f2f2f2] p-3 md:border-r md:px-4 md:pt-7 md:pb-6 print:hidden">
      <div className="grid gap-3 md:gap-8">
        <div className="flex items-center gap-3 px-3 md:block">
          <Asset file="c3a4416a0c3424b6.png" alt="ALA Group" fallback="ALA Group" className="size-12 object-contain md:mb-2" />
          <div><p className="text-base font-bold leading-5">Device Management</p><p className="mt-0.5 text-xs text-muted">{role} workspace</p></div>
        </div>
        <nav aria-label="Workspace navigation" className="grid gap-3 md:gap-5">{sections.map(section => <div className="flex flex-wrap gap-1 md:grid" key={section.label}><p className="w-full px-3 pb-1 text-xs font-bold tracking-[1px] text-ink uppercase">{section.label}</p>{section.links.filter(([id]) => id !== 'job-orders' || role === 'Administrator').map(([id, label]) => <a key={id} href={`#${id}`} aria-current={currentSection === id ? 'page' : undefined} onClick={e => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); if (id === 'employees' && page === 'employees') { setQuery(''); setCompany('') } go(id as Page) } }} className={`flex min-h-11 items-center rounded px-3 text-sm ${currentSection === id ? 'bg-accent font-semibold text-white' : 'font-medium text-[#444] hover:bg-white'}`}>{label}</a>)}</div>)}</nav>
      </div>
      <div className="border-t border-line px-3 pt-4"><p className="hidden text-[13px] font-semibold md:block">{role}</p><p className="mt-1 hidden text-xs text-muted md:block">Company device inventory</p>{import.meta.env.VITE_PORTABLE !== 'true' && <a className="inline-flex min-h-11 items-center text-[13px] font-semibold text-muted underline" href={`${import.meta.env.BASE_URL}device-management-source.zip`} download>Download VS Code files</a>}</div>
    </aside>}
    <div className="min-w-0">
      {!paper && <header className="flex min-h-[58px] flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-[var(--gutter)] py-2 print:hidden"><p className="flex flex-wrap items-center gap-2 text-[13px]"><span className="text-muted">{page === 'job-orders' ? 'Activity' : 'Workspace'}</span><span className="text-muted">/</span><span className="font-medium">{page === 'job-orders' ? 'Job Order Requests' : ['returns', 'history', 'assignments'].includes(currentSection) ? pages[page][0] : 'Inventory'}</span></p><div className="flex items-center gap-2.5"><Badge>{role}</Badge><Button onClick={() => go('signed-out')}>Sign out</Button></div></header>}
      <main id="main-content" className={`grid min-w-0 ${paper ? 'print:block' : `px-[var(--gutter)] pt-[clamp(20px,2.2vw,30px)] pb-8 ${currentSection === 'returns' ? 'gap-3.5' : page === 'job-orders' ? 'gap-[18px]' : 'gap-6'}`}`}>
        <div className={paper ? 'sr-only' : 'flex flex-wrap items-center justify-between gap-3'}><div><h1 ref={heading} tabIndex={-1} className={`leading-tight font-bold ${currentSection === 'returns' ? 'text-[28px]' : 'text-[clamp(26px,2.8vw,32px)]'}`}>{pages[page][0]}</h1><p className="mt-1.5 text-sm leading-5 text-muted">{page === 'employees' && role === 'HR Personnel' ? 'Find employees and review the company devices assigned to them.' : pages[page][1]}</p></div>{page === 'returns' && <Button className="min-h-11" primary onClick={() => go('return-registration')}>Start return registration</Button>}</div>
        {notice && <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#b2dcc2] bg-[#eff9f3] px-4 py-2 text-sm text-[#135639] print:hidden"><p role="status">{notice}</p>{page === 'devices' && removedDevice && <Button className="min-h-11" onClick={() => {
          if (inventory.devices.some(d => d.id === removedDevice.id)) return
          save({ ...inventory, devices: [...inventory.devices, removedDevice] }, `Device restored · ${removedDevice.id} is available for assignment.`)
          heading.current?.focus()
        }}>Undo</Button>}</div>}
        {storageError && <p role="alert" className="text-sm text-[#a01c1c] print:hidden">Browser storage is unavailable. Changes will be lost when you reload.</p>}

        {page === 'job-orders' && (role === 'Administrator' ? <JobOrders /> : <div className={`${panel} grid justify-items-start gap-3 p-5 text-sm`}><p>Job Order Requests is available in the Administrator demo view.</p><Button className="min-h-11" onClick={() => go('dashboard')}>Back to Dashboard</Button></div>)}

        {page === 'dashboard' && <>
          <div className="grid gap-4 sm:grid-cols-3">
            {([
              ['Employee Inventory', activeEmployees.length, 'employees in the directory', 'Browse employees', 'employees'],
              ['Device Inventory', inventory.devices.length, 'device records on file', 'Browse devices', 'devices'],
              ['Assign Devices', assignments.length, 'recorded assignments', 'Assign devices', 'assignments'],
            ] as const).map(([title, count, copy, label, href], i) => <section key={title} className={`${panel} grid content-start justify-items-start gap-2 px-5 py-[18px]`}><h2 className="text-sm font-semibold">{title}</h2><p className="text-[32px] leading-10 font-bold tabular-nums">{count}</p><p className="text-[13px] text-muted">{copy}</p><a className={buttonClass(i === 0)} href={`#${href}`} onClick={e => { e.preventDefault(); go(href) }}>{label}</a></section>)}
          </div>
          <section className={`${panel} grid gap-5 px-5 py-4`}>
            <CardHeading title="Recent assignment" extra={<ListToggle expanded={assignmentExpanded} controls="recent-assignment" onToggle={() => setAssignmentExpanded(!assignmentExpanded)} />}>Use the employee record to see all devices held by the same person.</CardHeading>
            <div id="recent-assignment" hidden={!assignmentExpanded}>{lastAssignment && lastEmployee ? <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold">{lastAssignment.device} · {lastAssignment.asset}</p><p className="mt-1 text-[13px] text-muted">{lastEmployee.name} · {formatDate(lastAssignment.date)} · {lastAssignment.company}</p></div><Button className="min-h-11" onClick={() => open({ type: 'assigned', employee: lastEmployee })}>View assigned devices</Button></div> : <p className="text-sm text-muted">No assignments yet.</p>}</div>
          </section>
        </>}

        {page === 'employees' && <>
          <Toolbar actions={<Button primary className="sm:min-w-[184px]" onClick={() => go('add-employee')}>Add employee</Button>}>{company ? `Manage employee records for ${company}.` : 'Create employee records for onboarding. Recover assigned equipment before deletion.'}</Toolbar>
          <section className={panel}>
            <div className="grid gap-3 px-5 py-4">
              <CardHeading title="Employee directory" extra={<Badge>{matchingEmployees.length} {matchingEmployees.length === 1 ? 'employee' : 'employees'}</Badge>}>Search by employee ID or name, or narrow by company or branch.</CardHeading>
              <div className="grid max-w-[650px] items-end gap-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <div className="grid min-w-0 gap-1"><div className="flex flex-wrap items-center justify-between gap-1"><label htmlFor="employee-search" className="text-[13px] font-medium">Search employees</label><button type="button" className="min-h-8 text-[13px] font-semibold text-muted underline max-sm:min-h-11" onClick={() => open({ type: 'sample' })}>Sample options</button></div><input id="employee-search" ref={search} type="search" className={field} value={query} placeholder="Search by employee ID or name" onChange={e => setQuery(e.target.value)} /></div>
                <select aria-label="Company / branch" title="All 9 company options are available." className={field} value={company} onChange={e => setCompany(e.target.value)}><option value="">All companies / branches</option>{companies.map(c => <option key={c}>{c}</option>)}</select>
              </div>
            </div>
            <Table columns={['Employee ID', 'Employee Name', 'Department', 'Company', 'Actions']} empty="No employees match your search and company filter." rows={matchingEmployees.map(e => [e.id, role === 'Administrator' ? <button className="min-h-[34px] text-[#a01c1c] underline underline-offset-2 max-md:min-h-11" onClick={() => open({ type: 'assigned', employee: e })}>{e.name}</button> : e.name, e.department, e.company, <div className="flex flex-wrap items-center justify-end gap-1">
              <Disclosure label={`More actions for ${e.name}`} icon={accountIcons[e.id]}>
                <button className={menuClass} onClick={() => open({ type: 'assigned', employee: e })}>View employee details</button>
                <button className={menuClass} onClick={() => open({ type: 'edit-employee', employee: e })}>Edit employee</button>
                <button className={menuClass} onClick={() => open({ type: 'remove-employee', employee: e })}>Delete employee</button>
              </Disclosure>
              {e.id === 'EMP-1123' && <Button aria-label={`Edit ${e.name}`} onClick={() => open({ type: 'edit-employee', employee: e })}>Edit</Button>}
            </div>])} />
          </section>
        </>}

        {page === 'devices' && <>
          <Toolbar actions={<Button primary className="min-h-11 sm:min-w-[184px]" onClick={() => go('add-device')}>Add device</Button>}>Register company assets. Only unassigned devices can be deleted.</Toolbar>
          <section className={panel}><div className="px-5 py-4"><CardHeading title="Company devices" extra={<label className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold sm:w-auto">
            Company<select className={`${field} min-h-11 w-full sm:w-60`} value={deviceCompany} onChange={e => setDeviceCompany(e.target.value)}><option value="">All companies</option>{companies.map(c => <option key={c}>{c}</option>)}</select>
          </label>}><span role="status">{matchingDevices.length} device {matchingDevices.length === 1 ? 'record' : 'records'} · Newest activity first</span></CardHeading></div>
            <Table key={deviceCompany} columns={['Item ID', 'Latest activity ↓', 'Device Name', 'Assigned to', 'Available', 'Status', 'Actions']} empty={deviceCompany ? `No devices are registered for ${deviceCompany}.` : 'No devices have been registered.'} rows={matchingDevices.map(d => {
              const returned = latestReturn(d, inventory.activity)
              const state = deviceStatus(d)
              const detailIcon = returned && returnedDeviceIcons[d.id]
              return [d.id, returned?.date === d.updated ? <>{formatDate(d.updated)}<div className="text-xs text-muted">Returned</div></> : actionDate(d.updated), <strong>{d.name}</strong>, nameFor(inventory, d.holder), availableUnits(d), <Badge tone={state === 'Available' ? 'blue' : state === 'In use' ? 'green' : 'neutral'}>{state}</Badge>, <div className="flex flex-wrap items-center justify-end gap-1">{detailIcon ? <button type="button" className="grid min-h-11 min-w-11 place-items-center rounded hover:bg-[#f2f2f2]" aria-label={`View device details · ${d.name}`} onClick={() => open({ type: 'device', device: d })}><Asset file={detailIcon} fallback="…" /></button> : <Disclosure label={`More actions for ${d.id}`} icon={deviceIcons[d.id]}>
              <button className={menuClass} onClick={() => open({ type: 'device', device: d })}>View device details</button>
              <button className={menuClass} onClick={() => open({ type: 'edit-device', device: d })}>Edit device</button>
              {d.holder ? <><button className={menuClass} onClick={() => open({ type: 'return', asset: d.id })}>Record return</button><button className={menuClass} onClick={() => save({ ...inventory, devices: inventory.devices.map(x => x.id === d.id ? { ...x, use: d.use === 'In use' ? 'Not in use' : 'In use' } : x) }, 'Device status updated.')}>Mark {d.use === 'In use' ? 'not in use' : 'in use'}</button></> : <><button className={menuClass} onClick={() => startAssignment(d.id)}>Assign device</button><button className={menuClass} onClick={() => open({ type: 'delete', device: d })}>Delete device</button></>}
            </Disclosure>}{d.id === 'ITM-2195' && <Button className="min-h-11" aria-label={`Edit ${d.id}`} onClick={() => open({ type: 'edit-device', device: d })}>Edit</Button>}</div>]
            })} />
          </section>
        </>}

        {page === 'assignments' && <>
          <Toolbar actions={<Button primary className="sm:min-w-[184px]" onClick={() => startAssignment()}>Add assigned device</Button>}>Only issued devices are expected back.</Toolbar>
          <section className={panel}>
            <div className="px-5 py-4"><CardHeading title="Device assignments">{assignments.length} {assignments.length === 1 ? 'record' : 'records'} · Newest first</CardHeading></div>
            <Table columns={['Record date ↓', 'Ticket ID', 'Device', 'Employee', 'Assignment status', 'Return status', 'Actions']} empty="No devices have been assigned." rows={assignments.map(a => {
              const state = returnStatus(a, inventory.activity)
              return [actionDate(a.date), <span className="text-muted">{a.ticket || 'Not recorded'}</span>, <strong>{a.device}</strong>, nameFor(inventory, a.employee), a.type, <Badge tone={state === status.returned ? 'green' : 'warning'}>{state}</Badge>, activityActions(a)]
            })} />
          </section>
        </>}

        {page === 'add-assignment' && <AssignmentForm employees={activeEmployees} devices={inventory.devices} initialDevice={assignmentAsset} error={formError} save={saveAssignment} cancel={() => go('assignments')} addDevice={() => go('add-device')} />}

        {(page === 'history' || page === 'employee-history') && <nav aria-label="History views" className="flex flex-wrap gap-1.5 border-b border-line">
          {([['history', 'Inventory activity'], ['employee-history', 'Per-employee history']] as const).map(([id, label]) => <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined} className={`flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold ${page === id ? 'border-accent text-[#aa2626]' : 'border-transparent text-muted hover:text-ink'}`} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); if (id === 'employee-history' && page !== id) setReportEmployee(''); go(id) }}>{label}</a>)}
        </nav>}
        {page === 'employee-history' && <EmployeeHistory inventory={inventory} initialEmployee={reportEmployee} />}
        {page === 'history' && <>
          <Toolbar actions={<><Button onClick={() => open({ type: 'return' })}>Record return</Button><Button primary onClick={() => go('add-record')}>Add inventory record</Button></>}>Log inventory checks and keep assignment history for audit.</Toolbar>
          <section className={panel}><div className="grid gap-2 px-5 py-4">
            <CardHeading title="Inventory activity">{matchingActivity.length} {matchingActivity.length === 1 ? 'record' : 'records'} · {oldest ? 'Oldest' : 'Newest'} first</CardHeading>
            <div role="group" aria-label="Return status filter" className="flex w-fit flex-wrap gap-1 rounded-md bg-[#f2f2f2] p-1">{['All Records', status.waiting, status.returned].map(f => <button key={f} aria-pressed={filter === f} className={`min-h-9 rounded px-3 py-1 text-[13px] max-sm:min-h-11 ${filter === f ? 'bg-accent font-semibold text-white' : 'hover:bg-white'}`} onClick={() => setFilter(f)}>{f}</button>)}</div>
            <p className="text-[13px] text-muted">Return status reflects whether the device is still held or a return has been recorded.</p>
          </div><Table columns={[`Date & time ${oldest ? '↑' : '↓'}`, 'Ticket ID', 'Device', 'Employee', 'Activity', 'Return status', 'Actions']} empty="No inventory records match this filter." rows={matchingActivity.map(a => {
            const state = returnStatus(a, inventory.activity)
            return [actionDate(a.date), <span className="text-muted">{a.ticket || 'Not recorded'}</span>, <strong>{a.device} · {a.asset || 'Unassigned'}</strong>, nameFor(inventory, a.employee), a.label || a.type, <Badge tone={state === status.waiting ? 'warning' : state === status.returned ? 'green' : 'neutral'}>{state}</Badge>, activityActions(a, true)]
          })} /><div className="border-t border-line px-5 py-2"><Button onClick={() => setOldest(!oldest)}>{oldest ? 'Show newest first' : 'Show oldest first'}</Button></div></section>
        </>}

        {page === 'returns' && <Returns inventory={inventory} onExport={record => { setCompletedReturnId(record.id); go('completed-return', record.id) }} />}
        {page === 'completed-return' && (completedReturn ? <CompletedReceipt inventory={inventory} record={completedReturn} back={() => go('returns')} /> : <div className="grid justify-items-start gap-3 p-6"><p>This completed return is not available in this browser.</p><Button onClick={() => go('returns')}>Back to Return Devices</Button></div>)}
        {(page === 'return-registration' || page === 'return-review' || page === 'return-receipt' || page === 'return-review-preview') && <Receipt inventory={inventory} onSave={saveReturns} close={() => go('returns')} step={page === 'return-receipt' ? 'paper' : page === 'return-review-preview' ? 'filled' : page === 'return-review' ? 'review' : 'registration'} role={role} onStep={next => {
          go(next === 'paper' ? 'return-receipt' : next === 'filled' ? 'return-review-preview' : next === 'review' ? 'return-review' : 'return-registration')
        }} />}

        {(page === 'add-employee' || page === 'add-device' || page === 'add-record') && <form key={page} className={`${panel} grid gap-4 p-5 sm:p-6`} onSubmit={saveForm}>
          <CardHeading title={page === 'add-device' ? 'Device details' : 'Sample details'}>{page === 'add-device' ? 'Set the quantity to register. Unassigned units are available immediately.' : 'Edit the prefilled example before saving.'}</CardHeading>
          <div className="grid max-w-[680px] gap-4 sm:grid-cols-2">
            {page === 'add-record' ? <>
              <Label name="Employee">{employeeSelect(lastAssignment?.employee)}</Label>
              <Label name="Device"><select className={field} name="asset" defaultValue={lastAssignment?.asset || ''} required><option value="">Select device</option>{inventory.devices.map(d => <option key={d.id} value={d.id}>{d.name} · {d.id}</option>)}</select></Label>
              <Label name="Activity"><select className={field} name="activity"><option>Condition checked</option><option>Requested</option></select></Label>
              <Label name="Date"><input className={field} type="date" name="date" defaultValue={lastAssignment && lastAssignment.date > today() ? lastAssignment.date : today()} required /></Label>
              <Label name="Remarks"><input className={field} name="notes" placeholder="Describe the inventory activity" maxLength={500} /></Label>
              <Label name="Ticket ID"><input className={field} name="ticket" placeholder="Optional ticket ID" maxLength={50} /></Label>
            </> : <>
              <Label name={page === 'add-employee' ? 'Employee ID' : 'Item ID'}><input className={field} name="id" placeholder={page === 'add-employee' ? 'EMP-1150' : 'ITM-2230'} defaultValue={page === 'add-employee' ? (!inventory.employees.some(e => e.id === 'EMP-1150') ? 'EMP-1150' : '') : (!inventory.devices.some(d => d.id === 'ITM-2230') && !inventory.activity.some(a => a.asset === 'ITM-2230') ? 'ITM-2230' : '')} maxLength={40} required /></Label>
              <Label name={page === 'add-employee' ? 'Full name' : 'Device name'}><input className={field} name="name" defaultValue={page === 'add-employee' ? 'Alex Tan' : 'USB flash drive'} maxLength={100} required /></Label>
              {page === 'add-employee' && <Label name="Department"><input className={field} name="department" defaultValue="Facilities" maxLength={80} required /></Label>}
              {page === 'add-device' && <>
                <Label name="Status"><input className={field} value="Available" readOnly /></Label>
                <div className="grid min-w-0 gap-1"><span id="quantity-label" className="text-[13px] font-semibold">Quantity (units)</span><div role="group" aria-labelledby="quantity-label" className="flex items-center justify-between gap-2 rounded border border-[#c9c9c9] bg-[#fafafa] px-2"><output aria-labelledby="quantity-label" className="px-1 text-sm">{quantity}</output><div className="flex gap-1"><Button className="min-h-11 min-w-11" aria-label="Decrease quantity" disabled={quantity === 1} onClick={() => setQuantity(1)}>−</Button><Button className="min-h-11 min-w-11" aria-label="Increase quantity" disabled={quantity === 2} onClick={() => setQuantity(2)}>+</Button></div></div></div>
              </>}
            </>}
            <Label name="Company / branch">{companySelect(page === 'add-device' ? deviceCompany || 'GAC' : company || 'Nissan')}</Label>
          </div>
          {formError && <p role="alert" className="text-sm font-semibold text-[#a01c1c]">{formError}</p>}
          <div className="flex flex-wrap justify-end gap-2"><Button onClick={() => go(currentSection as Page)}>Cancel</Button><Button type="submit" primary>{page === 'add-employee' ? 'Save employee' : page === 'add-device' ? 'Save device' : 'Save record'}</Button></div>
        </form>}
      </main>
    </div>

    {overlay?.type === 'sample' && <Modal title="Search employees" close={() => open(null)}>
      <p className="mb-3 text-[13px] text-muted">Choose a sample name or ID to preview the results.</p>
      <div className="mb-3 flex flex-wrap gap-2">{['Maya Chen', 'EMP-1024'].map(sample => <Button key={sample} onClick={() => { setCompany(''); setQuery(sample); open(null) }}>{sample}</Button>)}</div>
      <div className="flex flex-wrap gap-2"><Button onClick={() => { setQuery(''); setCompany(''); open(null) }}>Clear search and filter</Button><Button onClick={() => open(null)}>Cancel</Button></div>
    </Modal>}
    {overlay?.type === 'assigned' && <EmployeeTimeline employee={overlay.employee} activity={inventory.activity} close={() => open(null)} devices={() => go('devices')} history={() => { setReportEmployee(overlay.employee.id); go('employee-history') }} />}
    {overlay?.type === 'edit-employee' && <ReviewEdit title="Edit employee" summary={`${overlay.employee.name} · ${overlay.employee.id} · ${overlay.employee.company}`} label="Department" current={overlay.employee.department} sample={overlay.employee.id === 'EMP-1123' ? 'IT Support' : undefined} close={() => open(null)} save={value => {
      save({ ...inventory, employees: inventory.employees.map(e => e.id === overlay.employee.id ? { ...e, department: value } : e) }, 'Employee updated.'); open(null)
    }} />}
    {overlay?.type === 'edit-device' && <ReviewEdit title="Edit device" summary={`${overlay.device.id} · ${overlay.device.company} · ${overlay.device.holder ? `Assigned to ${nameFor(inventory, overlay.device.holder)}` : 'Unassigned'}`} label="Inventory display name" current={overlay.device.name} sample={overlay.device.id === 'ITM-2195' ? 'Logitech Wireless Mouse (USB receiver)' : undefined} close={() => open(null)} save={value => {
      save({ ...inventory, devices: inventory.devices.map(d => d.id === overlay.device.id ? { ...d, name: value } : d) }, `Device updated · ${overlay.device.id}’s inventory display name was saved.`); open(null)
    }} />}
    {overlay?.type === 'edit-record' && <ReviewEdit title="Edit log entry" summary={`${formatDate(overlay.record.date)} · ${overlay.record.asset} · ${nameFor(inventory, overlay.record.employee)}`} label="Activity label" current={overlay.record.label || overlay.record.type} sample="Condition verified" close={() => open(null)} save={value => {
      save({ ...inventory, activity: inventory.activity.map(a => a.id === overlay.record.id ? { ...a, label: value } : a) }, 'Log entry updated.'); open(null)
    }} />}
    {overlay?.type === 'remove-employee' && <Modal title="Delete employee?" close={() => open(null)}>
      {inventory.devices.some(d => d.holder === overlay.employee.id) ? <><p className="mb-4 text-sm">Recover all equipment assigned to {overlay.employee.name} before deleting this employee.</p><div className="flex flex-wrap gap-2"><Button onClick={() => open(null)}>Cancel</Button><Button primary onClick={() => go('returns')}>Go to Return Devices</Button></div></> : <>
        <p className="mb-4 text-sm">Remove {overlay.employee.name} from the directory? Existing device events will retain the employee’s name.</p>
        <div className="flex flex-wrap gap-2"><Button onClick={() => open(null)}>Cancel</Button><Button primary onClick={() => {
          save({ ...inventory, employees: inventory.employees.map(e => e.id === overlay.employee.id ? { ...e, archived: true } : e) }, 'Employee removed from the directory.'); open(null)
        }}>Delete employee</Button></div>
      </>}
    </Modal>}
    {overlay?.type === 'return' && <Modal title="IT Equipment Return Receipt" wide close={() => open(null)}><Receipt inventory={inventory} initialAsset={overlay.asset} onSave={saveReturns} close={() => open(null)} /></Modal>}
    {overlay?.type === 'record' && <Modal title="Inventory record" close={() => open(null)}><div className="grid gap-3 text-sm"><p className="font-semibold">{overlay.record.device} · {overlay.record.asset || 'Unassigned'}</p><p>{nameFor(inventory, overlay.record.employee)} · {overlay.record.company}</p><p>{formatDate(overlay.record.date)} · {overlay.record.label || overlay.record.type}</p><p>Ticket ID: {overlay.record.ticket || 'Not recorded'}</p><p><Badge>{returnStatus(overlay.record, inventory.activity)}</Badge></p>{overlay.record.condition && <p>Condition: {overlay.record.condition}</p>}{overlay.record.notes && <p className="break-words text-muted">{overlay.record.notes}</p>}<div><Button onClick={() => open(null)}>Close details</Button></div></div></Modal>}
    {overlay?.type === 'device' && <DeviceDetails inventory={inventory} device={overlay.device} close={() => open(null)} assign={() => startAssignment(overlay.device.id)} />}
    {overlay?.type === 'delete' && <Modal title="Delete device?" close={() => open(null)}><p className="mb-4 text-sm">Remove {overlay.device.name} ({overlay.device.id}) from the device inventory? Existing activity records will be kept.</p><div className="flex flex-wrap gap-2"><Button onClick={() => open(null)}>Cancel</Button><Button primary onClick={() => {
      if (inventory.devices.some(d => d.id === overlay.device.id && d.holder)) return
      save({ ...inventory, devices: inventory.devices.filter(d => d.id !== overlay.device.id) }, `Device removed · ${overlay.device.id} was removed from the available device inventory.`); setRemovedDevice(overlay.device); open(null); heading.current?.focus()
    }}>Delete device</Button></div></Modal>}
  </div>
}

function DeviceDetails({ inventory, device, close, assign }: { inventory: Inventory; device: Device; close: () => void; assign: () => void }) {
  const returned = latestReturn(device, inventory.activity)
  return <Modal title="Device details" close={close} deviceDetails={!!returned}><div className="grid gap-3.5 text-sm">
    <p className="font-semibold">{device.name} · {device.id}</p>
    {returned ? <>
      <p className="text-[13px] text-muted">Company: {device.company} · Ticket ID: {returned.ticket || 'Not recorded'}</p>
      <p className="text-[13px]">Returned by {nameFor(inventory, returned.employee)} on {formatDate(returned.date)}.</p>
      <p className="text-[13px] font-medium text-[#194c3c]">Condition: {returned.condition || 'Not recorded'} · Available for assignment</p>
    </> : <>
      <p className="text-muted">{device.company} · {nameFor(inventory, device.holder)}</p>
      <p>{deviceStatus(device)} · Latest activity: {formatDate(device.updated)}</p>
    </>}
    <div className="flex flex-wrap gap-2"><Button className="min-h-11" onClick={close}>Close details</Button>{returned && <Button className="min-h-11" onClick={assign}>Assign device</Button>}</div>
  </div></Modal>
}
