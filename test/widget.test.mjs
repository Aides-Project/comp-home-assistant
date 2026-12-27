import {test} from 'node:test'
import assert from 'node:assert/strict'
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}
import manifest from '../component/component.json' with {type:'json'}
import ha from '../component/connectors/homeassistant.json' with {type:'json'}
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
  assert.deepEqual(widget.state, {hidden:false})
  for (const key of ['configuration','refresh','chat','navigation']) assert(!Object.hasOwn(widget, key))
  function check(node) {
    // Native PageColumn uses fixed picker labels without rendering a control.
    if (node.type === 'picker') {
      assert(list.children.includes(node))
      assert.equal(node.visibleWhen, 'hidden')
      assert.notEqual(node.id, 'hidden')
      assert(!Object.hasOwn(node, 'source'))
    } else assert(['row','text','list'].includes(node.type))
    for (const key of ['action','reference','target','documents']) assert(!Object.hasOwn(node, key))
    if (node.source) assert.equal(node.source, 'devices')
    node.children?.forEach(check)
  }
  widget.layout.forEach(check)
})

test('Keep instance, room, observation and coverage separate from entity details', () => {
  assert.deepEqual(headers.map(node => node.fields), [['source'],['room'],['asOf'],['status']])
  assert.deepEqual(headers[2].columns.asOf, {label:'@l10n:field.asOf', format:'dateTime', timeZone:'local'})
  assert(widget.layout.some(node => node.text === '@l10n:widget.roomAbout'))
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

test('Mapped fields expand without fabricating data for older rooms', () => {
  const row = devices.output.properties.items.items
  assert.deepEqual(list.fields, ['title','state','unit','level','id','kind','integration','capability','sampledAt'])
  for (const field of ['integration','capability','sampledAt']) {
    assert(list.columns[field].detail)
    assert(!row.required.includes(field))
    assert(legacy.devices.items.every(item => !Object.hasOwn(item, field)))
  }
  assert.deepEqual(list.columns.sampledAt, {
    label:'@l10n:field.sampledAt', detail:true, format:'dateTime', timeZone:'local'
  })
  assert(mapped.devices.items.every(item => item.sampledAt === ''))
  assert.deepEqual(list.children.map(n => n.initialField).sort(), ['capability','integration','state'])
  for (const field of list.children) {
    const options = row.properties[field.initialField].enum ?? ['on','off','unknown','unavailable']
    assert.deepEqual(field.options, options)
    assert.deepEqual(field.optionLabels, options.map(value => '@l10n:room.' + field.initialField + '.' + value))
  }
})

// Replay only the literal label lookup in PageColumn. A number, preset target
// or device name must not become translated text, a command or a state change.
for (const [lang, strings] of [['en',en],['zh-Hans',zh]]) {
  test(lang + ' room labels separate mapped bulbs, sensor readings and unavailable devices', () => {
    const translate = ref => strings[ref.slice('@l10n:'.length)]
    for (const [ref] of JSON.stringify(widget).matchAll(/@l10n:[\w.-]+/g)) {
      assert(translate(ref)?.trim(), ref)
    }
    const value = (field, raw) => {
      const choices = list.children.find(item => item.initialField === field)
      const index = choices?.options.indexOf(raw) ?? -1
      return index === -1 ? raw : translate(choices.optionLabels[index])
    }
    const item = id => mapped.devices.items.find(row => row.id === id)
    const cn = lang === 'zh-Hans'
    assert.equal(value('integration', item('light.desk').integration), 'Philips Hue')
    assert.equal(value('integration', item('sensor.air').integration), 'SmartThings')
    assert.equal(value('capability', item('light.room').capability), cn ? '灯组 · 只读' : 'Group · read only')
    assert.equal(value('state', item('light.floor').state), cn ? '已关闭' : 'Off')
    assert.equal(value('state', item('light.bed').state), cn ? '不可用' : 'Unavailable')
    assert.equal(value('state', 'unknown'), cn ? '状态未知' : 'Unknown')
    assert.equal(value('state', '0'), '0')
    for (const [id, measured] of [['sensor.air','49%'],['sensor.lux','134.5lx']]) {
      assert.equal(value('state', item(id).state) + item(id).unit, measured)
    }
    assert.equal(value('state', item('preset.focus').state), 'light.desk')
    assert.equal(value('title', 'off'), 'off')
    assert.match(translate(widget.emptyState), cn ? /语音别名/ : /voice aliases/)
    assert.match(translate(widget.errorState), cn ? /房间读取权限/ : /room read access/)
    assert.match(strings['widget.roomAbout'], /partial/i)
    assert.match(strings['widget.roomGuide'], cn ? /标题/ : /title/)
  })
}

test('Room status preview keeps units and localized light state at each size without live data', () => {
  const {widgetPresentation: preview, ...live} = widget
  assert.equal(widget.size, 'medium')
  assert.equal(preview.version, 1)
  assert.deepEqual(preview.variants, {
    small: {maxRows: 1}, medium: {maxRows: 3}, large: {maxRows: 6}
  })
  assert.doesNotMatch(JSON.stringify(live), /widget\.roomstatus\.sample\./)
  for (const [language, strings] of [['en', en], ['zh-Hans', zh]]) {
    const rows = preview.sample.rows.map(row => {
      assert.deepEqual(Object.keys(row).sort(), ['title', 'value'])
      return [row.title, row.value].map(key => {
        assert.match(key, /^@l10n:widget\.roomstatus\.sample\./)
        return strings[key.slice('@l10n:'.length)]
      })
    })
    const titles = language === 'en' ? ['Study temp.', 'Humidity', 'Desk lamp', 'Illuminance']
      : ['书房温度', '湿度', '书桌台灯', '照度']
    const values = ['22.5 °C', '48%', strings['room.state.on'], '320 lx']
    for (const [size, count] of [['small',1], ['medium',3], ['large',4]]) {
      assert.deepEqual(rows.slice(0, preview.variants[size].maxRows),
        titles.slice(0, count).map((title, i) => [title, values[i]]))
    }
  }
})
