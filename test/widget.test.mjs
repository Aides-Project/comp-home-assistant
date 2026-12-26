import {test} from 'node:test'
import assert from 'node:assert/strict'
import manifest from '../component/component.json' with {type:'json'}
import ha from '../component/connector/homeassistant.json' with {type:'json'}
import room from '../component/views/room.json' with {type:'json'}
import widget from '../component/widgets/roomstatus.json' with {type:'json'}
import legacy from './fixtures/room.json' with {type:'json'}
import mapped from './fixtures/mapped.json' with {type:'json'}

const [list] = widget.layout.filter(node => node.type === 'list')
const headers = widget.layout.filter(node => node.type === 'row').map(row => row.children[1])
const [devices] = ha.operations.filter(op => op.id === 'devices')

test('Room status uses the same HA room as its target and only reads devices', () => {
  const entry = manifest.widgets.find(w => w.id === 'roomstatus')
  const view = manifest.views.find(v => v.id === widget.target)
  assert.equal(entry.entry, 'widgets/roomstatus.json')
  assert.equal(view.entry, 'views/room.json')
  assert.deepEqual(entry.requires, ['connector:homeassistant'])
  assert.deepEqual(view.requires, entry.requires)
  assert.deepEqual(widget.dataSources, room.dataSources)
  assert.deepEqual(widget.dataSources, [{id:'devices', name:'@l10n:devices', input:{}, operation:'devices'}])
  assert.deepEqual(ha.operations.filter(op => op.availability.includes('widget')), [devices])
  assert.equal(devices.execution.action, 'read')
  assert.deepEqual(devices.effects, ['read','outbound'])
  assert.equal(devices.connection, 'homeassistant')
  assert.deepEqual(devices.resources, ['selection'])
  assert.deepEqual(widget.actions, [])
  assert.deepEqual(widget.state, {})
  for (const key of ['configuration','refresh','chat','navigation']) assert(!Object.hasOwn(widget, key))
  function check(node) {
    assert(['row','text','list'].includes(node.type))
    for (const key of ['action','reference','target','documents']) assert(!Object.hasOwn(node, key))
    if (node.source) assert.equal(node.source, 'devices')
    node.children?.forEach(check)
  }
  widget.layout.forEach(check)
})

test('Keep instance, room, observation and coverage separate from entity details', () => {
  assert.deepEqual(headers.map(node => node.fields), [['source'],['room'],['asOf'],['status']])
  assert.deepEqual(headers[2].columns.asOf, {label:'@l10n:field.asOf', format:'dateTime', timeZone:'local'})
  assert(widget.layout.some(node => node.text === '@l10n:about'))
  assert.deepEqual(list.fields.filter(key => !list.columns[key].detail), ['title','state','unit','level'])
  assert(list.columns.id.detail && list.columns.kind.detail)
  for (const {devices:result} of [legacy, mapped]) {
    assert(headers.every(node => Object.hasOwn(result, node.fields[0])))
    for (const item of result.items) {
      for (const field of ['title','state','unit','level','id','kind']) assert(Object.hasOwn(item, field))
    }
  }
  // The same entity name and ID at two instances must remain distinguishable.
  assert.equal(legacy.devices.room, mapped.devices.room)
  assert.equal(legacy.devices.items[0].id, mapped.devices.items[0].id)
  assert.equal(legacy.devices.items[0].title, mapped.devices.items[0].title)
  assert.notEqual(legacy.devices.source, mapped.devices.source)
})
