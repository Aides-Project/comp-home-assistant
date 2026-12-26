import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import manifest from '../component/component.json' with {type:'json'}
const read=path=>readFileSync(new URL('../component/'+path,import.meta.url),'utf8')
const definitions=manifest.connectors.map(entry=>JSON.parse(read(entry.entry)))
const [historyConnector,deviceConnector]=definitions

test('Device control and REST history are independently bound host routes',()=>{
  assert.equal(manifest.minAidesVersion,'0.8.3')
  assert.deepEqual(manifest.connectors.map(({id})=>id),['homehistory','homeassistant'])
  assert.deepEqual(definitions.map(d=>d.operations.map(o=>o.id)),[['history'],['devices','light','scene']])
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
  const [devices,light,scene]=deviceConnector.operations
  assert.deepEqual(light.input.properties.command.enum,['on','off','brightness'])
  assert.deepEqual(light.input.properties.brightness,{type:'integer',minimum:1,maximum:100})
  assert.deepEqual(light.output.properties.status.enum,['verified'])
  assert.equal(light.output.properties.items.maxItems,1)
  assert.deepEqual(scene.input.required,['resource','id','version','target','percent'])
  assert.equal(devices.output.properties.items.maxItems,16)
  assert.deepEqual(historyConnector.operations[0].input.properties.hours.enum,['1','6','24','72'])
})
test('Chat safety and bilingual discovery',()=>{
  const skill=read(manifest.skills[0].entry)
  for(const phrase of ['书房还有哪盏灯亮着','approved local model','Never replay','verified receipt','exact resource and version'])assert(skill.includes(phrase))
})

test('Each action uses the current row and original room version',()=>{
  const [history,room]=manifest.views.map(v=>JSON.parse(read(v.entry)))
  assert.deepEqual(room.actions.map(a=>a.id),['on','off','dim','apply'])
  for(const action of room.actions){
    assert.equal(action.input.version,'$data.devices.version')
    assert.equal(action.input.resource,'$data.devices.resource')
    assert.equal(action.input.id,'$row.id')
    assert(room.layout.some(item=>item.type==='result' && item.action===action.id))
  }
  assert.equal(room.actions.at(-1).input.target,'$row.state')
  assert.equal(room.actions.at(-1).input.percent,'$row.level')
  assert.equal(history.actions.length,0)
  assert.deepEqual(manifest.views[0].requires,['connector:homehistory'])
  assert(history.layout.some(item=>item.type==='chart'&&item.fields.join('/')==='label/value'))
  assert(history.layout.some(item=>item.type==='table'&&item.fields.includes('sample')))
})
test('Dashboard is read-only and opens the corresponding room',()=>{
  const widget=JSON.parse(read(manifest.widgets[0].entry))
  assert.equal(widget.target,manifest.views[1].id)
  assert.deepEqual(widget.actions,[])
  assert.deepEqual(widget.dataSources.map(source=>source.operation),['devices'])
})
test('All referenced UI strings are present in English and Simplified Chinese',()=>{
  const [en,zh]=['en','zh-Hans'].map(lang=>JSON.parse(read('locales/'+lang+'.json')))
  assert.deepEqual(Object.keys(zh).sort(),Object.keys(en).sort())
  for(const locale of [en,zh]){
    const room=locale['connector.homeassistant.resourceHint']
    const history=locale['connector.homehistory.resourceHint']
    assert.match(room,/\|light\.[a-z0-9_]+=[^|]+\|sensor\.[a-z0-9_]+=/)
    assert.match(history,/sensor\.[a-z0-9_]+/)
    assert.doesNotMatch(history,/[|=]/)
  }
  for(const page of [...manifest.views,...manifest.widgets]){
    const content=read(page.entry)
    assert.equal(JSON.parse(content).presentationVersion,4)
    for(const [,key] of content.matchAll(/@l10n:([\w.-]+)/g)) assert(en[key]?.trim()&&zh[key]?.trim(),key)
  }
})

