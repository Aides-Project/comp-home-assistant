import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import manifest from '../component/component.json' with {type:'json'}
import mapped from './fixtures/mapped.json' with {type:'json'}
import legacy from './fixtures/room.json' with {type:'json'}
import cases from './fixtures/contracts.json' with {type:'json'}

const read = entry => readFileSync(new URL('../component/' + entry, import.meta.url), 'utf8')
const home = manifest.skills.find(s => s.id === 'home')
const skill = read(home.entry)
const {operations} = JSON.parse(read(manifest.connectors.find(c => c.id === 'homeassistant').entry))

test('Chat uses only the selected device binding and routes native-only tasks in both languages', () => {
  assert.deepEqual(home.requires, ['connector:homeassistant'])
  assert.deepEqual(operations.filter(o => o.availability.includes('agent')).map(o => o.id), ['devices','light'])
  for (const operation of ['scene', 'history']) {
    assert(cases.some(c => c.operation === operation && c.caller === 'agent' && c.expect === 'deny'))
  }
  for (const locale of ['en','zh-Hans']) {
    const labels = JSON.parse(read('locales/' + locale + '.json'))
    for (const view of ['room','history']) assert(skill.includes(labels['view.' + view + '.name']))
  }
  for (const phrase of ['approved local model', 'cloud models', 'Never collect', 'Never call history or scenes']) {
    assert(skill.includes(phrase), phrase)
  }
})

test('Skill maps sensor units and read-only groups without attributing legacy devices or inventing sample dates', () => {
  const rows = skill.split('\n').filter(line => /^\| (Philips Hue|SmartThings) /.test(line))
  assert.equal(rows.length, 2)
  for (const item of mapped.devices.items.filter(item => item.integration !== 'homeassistant')) {
    const row = rows.find(line => line.includes('`' + item.integration + '`'))
    assert(row, item.integration)
    const [, , sensors, lights] = row.split('|')
    if (item.kind === 'sensor') {
      assert(sensors.includes(item.capability + ' (' + item.unit + ')'))
      assert.equal(item.sampledAt, '')
    } else {
      assert(lights.includes(item.capability))
      if (item.capability === 'group') assert(lights.includes('group (read only)'))
    }
  }
  assert(legacy.devices.items.every(item => !('integration' in item)))
  for (const phrase of ['older rooms', 'partial or empty', 'asOf', 'sampledAt', 'Sample time unavailable', '未提供采样时间']) {
    assert(skill.includes(phrase), phrase)
  }
})
