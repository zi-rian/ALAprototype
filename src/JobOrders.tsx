import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { companies } from './inventory'
import { Asset, Button, field, panel } from './ui'

const modes = [
  { id: 'parts', label: 'Request for Material Parts', title: 'Material Parts Request Form', description: 'Request IT hardware, peripherals, networking parts, or IT supplies.', icon: '58cf0810f8052859.svg', fallback: '◇' },
  { id: 'repair', label: 'Repairs & Maintenance', title: 'Repairs & Maintenance Request Form', description: 'Request repair or troubleshooting for computers, printers, network equipment, or other IT hardware.', icon: '97c830dfa7fc2d80.svg', fallback: '⚒' },
] as const
const control = `${field} min-h-11 rounded-[5px] border-[#d9d9d9] bg-[#fafafa]`
const columnPair = 'grid min-w-0 gap-x-4 gap-y-2.5 sm:grid-cols-2'
const partPair = 'grid min-w-0 gap-x-4 gap-y-2.5 sm:grid-cols-[minmax(0,2.7fr)_minmax(0,1fr)]'
const legend = 'mb-2.5 text-xs font-bold tracking-[0.08em] text-muted uppercase'

function RequestField({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return <label className="grid min-w-0 content-start gap-1 text-sm font-medium"><span>{label}{required && <span className="text-[#ac2020]" aria-hidden="true"> *</span>}</span>{children}</label>
}

function SelectField({ children, name, defaultValue, onChange }: { children: ReactNode; name: string; defaultValue?: string; onChange?: (value: string) => void }) {
  return <span className="relative block min-w-0">
    <select name={name} defaultValue={defaultValue} required onChange={e => onChange?.(e.target.value)} className={`${control} appearance-none pr-9`}>{children}</select>
    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center"><Asset file="8eb1583fc1545c74.svg" fallback="⌄" /></span>
  </span>
}

export default function JobOrders() {
  const [mode, setMode] = useState<(typeof modes)[number]['id']>('parts')
  const [parts, setParts] = useState([1])
  const nextPart = useRef(2)
  const [customAddress, setCustomAddress] = useState(false)
  const [confirmation, setConfirmation] = useState<{ title: string; item: string; location: string } | null>(null)
  const [error, setError] = useState('')
  const group = useId()
  const title = modes.find(option => option.id === mode)!.title

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const get = (name: string) => String(data.get(name) ?? '').trim()
    const names = data.getAll('part').map(value => String(value).trim())
    if (!get('fullName') || get('contact').replace(/\D/g, '').length < 7 ||
      (customAddress && !get('customAddress')) || (mode === 'parts' ? names.some(name => !name) : !get('equipment') || !get('diagnostic'))) {
      setError('Enter a name, a valid contact number, and all required request details.')
      return
    }
    const quantities = data.getAll('quantity').map(Number)
    setConfirmation({ title: mode === 'parts' ? 'Material parts request' : 'Repair request', item: mode === 'parts' ? names.map((name, index) => `${name} × ${quantities[index]}`).join(', ') : get('equipment'), location: get('location') })
    form.reset()
    setParts([nextPart.current++])
    setCustomAddress(false)
    setError('')
  }

  return <div className="grid min-w-0 gap-[18px]">
    <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
      <legend className="sr-only">Request type</legend>
      {modes.map(option => <label key={option.id} className={`relative flex min-h-[90px] cursor-pointer items-center gap-3.5 rounded-[5px] border px-4 py-3.5 focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 ${mode === option.id ? 'border-[#d93838] bg-[#fdf5f5]' : 'border-[#d9d9d9] bg-white'}`}>
        <input className="sr-only" type="radio" name={group} checked={mode === option.id} onChange={() => { setMode(option.id); setError('') }} aria-label={option.label} aria-describedby={`${group}-${option.id}`} />
        <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-[5px] ${mode === option.id ? 'bg-[#f8e5e5]' : 'bg-[#efefef]'}`}><Asset file={option.icon} fallback={option.fallback} /></span>
        <span className="min-w-0 flex-1"><span className="block text-base font-semibold">{option.label}</span><span className="mt-0.5 block text-sm leading-[18px] text-muted" id={`${group}-${option.id}`}>{option.description}</span></span>
        <span aria-hidden="true" className="shrink-0"><Asset key={String(mode === option.id)} file={mode === option.id ? 'a2261da5fb475ed6.svg' : '428b6da7382fef31.svg'} fallback={mode === option.id ? '◉' : '○'} /></span>
      </label>)}
    </fieldset>

    <div aria-live="polite" className={confirmation ? '' : 'sr-only'}>{confirmation && <div className="rounded-md border border-[#b2dcc2] bg-[#eff9f3] px-4 py-3 text-sm text-[#135639]">
      <p className="font-semibold">{confirmation.title} recorded for this preview only. Nothing was sent to IT.</p>
      <p className="mt-1 break-words">{confirmation.item} · {confirmation.location}</p>
    </div>}</div>
    <form className={`${panel} grid min-w-0 gap-3.5 px-4 py-5 sm:px-6`} onSubmit={submit} onChange={() => { if (error) setError('') }}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e3e3e3] pb-3.5">
        <h2 className="flex min-w-0 items-center gap-2.5 text-xl font-semibold"><Asset key={mode} file={mode === 'parts' ? 'ec9f01bd3018eb07.svg' : '97c830dfa7fc2d80.svg'} fallback={mode === 'parts' ? '◇' : '⚒'} />{title}</h2>
        <p className="text-sm text-muted">* Required fields</p>
      </div>
      <fieldset className="min-w-0">
        <legend className={legend}>Requestor information</legend>
        <div className={columnPair}>
          <RequestField label="Full Name" required><input name="fullName" autoComplete="name" className={control} placeholder="e.g. Juan Dela Cruz" maxLength={100} required /></RequestField>
          <RequestField label="Position"><input name="position" autoComplete="organization-title" className={control} placeholder="e.g. Sales Associate" maxLength={100} /></RequestField>
          <RequestField label="Contact Number" required><input name="contact" type="tel" autoComplete="tel" className={control} placeholder="e.g. 0917 123 4567" maxLength={40} required /></RequestField>
          <RequestField label="Address" required><SelectField name="address" defaultValue="" onChange={value => setCustomAddress(value === 'other')}><option value="" disabled>Select address…</option><option>Iloilo City</option><option value="other">Enter another address</option></SelectField></RequestField>
          {customAddress && <div className="sm:col-span-2"><RequestField label="Street address" required><input name="customAddress" autoComplete="street-address" className={control} maxLength={200} required /></RequestField></div>}
          <RequestField label="Company" required><SelectField name="company"><option>ABUC (A &amp; B UNITED CORPORATION)</option>{companies.map(company => <option key={company}>{company}</option>)}</SelectField></RequestField>
          <RequestField label="Location" required><SelectField name="location"><option>Nissan - Iloilo</option>{companies.filter(company => company !== 'Nissan').map(company => <option key={company}>{company}</option>)}<option>Other location</option></SelectField></RequestField>
        </div>
      </fieldset>
      <div className="border-t border-[#e3e3e3] pt-3.5">
        <fieldset className={`min-w-0 ${mode === 'repair' ? 'hidden' : ''}`} disabled={mode === 'repair'}>
          <legend className={legend}>Material parts details</legend>
          <div className="grid gap-2.5">{parts.map((key, index) => <div key={key} role="group" aria-label={`Material part ${index + 1}`} className={`${partPair} rounded-[5px] border border-[#e3e3e3] bg-[#f5f5f5] p-3`}>
            <RequestField label="Item / Part Name" required><input name="part" className={control} placeholder="e.g. Wireless Mouse / Toner Cartridge / RAM Module" maxLength={150} required /></RequestField>
            <RequestField label="Quantity" required><input name="quantity" type="number" className={control} defaultValue={1} min={1} max={9999} step={1} required /></RequestField>
            <RequestField label="Part Number (Optional)"><input name="partNumber" className={control} placeholder="e.g. OEM-993821-X" maxLength={80} /></RequestField>
            <RequestField label="Cost / Unit (Optional)"><input name="cost" type="number" className={control} placeholder="e.g. 250.00" min={0} step={0.01} /></RequestField>
            {parts.length > 1 && <Button className="min-h-11 justify-self-start" aria-label={`Remove item ${index + 1}`} onClick={() => setParts(previous => previous.filter(part => part !== key))}>Remove item</Button>}
          </div>)}</div>
          <button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#ad1e1e] hover:underline" onClick={() => { const key = nextPart.current++; setParts(previous => [...previous, key]) }}><Asset file="18da66c79104207e.svg" fallback="+" />Add Another Item</button>
        </fieldset>
        <fieldset className={`min-w-0 ${mode === 'parts' ? 'hidden' : ''}`} disabled={mode === 'parts'}>
          <legend className={legend}>Equipment repair details</legend>
          <div className={`${columnPair} rounded-[5px] border border-[#e3e3e3] bg-[#f5f5f5] p-3`}>
            <RequestField label="Equipment Name" required><input name="equipment" className={control} placeholder="e.g. Office printer" maxLength={150} required /></RequestField>
            <RequestField label="Serial No. / Asset Tag (Optional)"><input name="assetTag" className={control} placeholder="e.g. ITM-2195" maxLength={80} /></RequestField>
          </div>
        </fieldset>
      </div>
      <div className={columnPair}>
        <RequestField label="Diagnostic / Troubleshooting" required={mode === 'repair'}><textarea name="diagnostic" className={control} rows={2} maxLength={800} required={mode === 'repair'} placeholder="e.g. Mouse disconnects intermittently even after reconnecting or replacing the battery" /></RequestField>
        <RequestField label="Remarks / Special Instructions (Optional)"><textarea name="remarks" className={control} rows={2} maxLength={800} placeholder="Add notes, urgency details, or special delivery instructions…" /></RequestField>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-[#a01c1c]">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e3e3e3] pt-3.5">
        <p className="text-sm text-muted">Preview only. Requests aren’t sent to IT.</p>
        <Button primary type="submit" className="min-h-11">Submit request</Button>
      </div>
    </form>
  </div>
}