test('Mapping details are optional outputs. A caller cannot assert capabilities',()=>{
  const mapped=JSON.parse(readFileSync(new URL('fixtures/mapped.json',import.meta.url),'utf8')).devices
  const old=JSON.parse(readFileSync(new URL('fixtures/room.json',import.meta.url),'utf8')).devices
  assert.equal(manifest.id,'home-assistant')
  assert.equal(manifest.version,'1.1.0')
  for(const op of deviceConnector.operations){
    const row=op.output.properties.items.items
    for(const key of ['integration','capability','sampledAt','canDim']){
      assert(row.properties[key])
      assert(!row.required.includes(key))
      assert(!op.input.properties[key])
      assert(old.items.every(item=>!(key in item)))
    }
    assert.deepEqual(row.properties.integration.enum,['hue','smartthings','homeassistant'])
    assert(!row.properties.capability.enum.includes('segment'))
    assert.equal(row.additionalProperties,false)
  }
  for(const item of mapped.items){
    assert(mapped.resource.includes('|'+item.id+'='+item.title))
    if(item.integration!=='homeassistant'){
      assert(mapped.resource.includes(item.title+'@'+item.integration+'.'+item.capability))
    }
    if(item.capability==='group'||item.state==='unavailable'||item.kind==='sensor'){
      assert(!item.canLight&&!item.canScene&&!item.canDim)
    }
    if(item.canDim) assert(item.canLight&&item.state==='on'&&Number(item.level)>0)
    assert.equal(item.sampledAt,'')
  }
})

test('0.8.3 discovery leads with read-only history and marks device entries unavailable',()=>{
  const [history,room]=manifest.views
  const [widget]=manifest.widgets
  const [skill]=manifest.skills
  const [historySource,devices]=manifest.connectors
  assert.equal(history.id,'history')
  assert.equal(historySource.id,'homehistory')
  assert.equal(room.id,'room')
  assert.deepEqual(historyConnector.operations[0].availability,['view'])
  assert.deepEqual(JSON.parse(read(history.entry)).dataSources.map(s=>s.operation),['history'])
  assert.doesNotMatch(manifest.keywords.join(' '),/light|hue|smartthings|room|灯|房间/i)
  assert(!skill.aliases?.length && !skill.examples?.length)
  const instructions=read(skill.entry)
  assert.match(instructions,/^description: .*unavailable in Aides 0\.8\.3/m)
  assert.match(instructions.split('## Check one room')[0],/stop before any device request/)
  for(const op of deviceConnector.operations){
    assert.match(op.name,/\(unavailable\)$/)
    assert.match(op.description,/^Unavailable in Aides 0\.8\.3/)
    assert(op.aliases.every(alias=>alias.endsWith('（暂不可用）')))
  }
  for(const lang of ['en','zh-Hans']){
    const en=lang==='en'
    const labels=JSON.parse(read('locales/'+lang+'.json'))
    if(en)assert.equal(manifest.description,labels['component.description'])
    assert.match(labels['component.description'],en?/one Home Assistant sensor/:/一个 Home Assistant 传感器/)
    for(const hours of historyConnector.operations[0].input.properties.hours.enum){
      assert(labels['component.description'].includes(hours))
    }
    assert.match(labels['history.access'],/history\.read/)
    for(const [kind,item] of [['connector',devices],['view',room],['skill',skill],['widget',widget]]){
      const label=labels[kind+'.'+item.id+'.name']
      if(en)assert.equal(item.name,label)
      assert.match(label,en?/\(unavailable\)$/:/（暂不可用）$/)
    }
    for(const item of [room,widget]){
      const page=JSON.parse(read(item.entry))
      for(const ref of [page.accessibility,page.emptyState,page.errorState]){
        assert.match(labels[ref.slice('@l10n:'.length)],en?/unavailable in Aides 0\.8\.3/:/Aides 0\.8\.3 暂不支持/)
      }
    }
    assert.equal(JSON.parse(read(room.entry)).layout[0].text,'@l10n:setup')
    assert(labels.setup.includes(labels['view.history.name']))
  }
})

test('Shared table filters also describe time intervals in Sensor history',()=>{
  for(const lang of ['en','zh-Hans']){
    const labels=JSON.parse(read('locales/'+lang+'.json'))
    for(const key of ['ui.filter','ui.no_results']){
      assert(labels[key]?.trim())
      assert.doesNotMatch(labels[key],/devices?|room|设备|房间/i)
    }
  }
})
