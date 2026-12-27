import { test } from 'node:test'
import assert from 'node:assert/strict'
import room from '../component/views/room.json' with { type: 'json' }
import legacy from './fixtures/room.json' with { type: 'json' }
import mapped from './fixtures/mapped.json' with { type: 'json' }

const table = room.layout.find(node => node.type === 'table' && node.source === 'devices')
const flatten = nodes => nodes.flatMap(node => [node, ...flatten(node.children ?? [])])

// ComponentPage.reset restores each nested editor from this row or its original default.
// Visibility is presentation only. The host revalidates every proposed change.
function select(row, state = { ...room.state }) {
  for (const node of flatten(table.children)) {
    if (node.id) state[node.id] = row?.[node.initialField] ?? room.state[node.id]
  }
  function visible(nodes) {
    return nodes.flatMap(node => node.visibleWhen && !state[node.visibleWhen] ? []
      : [node, ...visible(node.children ?? [])])
  }
  const controls = visible(table.children)
  assert(!controls.some(node => node.type === 'toggle'))
  const actions = controls.filter(node => node.type === 'button').map(node => node.action)
  assert.equal(controls.some(node => node.id === 'brightness'), actions.includes('dim'))
  return actions
}

test('Switching Hue and SmartThings rows resets edits and hides unavailable actions', () => {
  const rows = Object.fromEntries(mapped.devices.items.map(row => [row.id, row]))
  const state = { ...room.state }
  assert.deepEqual(select(rows['light.desk'], state), ['on', 'off', 'dim'])
  state.brightness = 73
  assert.deepEqual(select(rows['light.floor'], state), ['on', 'off'])
  assert.equal(state.brightness, room.state.brightness)
  assert.deepEqual(select(rows['preset.focus'], state), ['apply'])
  for (const id of ['sensor.lux', 'sensor.air', 'light.room', 'light.bed']) {
    assert(rows[id])
    assert.deepEqual(select(rows[id], state), [])
  }
  const online = { ...rows['light.bed'], state: 'on', level: '32', canLight: true, canDim: true }
  assert.deepEqual(select(online, state), ['on', 'off', 'dim'])
  assert.deepEqual(select({ ...online, state: 'off', level: '', canDim: false }, state), ['on', 'off'])
  assert.deepEqual(select({ ...online, canLight: false }, state), [])
  assert.deepEqual(select({ ...rows['preset.focus'], canScene: false }, state), [])
  assert.deepEqual(select(undefined, state), [])
})

test('Legacy lights retain brightness editing without enabling sensors or remote scenes', () => {
  const state = { ...room.state }
  select(mapped.devices.items.find(row => row.capability === 'power'), state)
  for (const row of legacy.devices.items) {
    const expected = { light: ['on', 'off', 'dim'], preset: ['apply'] }[row.kind] ?? []
    assert.deepEqual(select(row, state), expected, row.id)
  }
})

test('Approval uses the selected entity and room snapshot, never a capability supplied by the UI', () => {
  const target = { resource: '$data.devices.resource', version: '$data.devices.version', id: '$row.id' }
  for (const action of room.actions) {
    const preset = action.id === 'apply'
    const proposal = preset ? { target: '$row.state', percent: '$row.level' }
      : action.id === 'dim' ? { command: 'brightness', brightness: '$state.brightness' }
        : { command: action.id }
    assert.equal(action.operation, preset ? 'scene' : 'light')
    assert.deepEqual(action.input, { ...target, ...proposal })
  }
})

test('Room observation and optional sensor sample use separate local timestamps', () => {
  const header = flatten(room.layout).filter(node => node.type === 'text' && node.source === 'devices')
  assert.deepEqual(header.flatMap(node => node.fields), ['source', 'room', 'asOf', 'status'])
  const observation = header.find(node => node.fields.includes('asOf')).columns.asOf
  for (const time of [observation, table.columns.sampledAt]) {
    assert.equal(time.format, 'dateTime')
    assert.equal(time.timeZone, 'local')
  }
  for (const key of ['id', 'title', 'kind', 'state', 'unit', 'level', 'integration', 'capability', 'sampledAt']) {
    assert(table.fields.includes(key))
    assert.equal(table.columns[key].label, '@l10n:field.' + key)
  }
  assert(!table.fields.includes('asOf'))
  const states = table.children.find(node => node.initialField === 'state')
  assert.equal(states.visibleWhen, 'hidden')
  assert.deepEqual(states.options, ['on', 'off', 'unknown', 'unavailable'])
  assert.deepEqual(states.optionLabels, states.options.map(value => '@l10n:room.state.' + value))
})

test('Fixed mapping labels cover the host enums without exposing a way to edit capabilities', async () => {
  const { default: connector } = await import('../component/connectors/homeassistant.json', { with: { type: 'json' } })
  const row = connector.operations.find(op => op.id === 'devices').output.properties.items.items
  for (const key of ['integration', 'capability', 'kind']) {
    const picker = table.children.find(node => node.initialField === key)
    assert.equal(picker.type, 'picker')
    assert.equal(picker.visibleWhen, 'hidden')
    assert.equal(room.state.hidden, false)
    assert.deepEqual(picker.options, row.properties[key].enum)
    assert.deepEqual(picker.optionLabels, picker.options.map(value => '@l10n:room.' + key + '.' + value))
    assert(!JSON.stringify(room.actions).includes('$state.' + picker.id))
  }
})

test('Each confirmation shows the measured entity and level, including rounded preset results', () => {
  const target = mapped.devices.items.find(row => row.id === 'light.desk')
  const preset = mapped.devices.items.find(row => row.state === target.id)
  assert.equal(preset.level, '40')
  assert.equal(target.level, '39')
  for (const action of room.actions) {
    const receipt = room.layout.find(node => node.type === 'result' && node.action === action.id)
    assert.equal(receipt.itemsKey, 'items')
    assert.deepEqual(receipt.fields.map(field => target[field]), ['Desk', 'on', '39', 'light.desk'])
    assert.equal(receipt.columns.level.label, '@l10n:room.measured')
    assert.equal(receipt.title, '@l10n:verified')
    assert(!JSON.stringify(receipt).includes('$state.'))
  }
})
