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

test('Skill command table matches the light contract and the mapped 40% review', () => {
  const light = operations.find(o => o.id === 'light')
  const commands = [...skill.matchAll(/^\| `([a-z]+)` \| ([^|]+) \|$/gm)].map(([,cmd,value]) => [cmd,value])
  assert.deepEqual(commands.map(([cmd]) => cmd), light.input.properties.command.enum)
  const {type,minimum,maximum} = light.input.properties.brightness
  for (const [cmd,value] of commands) {
    assert.equal(value, cmd === 'brightness' ? type + ' ' + minimum + '–' + maximum : 'omit')
  }
  const match = skill.match(/把书房台灯调到 (\d+)%.*Set the study lamp to (\d+)%/)
  assert(match)
  assert.equal(match[1], match[2])
  const {resource,version,items} = mapped.devices
  const candidates = items.filter(r => r.integration === 'hue' && r.kind === 'light' && r.capability === 'dim')
  assert.equal(candidates.length, 1)
  const [before] = candidates
  assert.equal(before.state, 'on')
  const expected = {resource,version,id:before.id,command:'brightness',brightness:Number(match[1])}
  const verified = cases.find(c => c.operation === 'light' && c.expect === 'accept' && c.input.resource === resource)
  assert.deepEqual(verified.input, expected)
  assert.equal(verified.output.status, 'verified')
  assert.deepEqual(verified.output.items, [{...before,level:match[1]}])
  assert(skill.includes('An unchanged ' + before.level + '% cannot confirm ' + match[1] + '%'))
})

test('Chat review remains independent of View controls and cannot propose a group or replay a write', () => {
  const light = operations.find(o => o.id === 'light')
  assert.deepEqual(Object.keys(light.input.properties).sort(), ['brightness','command','id','resource','version'])
  for (const phrase of ['multiple routes', 'Never drop a mapping', 'Refuse groups, strip segments',
    'ordinary switches', 'already on', 'separate power request', 'View controls only', 'host approval',
    'single matching light', 'Never replay', 'Unconfirmed', '尚未确认', 'Device control remains unavailable']) {
    assert(skill.includes(phrase), phrase)
  }
  assert.doesNotMatch(skill, /https?:\/\/|Bearer |\/api\//i)
})
