import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import manifest from '../component/component.json' with {type:'json'}
const read=path=>readFileSync(new URL('../component/'+path,import.meta.url),'utf8')
const definitions=manifest.connectors.map(entry=>JSON.parse(read(entry.entry)))

test('Device control and REST history are independently bound host routes',()=>{
  assert.equal(manifest.minAidesVersion,'0.8.3')
  assert.deepEqual(manifest.connectors.map(({id})=>id),['homeassistant','homehistory'])
  assert.deepEqual(definitions.map(d=>d.operations.map(o=>o.id)),[['devices','light','scene'],['history']])
  for(const [i,def] of definitions.entries()){
    const id=manifest.connectors[i].id
    assert.deepEqual(def.connections,[{id,origin:'https://'+id+'.invalid'}])
    for(const op of def.operations){
      const action=['devices','history'].includes(op.id)?'read':'update'
      assert.deepEqual(op.execution,{adapter:'host',version:1,capability:'service',action,profile:{id}})
      assert.deepEqual(op.effects,[action,'outbound'])
      assert.equal(op.connection,id)
      assert.deepEqual(op.resources,['selection'])
      assert.equal(op.input.additionalProperties,false)
      assert.equal(op.output.additionalProperties,false)
      assert.equal(op.availability.includes('widget'),op.id==='devices')
      assert.equal(op.availability.includes('agent'),['devices','light'].includes(op.id))
      if(action==='update')for(const key of ['resource','id','version'])assert(op.input.required.includes(key))
    }
  }
})
test('Only one light and bounded history can be proposed',()=>{
  const [devices,light,scene]=definitions[0].operations
  assert.deepEqual(light.input.properties.command.enum,['on','off','brightness'])
  assert.deepEqual(light.input.properties.brightness,{type:'integer',minimum:1,maximum:100})
  assert.deepEqual(light.output.properties.status.enum,['verified'])
  assert.equal(light.output.properties.items.maxItems,1)
  assert.deepEqual(scene.input.required,['resource','id','version','target','percent'])
  assert.equal(devices.output.properties.items.maxItems,16)
  assert.deepEqual(definitions[1].operations[0].input.properties.hours.enum,['1','6','24','72'])
})
test('Chat safety and bilingual discovery',()=>{
  const skill=read(manifest.skills[0].entry)
  for(const phrase of ['书房还有哪盏灯亮着','approved local model','Never replay','verified receipt','exact resource and version'])assert(skill.includes(phrase))
})
