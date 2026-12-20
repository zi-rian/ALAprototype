export const companies = ['Nissan', 'Hyundai', 'GAC', 'BAIC', 'GWM', 'Wuling', 'Chery', 'Foton', 'Changan']
export const status = { waiting: 'Waiting to be Returned', returned: 'Returned', unissued: 'Not issued' } as const
export type Employee = { id: string; name: string; department: string; company: string; archived?: boolean }
export type Device = { id: string; name: string; company: string; holder: string; assigned: string; updated: string; use: 'In use' | 'Not in use'; quantity?: number }
export type ReturnReceiptData = {
  id: string; reference: string; employeeName: string; address: string; department: string
  signatures: [string, string, string]
  reviewReference?: string; contact?: string; remarks?: string; recordedOn?: string
}
export type Activity = {
  id: string; asset: string; device: string; employee: string; company: string; date: string
  type: 'Assigned' | 'Requested' | 'Condition checked' | 'Returned'
  notes?: string; condition?: string; quantity?: number; verified?: boolean; ticket?: string; label?: string
  receipt?: ReturnReceiptData; category?: string
}
export type Inventory = { employees: Employee[]; devices: Device[]; activity: Activity[]; returnedStockImported?: true }
const employees: Employee[] = [
  { id: 'EMP-1024', name: 'Maya Chen', department: 'Operations', company: 'Nissan' },
  { id: 'EMP-1041', name: 'Jordan Patel', department: 'Finance', company: 'Hyundai' },
  { id: 'EMP-1078', name: 'Elena Garcia', department: 'People Operations', company: 'GAC' },
  { id: 'EMP-1123', name: 'Sam Rivera', department: 'IT', company: 'Nissan' },
]
const devices: Device[] = [
  { id: 'ITM-2048', name: 'Dell Latitude 5440', company: 'GAC', holder: 'EMP-1078', assigned: '2026-11-04', updated: '2026-11-04', use: 'In use' },
  { id: 'ITM-2083', name: 'Dell USB-C Dock', company: 'Hyundai', holder: 'EMP-1041', assigned: '2026-11-04', updated: '2026-11-04', use: 'In use' },
  { id: 'ITM-2195', name: 'Logitech Wireless Mouse', company: 'Nissan', holder: 'EMP-1024', assigned: '2026-11-06', updated: '2026-11-06', use: 'Not in use' },
]
const historicalReturns: Activity[] = [
  { id: 'sample-return-2019', asset: 'ITM-2019', device: 'ThinkPad USB-C Dock', employee: 'EMP-1041', company: 'Hyundai', date: '2026-12-04', type: 'Returned', condition: 'Minor wear', ticket: 'RET-2026-011' },
  { id: 'sample-return-2114', asset: 'ITM-2114', device: 'Dell 24″ Monitor', employee: 'EMP-1078', company: 'GAC', date: '2026-12-10', type: 'Returned', condition: 'Good', verified: true, ticket: 'RET-2026-012' },
  { id: 'sample-return-2177', asset: 'ITM-2177', device: 'USB Keyboard', employee: 'EMP-1123', company: 'Nissan', date: '2026-12-12', type: 'Returned', condition: 'Good', verified: true, ticket: 'RET-2026-013' },
]
const returnedDevice = (a: Activity): Device => ({ id: a.asset, name: a.device, company: a.company, holder: '', assigned: '', updated: a.date, use: 'Not in use' })
export const demo: Inventory = {
  employees, devices: [...devices, ...historicalReturns.map(returnedDevice)], returnedStockImported: true,
  activity: [
    ...devices.map((d): Activity => ({ id: `initial-${d.id}`, asset: d.id, device: d.name, employee: d.holder, company: d.company, date: d.assigned, type: 'Assigned', ...(d.id === 'ITM-2195' ? { ticket: 'REQ-0104' } : {}) })),
    ...historicalReturns,
    { id: 'check-1', asset: 'ITM-2195', device: 'Logitech Wireless Mouse', employee: 'EMP-1024', company: 'Nissan', date: '2026-12-11', type: 'Condition checked', notes: 'Verified the device is still held by Maya Chen.' },
  ],
}
export const storageKey = 'ala-device-inventory-v2'
const isInventory = (value: unknown): value is Inventory => {
  const data = value as Partial<Inventory> | null
  return !!data && Array.isArray(data.employees) && Array.isArray(data.devices) && Array.isArray(data.activity)
}
export function upgradeInventory(previous: Inventory): Inventory {
  // Refresh only unchanged seed assignments; never move an asset that has user activity.
  const updatedSeeds = new Map(devices.filter(d => d.id !== 'ITM-2195' && previous.devices.some(old =>
    old.id === d.id && old.holder === 'EMP-1024' && old.use === d.use && old.updated === d.updated && old.name === d.name &&
    !previous.activity.some(a => a.asset === old.id && a.id !== `initial-${old.id}`)
  )).map(d => [d.id, d]))
  return addHistorySamples({
    ...previous,
    employees: previous.employees.map(e => ({ ...e, company: e.company === 'Nissan' ? employees.find(seed => seed.id === e.id)?.company ?? e.company : e.company })),
    devices: previous.devices.map(d => updatedSeeds.has(d.id) ? { ...d, holder: updatedSeeds.get(d.id)!.holder } : d),
    activity: [...previous.activity.filter(a => a.id !== 'request-1').map(a => {
      const seed = updatedSeeds.get(a.asset)
      return seed && a.id === `initial-${seed.id}` ? { ...a, employee: seed.holder, company: seed.company } : a
    })],
  })
}
export function addHistorySamples(inventory: Inventory): Inventory {
  const additions = historicalReturns.filter(seed => !inventory.activity.some(a => a.asset === seed.asset) && !inventory.devices.some(d => d.id === seed.asset))
  const hasDemoTicket = inventory.activity.some(a => a.ticket?.toLowerCase() === 'req-0104')
  const stock = inventory.returnedStockImported ? [] : historicalReturns.filter(seed =>
    !inventory.devices.some(d => d.id === seed.asset) &&
    inventory.activity.filter(a => a.asset === seed.asset).every(a => a.id === seed.id),
  ).map(returnedDevice)
  const activity = inventory.activity.map(a => {
    if (!hasDemoTicket && !a.ticket && a.id === 'initial-ITM-2195' && a.asset === 'ITM-2195' && a.employee === 'EMP-1024' && a.date === '2026-11-06') return { ...a, ticket: 'REQ-0104' }
    const seed = historicalReturns.find(s => s.id === a.id && s.asset === a.asset && s.date === a.date)
    return seed && !a.ticket && !inventory.activity.some(event => event.ticket?.toLowerCase() === seed.ticket?.toLowerCase()) ? { ...a, ticket: seed.ticket } : a
  })
  return { ...inventory, returnedStockImported: true, devices: [...inventory.devices, ...stock], activity: [...activity, ...additions] }
}
export function loadInventory(): Inventory {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (isInventory(saved)) return addHistorySamples(saved)
    const previous = JSON.parse(localStorage.getItem('ala-device-inventory-v1') || 'null')
    if (isInventory(previous)) return upgradeInventory(previous)
  } catch { /* Storage may be blocked or unavailable. The demo remains usable. */ }
  return demo
}
export const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
export const formatDate = (value: string) => value ? new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).format(new Date(`${value}T12:00:00`)) : '—'
export const nameFor = (inventory: Inventory, id: string) => inventory.employees.find(e => e.id === id)?.name || 'Unassigned'
export const availableUnits = (device: Device) => device.holder ? 0 : device.quantity ?? 1
export const deviceStatus = (device: Device) => !device.holder ? 'Available' : device.use === 'In use' ? 'In use' : 'Awaiting return'
export function latestReturn(device: Device, activity: Activity[]) {
  if (device.holder) return undefined
  return [...activity].reverse().filter(a => a.asset === device.id && a.type === 'Returned').sort((a, b) => b.date.localeCompare(a.date))[0]
}
export function issueUnit(inventory: Inventory, device: Device, employee: string, date: string): Device[] {
  const assigned: Device = { ...device, holder: employee, assigned: date, updated: date, use: 'In use', quantity: 1 }
  const quantity = availableUnits(device) - 1
  if (quantity < 1) return inventory.devices.map(d => d.id === device.id ? assigned : d)
  const used = new Set([...inventory.devices.map(d => d.id), ...inventory.activity.map(a => a.asset)])
  let unit = 2
  while (used.has(`${device.id}-${unit}`)) unit++
  const remainder: Device = { ...device, id: `${device.id}-${unit}`, quantity }
  return inventory.devices.flatMap(d => d.id === device.id ? [assigned, remainder] : [d])
}
export function returnStatus(record: Activity, activities: Activity[]) {
  if (record.type === 'Requested') return status.unissued
  if (record.type === 'Returned') return status.returned
  // A later assignment starts a new custody cycle; an older return must not close it.
  const index = activities.indexOf(record)
  const events = activities.filter((a, i) => a.asset === record.asset && (a.date > record.date || (a.date === record.date && i > index)))
    .sort((a, b) => a.date.localeCompare(b.date) || activities.indexOf(a) - activities.indexOf(b))
  const next = events.find(a => a.type === 'Assigned' || a.type === 'Returned')
  return next?.type === 'Returned' ? status.returned : status.waiting
}
export const employeeIcons: Record<string, string> = { 'EMP-1024': 'c751b2120f015ec4.svg', 'EMP-1041': 'f9f1ca7f0ead5d24.svg', 'EMP-1078': '3c927fdb9422e097.svg', 'EMP-1123': 'd7713dc9949d821b.svg' }
export const hrEmployeeIcons: Record<string, string> = { 'EMP-1024': 'b99138b80c3ebd0b.svg', 'EMP-1041': '587af7d1fd691ff5.svg', 'EMP-1078': 'cd6ba4d1df98672c.svg', 'EMP-1123': '9f083ab99988e32b.svg' }
export const deviceIcons: Record<string, string> = { 'ITM-2195': '26660a2178174d35.svg', 'ITM-2083': '46fbc660ad07a414.svg', 'ITM-2048': '68aa2d10dfcaaa94.svg' }
export const returnedDeviceIcons: Record<string, string> = { 'ITM-2177': '378a48b9702f57bd.svg', 'ITM-2114': '3d93aaec08424ab1.svg', 'ITM-2019': 'f25e35aea07f1dae.svg' }
export const historyIcons: Record<string, string> = { 'ITM-2195': '57327a2c97bdcb86.svg', 'ITM-2083': 'a0a36f2eccdea19d.svg', 'ITM-2048': 'f9152d5535ad02fd.svg' }
